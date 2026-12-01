import React from "react";
import { useRouter } from "next/router";
import {
  FileCheck,
  Trash2,
  Edit3,
  Award,
  Layers,
  AlertCircle,
  CheckCircle2,
  Lock,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { QuestionPaperTemplate } from "@/types/cia-test.types";
import { toast } from "react-toastify";

interface TemplateCardProps {
  template: QuestionPaperTemplate;
  courseId?: string | number;
  actionLoading: boolean;
  onEdit: (template: QuestionPaperTemplate) => void;
  onDelete: (id: number) => void;
}

export const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  courseId,
  actionLoading,
  onEdit,
  onDelete,
}) => {
  const router = useRouter();

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case "verified":
        return "ui-badge-success";
      case "underreview":
        return "ui-badge-purple";
      case "build":
        return "ui-badge-info";
      case "drafted":
      default:
        return "ui-badge-warning";
    }
  };

  const sections = template.sections || [];
  const totalQuestions = sections.reduce(
    (sum, sec) => sum + (sec.questions?.length || 0),
    0
  );

  // Business Protection Rules: Locked once assigned to 1+ CIA tests
  const isEditable =
    template.is_editable !== false &&
    (!template.assigned_tests_count || template.assigned_tests_count === 0);

  const isDeletable =
    template.is_deletable !== false &&
    (!template.assigned_tests_count || template.assigned_tests_count === 0);

  // User must finalize the CO of each question before being able to assemble
  const isCoFinalized =
    sections.length > 0 &&
    sections.every(
      (sec) =>
        sec.questions &&
        sec.questions.length > 0 &&
        sec.questions.every((q) => Boolean(q.target_co && q.target_co.trim()))
    );

  const handleOpenAssembly = () => {
    if (!isCoFinalized) {
      toast.warning(
        "Please finalize the Course Outcome (CO) of each question in the template blueprint before assembling questions."
      );
      onEdit(template);
      return;
    }
    const cId = courseId || template.course_id || router.query.courseId;
    if (cId) {
      router.push(`/neurobe/question-bank/${cId}/templates/${template.id}/assembly`);
    }
  };

  return (
    <div className="ui-card relative flex flex-col justify-between transition-all duration-200 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-600">
      <div>
        {/* Header row: Status and Total Marks */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`uppercase tracking-wider ${getStatusBadge(template.status)}`}>
              {template.status || "drafted"}
            </span>

            {!isCoFinalized && (
              <span className="ui-badge-warning">
                <AlertCircle className="h-3 w-3" />
                CO Finalization Required
              </span>
            )}
          </div>

          <span className="ui-badge-code shrink-0">
            <Award className="mr-1 h-3.5 w-3.5" />
            {template.total_maximum_marks} Marks
          </span>
        </div>

        {/* Template Name */}
        <h3 className="section-ti mb-1 line-clamp-2">{template.template_name}</h3>

        {/* Description */}
        {template.description && (
          <p className="section-mini-cap mb-4 line-clamp-2">{template.description}</p>
        )}

        {/* Section Structure Chips */}
        <div className="ui-subcard mb-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Layers className="h-3.5 w-3.5 text-tabicon" />
            <span>
              Blueprint: {sections.length} Section{sections.length !== 1 ? "s" : ""} •{" "}
              {totalQuestions} Questions
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {sections.map((sec, idx) => (
              <span key={idx} className="ui-badge-code">
                <strong className="mr-1 font-bold">{sec.section_name}:</strong>
                {sec.allocated_marks}M ({sec.questions?.length || 0} Qs)
              </span>
            ))}
          </div>
        </div>
      </div>

      <div>
        {/* Assembly Studio CTA Button */}
        <button
          type="button"
          onClick={handleOpenAssembly}
          className={`group mb-3 w-full ${
            isCoFinalized
              ? "ui-btn-primary"
              : "inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900 shadow-sm transition hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
          }`}
        >
          {isCoFinalized ? (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              <span>Question Assembly Studio</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </>
          ) : (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
              <span>Finalize Question COs to Assemble</span>
            </>
          )}
        </button>

        {/* Footer: Status Guard, Edit & Delete CTAs */}
        <div className="flex items-center justify-between border-t border-indigo-100/70 pt-3 text-xs dark:border-slate-800">
          <div>
            {!isEditable ? (
              <span
                title={`Assigned to ${template.assigned_tests_count || 1} CIA test(s). Editing and deletion are locked.`}
                className="ui-badge-warning"
              >
                <Lock className="h-3 w-3" />
                Locked ({template.assigned_tests_count || 1} Tests)
              </span>
            ) : (
              <span className="ui-badge-success">
                <CheckCircle2 className="h-3 w-3" />
                Editable (Unassigned)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Edit Button with Protection Tooltip */}
            <button
              type="button"
              onClick={() => onEdit(template)}
              disabled={actionLoading || !isEditable}
              title={
                !isEditable
                  ? `Locked: Assigned to ${template.assigned_tests_count || 1} CIA test(s). Unassign to edit.`
                  : "Edit question paper blueprint template"
              }
              className="ui-btn-secondary-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </button>

            {/* Delete Button with Protection */}
            <button
              type="button"
              onClick={() => {
                if (!isDeletable) {
                  alert(
                    `Cannot delete template: It is currently assigned to ${
                      template.assigned_tests_count || 1
                    } active CIA test(s). Unassign the template from those tests first.`
                  );
                  return;
                }
                if (window.confirm(`Delete question paper template "${template.template_name}"?`)) {
                  onDelete(template.id);
                }
              }}
              disabled={actionLoading || !isDeletable}
              title={
                !isDeletable
                  ? `Assigned to ${template.assigned_tests_count || 1} CIA test(s)`
                  : "Delete Template"
              }
              className="ui-btn-icon-danger disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="sr-only">Delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TemplateCard;
