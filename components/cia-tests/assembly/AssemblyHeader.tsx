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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="ui-icon-badge !h-7 !w-7 shrink-0">
            <FileCheck className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <h1 className="text-xs font-bold text-slate-900 dark:text-white truncate">
              Question Assembly Studio:{" "}
              <span className="text-tabicon">
                {template?.template_name || "Blueprint"}
              </span>
            </h1>
            <span className="ui-badge-code !text-[10px] !py-0 !px-1.5">{courseCode}</span>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenPreview}
            className="ui-btn-secondary !h-7 !px-2.5 !text-[11px] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Live Exam Paper Preview</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AssemblyHeader;
