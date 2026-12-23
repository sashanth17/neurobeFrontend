import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  Calendar,
  Clock,
  Eye,
  FileText,
  Loader2,
  Play,
  Award,
  X,
  CheckCircle2,
  Zap,
} from "lucide-react";
import Models from "@/imports/models.import";
import { StudentMcqTestItem, StudentProfile } from "@/models/student.model";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface StudentCourseMcqTabProps {
  courseInstanceId: number;
  student: StudentProfile | null;
}

type StatusFilter = "all" | "completed" | "upcoming" | "live";

const STATUS_BADGE: Record<string, string> = {
  Live: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  Upcoming: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  Completed: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
};

export default function StudentCourseMcqTab({
  courseInstanceId,
  student,
}: StudentCourseMcqTabProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [tests, setTests] = useState<StudentMcqTestItem[]>([]);
  const [detailsModal, setDetailsModal] = useState<StudentMcqTestItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getCourseMcqTests(courseInstanceId, { status: statusFilter })
      .then((res) => {
        if (!cancelled) setTests(res?.tests || []);
      })
      .catch((err) => {
        console.error("Failed to fetch course MCQ tests", err);
        if (!cancelled) setTests([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseInstanceId, statusFilter]);

  const handleStartTest = (test: StudentMcqTestItem) => {
    const codeQuery = test.secure_code ? `&code=${encodeURIComponent(test.secure_code)}` : "";
    const emailQuery = student?.email ? `&email=${encodeURIComponent(student.email)}` : "";
    router.push(
      `/neurobe/student-mcq-test?test_id=${test.raw_id}${codeQuery}&student_id=${student?.id || ""}${emailQuery}`
    );
  };

  const handleViewResults = (test: StudentMcqTestItem) => {
    router.push(
      `/neurobe/student-report?test_id=${test.raw_id}&student_id=${student?.id || ""}&source=${test.source || "online_mcq"}`
    );
  };

  return (
    <div className="space-y-4">
      <div className="ui-card !py-3 !px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="section-ti">
          Course MCQ Assessments ({tests.length})
        </div>
        <div className="flex items-center gap-2">
          <span className="ui-muted-text !text-[11px] font-semibold">Filter:</span>
          <StyledSelect
            value={statusFilter}
            onChange={(e: any) => setStatusFilter(e.target.value as StatusFilter)}
            className="ui-select !h-8 !py-1 !text-xs min-w-[160px]"
          >
            <option value="all">All Tests</option>
            <option value="completed">Completed Tests</option>
            <option value="upcoming">Upcoming Tests</option>
            <option value="live">Live Tests</option>
          </StyledSelect>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-[#003d8e]" />
        </div>
      ) : tests.length === 0 ? (
        <div className="ui-card ui-empty-state">
          <p className="no-content-text">No MCQ tests found for this filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {tests.map((test) => (
            <div key={test.id} className="ui-card !p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="section-ti-sec truncate">
                      {test.title}
                    </div>
                    <div className="ui-muted-text !text-[10px] font-mono">{test.test_code}</div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex-shrink-0 ${
                      STATUS_BADGE[test.status] || STATUS_BADGE.Upcoming
                    }`}
                  >
                    {test.status}
                  </span>
                </div>

                <p className="ui-muted-text !text-[11px] line-clamp-2">
                  {test.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 ui-muted-text !text-[11px] pt-1">
                  {test.test_date && (
                    <span className="inline-flex items-center gap-1 text-inherit">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {test.test_date}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-inherit">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {test.duration_minutes} mins
                  </span>
                  {test.my_score_pct !== null && test.my_score_pct !== undefined && (
                    <span className="inline-flex items-center gap-1 font-bold !text-emerald-600 dark:!text-emerald-400">
                      <Award className="w-3 h-3" />
                      {test.my_score_pct}%
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {test.status === "Live" && test.can_start && (
                  <button
                    type="button"
                    onClick={() => handleStartTest(test)}
                    className="ui-btn-primary-sm flex-1 justify-center cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Test</span>
                  </button>
                )}

                {test.status === "Completed" && (
                  <button
                    type="button"
                    onClick={() => handleViewResults(test)}
                    className="ui-btn-primary-sm flex-1 justify-center cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Results</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDetailsModal(test)}
                  className="ui-btn-secondary-sm justify-center cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Details</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Test Details Modal */}
      {detailsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="ui-card !p-5 max-w-md w-full space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="section-ti">
                  {detailsModal.title}
                </h3>
                <p className="ui-muted-text !text-[11px] font-mono">{detailsModal.test_code}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsModal(null)}
                className="ui-btn-icon cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Type:</span>
                <span className="font-semibold">{detailsModal.test_type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="font-semibold">{detailsModal.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Duration:</span>
                <span className="font-semibold">{detailsModal.duration_minutes} minutes</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Questions:</span>
                <span className="font-semibold">{detailsModal.question_count ?? "N/A"}</span>
              </div>
              {detailsModal.test_date && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Window:</span>
                  <span className="font-semibold">
                    {detailsModal.test_date} ({detailsModal.start_time} - {detailsModal.end_time})
                  </span>
                </div>
              )}
              {detailsModal.topics && detailsModal.topics.length > 0 && (
                <div>
                  <span className="text-slate-400 block mb-1">Topics:</span>
                  <div className="flex flex-wrap gap-1">
                    {detailsModal.topics.map((t, i) => (
                      <span key={i} className="ui-badge-code !text-[10px]">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {detailsModal.status === "Completed" && (
                <button
                  type="button"
                  onClick={() => handleViewResults(detailsModal)}
                  className="ui-btn-primary-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>View Results</span>
                </button>
              )}
              {detailsModal.status === "Live" && detailsModal.can_start && (
                <button
                  type="button"
                  onClick={() => handleStartTest(detailsModal)}
                  className="ui-btn-primary-sm cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Start Test</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailsModal(null)}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
