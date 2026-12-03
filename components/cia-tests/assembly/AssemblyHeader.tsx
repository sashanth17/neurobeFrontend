import React from "react";
import { useRouter } from "next/router";
import {
  ArrowLeft,
  FileCheck,
  Eye,
  UploadCloud,
  Award,
  Layers,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { QuestionPaperTemplate } from "@/types/cia-test.types";

interface AssemblyHeaderProps {
  courseId: string | number;
  courseCode: string;
  courseTitle: string;
  template: QuestionPaperTemplate | null;
  assemblyStats: {
    totalSlots: number;
    assignedSlots: number;
    percentage: number;
  };
  onOpenPreview: () => void;
  onOpenUploadPdf: () => void;
  onBack?: () => void;
}

export const AssemblyHeader: React.FC<AssemblyHeaderProps> = ({
  courseId,
  courseCode,
  courseTitle,
  template,
  assemblyStats,
  onOpenPreview,
  onOpenUploadPdf,
  onBack,
}) => {
  const router = useRouter();
  const remainingSlots = Math.max(
    0,
    assemblyStats.totalSlots - assemblyStats.assignedSlots,
  );
  const clampedPercentage = Math.min(100, Math.max(0, assemblyStats.percentage));
  const isComplete =
    assemblyStats.totalSlots > 0 &&
    assemblyStats.assignedSlots >= assemblyStats.totalSlots;

  return (
    <div className="ui-card space-y-4">
      {/* Top Navigation Row */}
      <div className="ui-card-header pb-3">
        <button
          type="button"
          onClick={() => {
            if (onBack) {
              onBack();
            } else {
              router.push(`/neurobe/course-artifacts?course_id=${courseId}&tab=cia`);
            }
          }}
          className="ui-btn-ghost"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Course Blueprints &amp; Assessments</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-badge-code">
            <Award className="mr-1 h-3.5 w-3.5" />
            Target: {template?.total_maximum_marks || 0} Marks
          </span>

          <span
            className={`uppercase tracking-wider ${
              template?.status === "verified" ? "ui-badge-success" : "ui-badge-warning"
            }`}
          >
            {template?.status || "Draft"}
          </span>
        </div>
      </div>

      {/* Main Title & Action Row */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3">
          <div className="ui-icon-badge shrink-0">
            <FileCheck />
          </div>
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="ui-badge-code">{courseCode}</span>
              <span className="ui-muted-text truncate">{courseTitle}</span>
            </div>

            <h1 className="section-ti flex flex-wrap items-center gap-1.5">
              <span>Question Assembly Studio:</span>
              <span className="text-tabicon">
                {template?.template_name || "Blueprint"}
              </span>
            </h1>
            <p className="section-mini-cap mt-0.5">
              Map candidate pool questions and AI-generated prompts into question paper blueprint slots.
            </p>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenPreview}
            className="ui-btn-secondary w-full sm:w-auto"
          >
            <Eye className="h-4 w-4" />
            <span>Live Exam Paper Preview</span>
          </button>

          <button
            type="button"
            onClick={onOpenUploadPdf}
            className="ui-btn-primary w-full sm:w-auto"
          >
            <UploadCloud className="h-4 w-4" />
            <span>Store Final Paper PDF</span>
          </button>
        </div>
      </div>

      {/* Assembly Progress Bar */}
      <div className="ui-subcard space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="ui-icon-badge shrink-0 rounded-xl bg-indigo-50 dark:bg-indigo-950/60">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="section-ti-sec">Blueprint Slot Allocation Progress</h2>
              <p className="section-mini-cap mt-0.5">
                Track assigned question paper slots and remaining blueprint requirements before finalizing.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            <span
              className={
                isComplete
                  ? "ui-badge-success"
                  : "ui-badge-code"
              }
            >
              {assemblyStats.assignedSlots} / {assemblyStats.totalSlots} Assigned
            </span>
            <span
              className={
                isComplete
                  ? "ui-badge-success"
                  : "ui-badge-warning"
              }
            >
              {isComplete ? "Ready to Finalize" : `${remainingSlots} Remaining`}
            </span>
            <span className="stat-value">
              {clampedPercentage}%
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5 dark:bg-slate-700/80">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${clampedPercentage}%`,
                background: isComplete
                  ? "linear-gradient(90deg, #059669 0%, #10b981 100%)"
                  : "linear-gradient(90deg, #1D0EFF 0%, #6E33F9 100%)",
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="ui-muted-text">
              {assemblyStats.totalSlots === 0
                ? "No blueprint slots configured yet."
                : isComplete
                  ? "All blueprint slots are mapped. You can preview or store the final exam paper PDF."
                  : `${remainingSlots} slot${remainingSlots === 1 ? "" : "s"} remaining to complete this blueprint.`}
            </span>
            <span className="ui-muted-text tabular-nums">
              {assemblyStats.assignedSlots} of {assemblyStats.totalSlots} slots filled
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssemblyHeader;
