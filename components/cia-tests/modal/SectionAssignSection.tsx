import React, { useState } from "react";
import { Users, CheckSquare, Square, AlertCircle, ChevronDown, ChevronUp } from "lucide-react";
import { CourseInstanceOption } from "@/types/cia-test.types";

interface SectionAssignSectionProps {
  availableInstances: CourseInstanceOption[];
  selectedInstanceIds: number[];
  instancesLoading: boolean;
  errorMessage?: string;
  onToggle: (id: number) => void;
  onSelectAll: () => void;
}

const getSectionDisplayName = (inst: CourseInstanceOption): string => {
  const name =
    inst.course_instance_name?.trim() ||
    inst.section_name?.trim() ||
    inst.instance_name?.trim() ||
    inst.name?.trim();

  if (name) return name;
  if (inst.section) return `Section ${inst.section}`;
  return `Section ${inst.id}`;
};

const getStudentCount = (inst: CourseInstanceOption): number => {
  return (
    inst.enrolled_students_count ??
    inst.students_count ??
    inst.total_enrolled ??
    inst.student_count ??
    0
  );
};

export const SectionAssignSection: React.FC<SectionAssignSectionProps> = ({
  availableInstances,
  selectedInstanceIds,
  instancesLoading,
  errorMessage,
  onToggle,
  onSelectAll,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const allSelected =
    availableInstances.length > 0 &&
    selectedInstanceIds.length === availableInstances.length;

  const totalSelectedStudents = availableInstances
    .filter((inst) => selectedInstanceIds.includes(inst.id))
    .reduce((sum, inst) => sum + getStudentCount(inst), 0);

  const selectedInstances = availableInstances.filter((inst) =>
    selectedInstanceIds.includes(inst.id)
  );

  return (
    <div className="ui-subcard space-y-3 p-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h4 className="section-ti-sec uppercase tracking-wider !text-xs text-tabicon">
            2. Assign Course Sections (M:N Assignment)
          </h4>
          <p className="section-mini-cap mt-0.5">
            Select the sections that will take this exam. A single unified test will be scheduled.
          </p>
        </div>

        {availableInstances.length > 0 && (
          <div className="flex items-center gap-2 self-end sm:self-center">
            {/* Expand All / Collapse Toggle */}
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="ui-btn-ghost"
            >
              {isExpanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>Collapse</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>Expand All ({availableInstances.length})</span>
                </>
              )}
            </button>

            {/* Select All Toggle */}
            <button
              type="button"
              onClick={onSelectAll}
              className="ui-btn-secondary-sm"
            >
              {allSelected ? (
                <>
                  <Square className="h-3.5 w-3.5" />
                  <span>Deselect All</span>
                </>
              ) : (
                <>
                  <CheckSquare className="h-3.5 w-3.5" />
                  <span>Select All</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {instancesLoading ? (
        <div className="no-content-text py-4 text-center">
          Loading course sections...
        </div>
      ) : availableInstances.length === 0 ? (
        <div className="ui-badge-warning !rounded-xl !px-3.5 !py-2.5 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>No active sections found for this course.</span>
        </div>
      ) : (
        <>
          {/* Collapsed Compact Overview */}
          {!isExpanded && (
            <div className="rounded-xl border border-[#eceffb] bg-[#f9faff] p-3 dark:border-slate-700 dark:bg-slate-800/60 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="ui-body-text !text-xs font-semibold">
                  {selectedInstanceIds.length} of {availableInstances.length} Section{availableInstances.length !== 1 ? "s" : ""} Assigned ({totalSelectedStudents} Students)
                </span>
                <button
                  type="button"
                  onClick={() => setIsExpanded(true)}
                  className="ui-btn-ghost"
                >
                  <span>Expand All</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>

              {selectedInstances.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedInstances.map((inst) => (
                    <span
                      key={inst.id}
                      className="ui-badge-purple"
                    >
                      <span>✓ {getSectionDisplayName(inst)}</span>
                      <span className="opacity-75 font-normal">({getStudentCount(inst)} Students)</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Expanded Compact Section List */}
          {isExpanded && (
            <div className="space-y-1.5 max-h-60 overflow-y-auto rounded-xl border border-[#eceffb] bg-[#f9faff] p-2 dark:border-slate-700 dark:bg-slate-900/40">
              {availableInstances.map((inst) => {
                const isSelected = selectedInstanceIds.includes(inst.id);
                const displayName = getSectionDisplayName(inst);
                const studentCount = getStudentCount(inst);
                const instructor = inst.instructor_name || inst.faculty_name || "Faculty Assigned";

                return (
                  <div
                    key={inst.id}
                    onClick={() => onToggle(inst.id)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 cursor-pointer transition-all ${
                      isSelected
                        ? "border border-[#4338CA] bg-[#EEF2FF] text-[#2E24F6] shadow-sm dark:border-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-200"
                        : "border border-slate-200/80 bg-white text-slate-800 hover:border-indigo-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          isSelected
                            ? "border-[#4338CA] bg-[#4338CA] text-white"
                            : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-700"
                        }`}
                      >
                        {isSelected && <span className="text-[9px] font-bold">✓</span>}
                      </div>

                      <div className="min-w-0">
                        <span className="section-ti-sec !text-xs truncate block">
                          {displayName}
                        </span>
                        <span className="ui-muted-text !text-[10px] truncate block">
                          {instructor}
                        </span>
                      </div>
                    </div>

                    <span className="ui-badge-code shrink-0 gap-1">
                      <Users className="h-3 w-3" />
                      <span>{studentCount} Students</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Selected Summary Bar */}
      {selectedInstanceIds.length > 0 && isExpanded && (
        <div className="ui-badge-code !flex !justify-between !rounded-xl !px-3 !py-2">
          <span>
            Selected Sections: <strong>{selectedInstanceIds.length} of {availableInstances.length}</strong>
          </span>
          <span>
            Total Enrolled Candidates: <strong>{totalSelectedStudents} Students</strong>
          </span>
        </div>
      )}

      {errorMessage && (
        <p className="text-[11px] font-semibold text-rose-500 flex items-center gap-1">
          <AlertCircle className="h-3 w-3" />
          {errorMessage}
        </p>
      )}
    </div>
  );
};

export default SectionAssignSection;
