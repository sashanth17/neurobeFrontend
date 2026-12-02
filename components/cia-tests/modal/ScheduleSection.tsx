import React from "react";
import { CreateCIATestPayload } from "@/types/cia-test.types";

interface ScheduleSectionProps {
  formData: CreateCIATestPayload;
  formErrors: Record<string, string>;
  onChange: (field: keyof CreateCIATestPayload, val: any) => void;
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  formData,
  formErrors,
  onChange,
}) => {
  return (
    <div className="ui-subcard space-y-4 p-4">
      <h4 className="section-ti-sec uppercase tracking-wider !text-xs text-tabicon">
        3. Schedule &amp; Scoring Parameters
      </h4>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
        {/* Test Date */}
        <div>
          <label className="ui-label block">
            Exam Date <span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            value={formData.test_date || ""}
            onChange={(e) => onChange("test_date", e.target.value)}
            className={`ui-input ${
              formErrors.test_date
                ? "!border-rose-400 !bg-rose-50 dark:!border-rose-600 dark:!bg-rose-950/20"
                : ""
            }`}
          />
        </div>

        {/* Start Time */}
        <div>
          <label className="ui-label block">
            Start Time
          </label>
          <input
            type="text"
            value={formData.start_time || "09:30 AM"}
            onChange={(e) => onChange("start_time", e.target.value)}
            placeholder="09:30 AM"
            className="ui-input"
          />
        </div>

        {/* End Time */}
        <div>
          <label className="ui-label block">
            End Time
          </label>
          <input
            type="text"
            value={formData.end_time || "11:00 AM"}
            onChange={(e) => onChange("end_time", e.target.value)}
            placeholder="11:00 AM"
            className="ui-input"
          />
        </div>

        {/* Duration */}
        <div>
          <label className="ui-label block">
            Duration (Mins) <span className="text-rose-500">*</span>
          </label>
          <input
            type="number"
            min={15}
            max={300}
            value={formData.duration_minutes || 90}
            onChange={(e) => onChange("duration_minutes", Number(e.target.value))}
            className="ui-input"
          />
        </div>

        {/* Max Marks (Dynamic - Derived from Template) */}
        <div className="sm:col-span-2 md:col-span-4">
          <label className="ui-label mb-1 flex flex-wrap items-center justify-between gap-1">
            <span>Maximum Marks</span>
            <span className="text-[10px] font-semibold text-tabicon">
              * Decided automatically by assigned Template
            </span>
          </label>
          <div className="flex items-center gap-3">
            <div className="ui-badge-code !flex flex-1 !justify-between !rounded-xl !px-4 !py-2.5">
              <span>Total Maximum Score:</span>
              <span className="text-sm font-extrabold">
                {formData.max_marks || 50} Marks
              </span>
            </div>
            <input
              type="hidden"
              value={formData.max_marks || 50}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScheduleSection;
