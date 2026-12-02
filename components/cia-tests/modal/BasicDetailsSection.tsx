import React from "react";
import { CreateCIATestPayload } from "@/types/cia-test.types";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface BasicDetailsSectionProps {
  courseCode: string;
  formData: CreateCIATestPayload;
  formErrors: Record<string, string>;
  onChange: (field: keyof CreateCIATestPayload, val: any) => void;
}

export const BasicDetailsSection: React.FC<BasicDetailsSectionProps> = ({
  courseCode,
  formData,
  formErrors,
  onChange,
}) => {
  return (
    <div className="ui-subcard space-y-4 p-4">
      <h4 className="section-ti-sec uppercase tracking-wider !text-xs text-tabicon">
        1. Assessment Identity &amp; Classification
      </h4>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Course Code (Locked / Auto-set) */}
        <div>
          <label className="ui-label block">
            Course Code (Inherited)
          </label>
          <input
            type="text"
            value={courseCode || "CS301"}
            disabled
            className="ui-input cursor-not-allowed !bg-slate-100 font-bold !text-slate-500 dark:!bg-slate-800/70 dark:!text-slate-400"
          />
        </div>

        {/* Test Type */}
        <div>
          <label className="ui-label block">
            Test Type <span className="text-rose-500">*</span>
          </label>
          <StyledSelect
            value={formData.test_type}
            onChange={(e) => onChange("test_type", e.target.value)}
            className="ui-select w-full !rounded-xl mt-1"
          >
            <option value="CIA">CIA (Continuous Internal Assessment)</option>
            <option value="MODEL">Model Examination</option>
            <option value="RETEST">Retest / Improvement</option>
            <option value="QUIZ">Quiz / Unit Assessment</option>
            <option value="ASSIGNMENT">Assignment Exam</option>
            <option value="EXTERNAL">External Exam</option>
          </StyledSelect>
        </div>

        {/* Test Name */}
        <div className="sm:col-span-2">
          <label className="ui-label block">
            Assessment Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={formData.test_name}
            onChange={(e) => onChange("test_name", e.target.value)}
            placeholder="e.g. CIA-1 Continuous Assessment 2026"
            className={`ui-input ${
              formErrors.test_name
                ? "!border-rose-400 !bg-rose-50 dark:!border-rose-600 dark:!bg-rose-950/20"
                : ""
            }`}
          />
          {formErrors.test_name && (
            <p className="mt-1 text-[11px] font-medium text-rose-500">{formErrors.test_name}</p>
          )}
        </div>

        {/* Test Code */}
        <div>
          <label className="ui-label block">
            Unique Exam Code <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={formData.test_code}
            onChange={(e) => onChange("test_code", e.target.value)}
            placeholder="e.g. CS301-CIA1-2026"
            className={`ui-input font-mono ${
              formErrors.test_code
                ? "!border-rose-400 !bg-rose-50 dark:!border-rose-600 dark:!bg-rose-950/20"
                : ""
            }`}
          />
          {formErrors.test_code && (
            <p className="mt-1 text-[11px] font-medium text-rose-500">{formErrors.test_code}</p>
          )}
        </div>

        {/* Branch / Department */}
        <div>
          <label className="ui-label block">
            Branch / Department <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={formData.branch}
            onChange={(e) => onChange("branch", e.target.value)}
            placeholder="e.g. CSE, IT, ECE"
            className="ui-input"
          />
        </div>

        {/* Academic Year */}
        <div>
          <label className="ui-label block">
            Academic Year
          </label>
          <input
            type="text"
            value={formData.academic_year}
            onChange={(e) => onChange("academic_year", e.target.value)}
            placeholder="e.g. 2026-2027"
            className="ui-input"
          />
        </div>

        {/* Year & Semester */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="ui-label block">
              Year
            </label>
            <StyledSelect
              value={formData.year}
              onChange={(e) => onChange("year", Number(e.target.value))}
              className="ui-select w-full !rounded-xl"
            >
              <option value={1}>1st Year</option>
              <option value={2}>2nd Year</option>
              <option value={3}>3rd Year</option>
              <option value={4}>4th Year</option>
            </StyledSelect>
          </div>

          <div>
            <label className="ui-label block">
              Semester
            </label>
            <StyledSelect
              value={formData.semester}
              onChange={(e) => onChange("semester", Number(e.target.value))}
              className="ui-select w-full !rounded-xl"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Sem {s}
                </option>
              ))}
            </StyledSelect>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BasicDetailsSection;
