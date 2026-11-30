import React, { useState } from "react";
import { useRouter } from "next/router";
import {
  Calendar,
  Clock,
  Award,
  Users,
  FileCheck,
  Archive,
  RotateCcw,
  Trash2,
  MoreVertical,
  CheckCircle,
  FileText,
  AlertCircle,
  Sparkles,
  Edit2,
} from "lucide-react";
import { CIATestItem } from "@/types/cia-test.types";

interface CiaTestCardProps {
  test: CIATestItem;
  isArchivedView: boolean;
  actionLoading: boolean;
  onArchive: (id: number) => void;
  onUnarchive: (id: number) => void;
  onDelete: (id: number) => void;
  onEdit?: (id: number) => void;
}

export const CiaTestCard: React.FC<CiaTestCardProps> = ({
  test,
  isArchivedView,
  actionLoading,
  onArchive,
  onUnarchive,
  onDelete,
  onEdit,
}) => {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  // Status color badge (common classes)
  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case "draft":
        return "ui-badge-warning";
      case "scheduled":
        return "ui-badge-info";
      case "published":
        return "ui-badge-purple";
      case "completed":
        return "ui-badge-success";
      case "archived":
        return "ui-badge-code !bg-slate-100 !text-slate-600 !border-slate-200 dark:!bg-slate-800 dark:!text-slate-300 dark:!border-slate-700";
      default:
        return "ui-badge-purple";
    }
  };

  const assignedInstances = test.assigned_instances || [];
  const assignedCount = test.assigned_instances_count ?? assignedInstances.length;
  const totalEnrolled =
    test.total_students_enrolled ??
    assignedInstances.reduce((sum, inst) => sum + (inst.enrolled_students_count || 0), 0);

  return (
    <div className="ui-subcard relative p-5 transition-all duration-200 hover:border-indigo-300 hover:shadow-md">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Test Type Badge */}
          <span className="ui-badge-purple uppercase">
            {test.test_type || "CIA"}
          </span>

          {/* Test Code */}
          <span className="ui-badge-code">
            {test.test_code}
          </span>

          {/* Status Badge */}
          <span className={`capitalize ${getStatusBadge(test.status)}`}>
            {test.status || "Draft"}
          </span>
        </div>

        {/* Action Button & Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            disabled={actionLoading}
            className="ui-btn-icon !p-2"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div className="ui-subcard absolute right-0 top-9 z-20 w-44 py-1.5 px-0 shadow-xl">
                {!isArchivedView && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      if (onEdit) {
                        onEdit(test.id);
                      } else {
                        alert("Edit screen coming soon!");
                      }
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <Edit2 className="h-3.5 w-3.5 text-color2" />
                    <span>Edit Test</span>
                  </button>
                )}

                {!isArchivedView ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onArchive(test.id);
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <Archive className="h-3.5 w-3.5 text-amber-500" />
                    <span>Move to Archive</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onUnarchive(test.id);
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-purple-500" />
                    <span>Restore Test</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (window.confirm("Are you sure you want to delete this CIA test?")) {
                      onDelete(test.id);
                    }
                  }}
                  className="flex w-full items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Test</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Test Name */}
      <h3 className="section-ti mb-2">
        {test.test_name}
      </h3>

      {/* Meta Grid: Date, Time, Duration, Max Marks, Branch & Sem */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-[#eceffb] bg-[#f9faff] p-3 dark:border-slate-700 dark:bg-slate-800/60 mb-4">
        {/* Date & Time */}
        <div className="ui-body-text flex items-center gap-2 !text-xs">
          <Calendar className="h-4 w-4 text-tabicon shrink-0" />
          <span>
            {test.test_date || "Date Unscheduled"}
            {test.start_time && ` • ${test.start_time}`}
          </span>
        </div>

        {/* Duration & Marks */}
        <div className="ui-body-text flex items-center gap-2 !text-xs">
          <Clock className="h-4 w-4 text-color2 shrink-0" />
          <span>
            {test.duration_minutes || 90} Mins • <strong>{test.max_marks || 50} Marks</strong>
          </span>
        </div>

        {/* Academic Details */}
        <div className="ui-body-text flex items-center gap-2 !text-xs">
          <Award className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            {test.branch || "CSE"} • Sem {test.semester || 1} • {test.academic_year || "2026-2027"}
          </span>
        </div>
      </div>

      {/* Assigned Course Instances / Sections (M:N Assignment) */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="section-ti-sec flex items-center gap-1.5 uppercase tracking-wider !text-xs">
            <Users className="h-3.5 w-3.5 text-tabicon" />
            <span>Assigned Sections ({assignedCount}):</span>
          </span>
          {totalEnrolled > 0 && (
            <span className="ui-badge-info">
              {totalEnrolled} Total Students
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {assignedInstances.length > 0 ? (
            assignedInstances.map((inst, idx) => (
              <span
                key={idx}
                className="ui-badge-purple"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                <span>
                  {inst.course_instance_name || inst.instance_name || `Section ${inst.course_instance_id || inst.instance_id || inst.id}`}
                </span>
                {inst.enrolled_students_count ? (
                  <span className="text-[10px] opacity-80">
                    ({inst.enrolled_students_count} std)
                  </span>
                ) : null}
              </span>
            ))
          ) : (
            <span className="ui-badge-warning">
              <AlertCircle className="h-3 w-3" />
              <span>No sections assigned yet</span>
            </span>
          )}
        </div>
      </div>

      {/* Question Paper & Template Link Status */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-4">
          <div className="ui-muted-text flex items-center gap-1.5">
            <FileCheck
              className={`h-4 w-4 ${
                test.question_paper_template_id || test.has_template
                  ? "text-emerald-500"
                  : "text-slate-400"
              }`}
            />
            <span>
              {test.question_paper_template_id || test.has_template
                ? "Blueprint Template Linked"
                : "No Template"}
            </span>
          </div>

          <div className="ui-muted-text flex items-center gap-1.5">
            <FileText
              className={`h-4 w-4 ${
                test.question_paper_id || test.has_question_paper
                  ? "text-emerald-500"
                  : "text-slate-400"
              }`}
            />
            <span>
              {test.question_paper_id || test.has_question_paper
                ? "Question Paper Ready"
                : "QP Pending"}
            </span>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2">
          {test.question_paper_template_id && (
            <button
              type="button"
              onClick={() => {
                const cId = test.course_id || router.query.courseId;
                const testNameParam = test.test_name ? `&testName=${encodeURIComponent(test.test_name)}` : "";
                router.push(
                  `/neurobe/question-bank/${cId}/templates/${test.question_paper_template_id}/assembly?testId=${test.id}${testNameParam}`
                );
              }}
              className="ui-btn-primary-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Assemble Paper</span>
            </button>
          )}

          {!isArchivedView ? (
            <button
              type="button"
              onClick={() => onArchive(test.id)}
              disabled={actionLoading}
              className="ui-btn-secondary-sm"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Archive</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onUnarchive(test.id)}
              disabled={actionLoading}
              className="ui-btn-secondary-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CiaTestCard;
