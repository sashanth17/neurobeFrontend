import React, { useState, useRef } from "react";
import { Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, XCircle, ArrowLeft, Users, Loader2 } from "lucide-react";
import { ModalShell } from "@/components/academic-setup/AddModals";
import { Success, Failure } from "@/utils/function.utils";
import Models from "@/imports/models.import";

interface BulkEnrollmentUploadModalProps {
  open: boolean;
  onClose: () => void;
  courseInstanceId?: number;
  courseId?: number;
  courseName?: string;
  onSuccess?: () => void;
}

interface RowValidationResult {
  register_number: string;
  student_name?: string;
  department_name?: string;
  status: "valid" | "already_enrolled" | "does_not_exist" | string;
  message: string;
}

export const BulkEnrollmentUploadModal: React.FC<BulkEnrollmentUploadModalProps> = ({
  open,
  onClose,
  courseInstanceId,
  courseId,
  courseName,
  onSuccess,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [step, setStep] = useState<"upload" | "results">("upload");
  const [validating, setValidating] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [validationResults, setValidationResults] = useState<RowValidationResult[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    valid: 0,
    alreadyEnrolled: 0,
    doesNotExist: 0,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetState = () => {
    setSelectedFile(null);
    setStep("upload");
    setValidating(false);
    setEnrolling(false);
    setValidationResults([]);
    setSummary({ total: 0, valid: 0, alreadyEnrolled: 0, doesNotExist: 0 });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext === "xlsx" || ext === "xls" || ext === "csv") {
        setSelectedFile(file);
      } else {
        Failure("Please upload an Excel (.xlsx, .xls) or CSV (.csv) file");
      }
    }
  };

  const handleValidate = async () => {
    if (!selectedFile) {
      Failure("Please select a file to validate");
      return;
    }
    if (!courseInstanceId && !courseId) {
      Failure("Course instance not identified");
      return;
    }

    try {
      setValidating(true);
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (courseInstanceId) formData.append("course_instance_id", String(courseInstanceId));
      if (courseId) formData.append("course_id", String(courseId));

      const res: any = await Models.course_enrollment.validateBulkUpload(formData);
      const rows: RowValidationResult[] = res?.row_results || [];

      let validCount = 0;
      let alreadyEnrolledCount = 0;
      let notFoundCount = 0;

      rows.forEach((r) => {
        if (r.status === "valid") validCount++;
        else if (r.status === "already_enrolled") alreadyEnrolledCount++;
        else if (r.status === "does_not_exist") notFoundCount++;
      });

      setValidationResults(rows);
      setSummary({
        total: rows.length,
        valid: validCount,
        alreadyEnrolled: alreadyEnrolledCount,
        doesNotExist: notFoundCount,
      });
      setStep("results");
    } catch (err: any) {
      console.error("Validation error:", err);
      Failure(typeof err === "string" ? err : err?.message || "Failed to validate file");
    } finally {
      setValidating(false);
    }
  };

  const handleConfirmEnrollment = async () => {
    if (!selectedFile) return;

    try {
      setEnrolling(true);
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (courseInstanceId) formData.append("course_instance_id", String(courseInstanceId));
      if (courseId) formData.append("course_id", String(courseId));

      const res: any = await Models.course_enrollment.bulkUpload(formData);
      const enrolledCount = res?.enrolled_count ?? summary.valid;
      Success(`Successfully enrolled ${enrolledCount} students!`);
      onSuccess?.();
      handleClose();
    } catch (err: any) {
      console.error("Bulk upload error:", err);
      Failure(typeof err === "string" ? err : err?.message || "Failed to enroll students");
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <ModalShell
      title={step === "upload" ? "Bulk Student Enrollment" : "Enrollment Validation Results"}
      subtitle={courseName ? `Course: ${courseName}` : "Upload register numbers to validate and enroll"}
      icon={<FileSpreadsheet className="h-4 w-4 text-[#2E24F6]" />}
      open={open}
      onClose={handleClose}
      maxWidth="max-w-2xl"
      footer={
        step === "upload" ? (
          <div className="flex w-full items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="ui-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleValidate}
              disabled={!selectedFile || validating}
              className="ui-btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {validating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Validating Roster...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Validate Roster</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep("upload")}
              className="ui-btn-secondary-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Upload</span>
            </button>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                className="ui-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEnrollment}
                disabled={summary.valid === 0 || enrolling}
                className="ui-btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {enrolling ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Enrolling...</span>
                  </>
                ) : (
                  <>
                    <Users className="h-4 w-4" />
                    <span>Confirm &amp; Enroll ({summary.valid} Students)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )
      }
    >
      <div className="space-y-4">
        {step === "upload" ? (
          <>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition ${
                isDragging
                  ? "border-[#1D0EFF] bg-[#EEF2FF]/60"
                  : selectedFile
                  ? "border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20"
                  : "border-[#DDE3FA] bg-[#f9faff] hover:border-[#8472FF] hover:bg-[#EEF2FF]/35 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:bg-slate-800"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="ui-icon-badge !h-12 !w-12 rounded-2xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
                <Upload className="h-6 w-6" />
              </div>

              {selectedFile ? (
                <div className="mt-3">
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                    {selectedFile.name}
                  </p>
                  <p className="ui-muted-text mt-1 !text-xs">
                    {(selectedFile.size / 1024).toFixed(1)} KB — Click to change file
                  </p>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Click to browse or drag and drop Excel/CSV file
                  </p>
                  <p className="ui-muted-text mt-1 !text-xs">
                    Supports .xlsx, .xls, .csv (at most 60 student enrollments per file)
                  </p>
                </div>
              )}
            </div>

            <div className="ui-subcard !border-[#DDE3FA] !bg-[#EEF2FF]/60 !p-4 text-xs text-slate-700 dark:!border-indigo-900/40 dark:!bg-indigo-950/20 dark:text-indigo-200">
              <p className="font-bold text-[#2E24F6] dark:text-indigo-300 mb-1">Expected Format:</p>
              <p>
                The file must include a column containing student register numbers with header{" "}
                <code className="ui-table-code">register_number</code> or{" "}
                <code className="ui-table-code">student_id</code>.
              </p>
            </div>
          </>
        ) : (
          <>
            {/* Step 2: Results View */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="ui-subcard !p-3 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Rows</span>
                <p className="mt-0.5 text-lg font-black text-slate-900 dark:text-white">{summary.total}</p>
              </div>
              <div className="ui-subcard !border-emerald-200 !bg-emerald-50/60 !p-3 text-center dark:!border-emerald-800 dark:!bg-emerald-950/20">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Ready to Enroll</span>
                <p className="mt-0.5 text-lg font-black text-emerald-600 dark:text-emerald-400">{summary.valid}</p>
              </div>
              <div className="ui-subcard !border-amber-200 !bg-amber-50/60 !p-3 text-center dark:!border-amber-800 dark:!bg-amber-950/20">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Already Enrolled</span>
                <p className="mt-0.5 text-lg font-black text-amber-600 dark:text-amber-400">{summary.alreadyEnrolled}</p>
              </div>
              <div className="ui-subcard !border-rose-200 !bg-rose-50/60 !p-3 text-center dark:!border-rose-800 dark:!bg-rose-950/20">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">Not Found</span>
                <p className="mt-0.5 text-lg font-black text-rose-600 dark:text-rose-400">{summary.doesNotExist}</p>
              </div>
            </div>

            {/* Validation Table */}
            <div className="ui-subcard !p-0 overflow-hidden">
              <div className="max-h-[320px] overflow-x-auto overflow-y-auto">
                <table className="ui-table !mt-0 text-left">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th className="w-10 text-center">#</th>
                      <th className="whitespace-nowrap">Register Number</th>
                      <th className="whitespace-nowrap">Student Name</th>
                      <th className="whitespace-nowrap">Validation Status</th>
                      <th className="whitespace-nowrap">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validationResults.map((row, idx) => {
                      const isValid = row.status === "valid";
                      const isEnrolled = row.status === "already_enrolled";
                      return (
                        <tr
                          key={`${row.register_number}-${idx}`}
                          className={
                            isValid
                              ? ""
                              : isEnrolled
                              ? "!bg-amber-50/30 dark:!bg-amber-950/10"
                              : "!bg-rose-50/30 dark:!bg-rose-950/10"
                          }
                        >
                          <td className="text-center font-semibold text-slate-400">{idx + 1}</td>
                          <td>
                            <span className="ui-table-code">{row.register_number}</span>
                          </td>
                          <td className="font-semibold text-slate-900 dark:text-white">
                            {row.student_name || "-"}
                          </td>
                          <td>
                            {isValid ? (
                              <span className="ui-badge-success !inline-flex !items-center !gap-1 !rounded-full">
                                <CheckCircle2 className="h-3 w-3" /> Valid
                              </span>
                            ) : isEnrolled ? (
                              <span className="ui-badge-warning !inline-flex !items-center !gap-1 !rounded-full">
                                <AlertTriangle className="h-3 w-3" /> Already Enrolled
                              </span>
                            ) : (
                              <span className="ui-badge-danger !inline-flex !items-center !gap-1 !rounded-full">
                                <XCircle className="h-3 w-3" /> Does Not Exist
                              </span>
                            )}
                          </td>
                          <td className="text-slate-600 dark:text-slate-400">
                            {row.message}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
};
