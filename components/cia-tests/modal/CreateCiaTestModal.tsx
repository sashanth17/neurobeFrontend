import React from "react";
import { X, Sparkles, Plus, Loader2 } from "lucide-react";
import useCiaTestForm from "@/hook/useCiaTestForm";
import BasicDetailsSection from "./BasicDetailsSection";
import SectionAssignSection from "./SectionAssignSection";
import ScheduleSection from "./ScheduleSection";
import PaperLinkSection from "./PaperLinkSection";

interface CreateCiaTestModalProps {
  isOpen: boolean;
  courseId: number | string;
  courseCode: string;
  courseTitle: string;
  editTestId?: number | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const CreateCiaTestModal: React.FC<CreateCiaTestModalProps> = ({
  isOpen,
  courseId,
  courseCode,
  courseTitle,
  editTestId,
  onClose,
  onSuccess,
}) => {
  const {
    formData,
    formErrors,
    submitting,
    instancesLoading,
    availableInstances,
    templates,
    questionPapers,
    updateField,
    toggleInstanceSelection,
    selectAllInstances,
    handleSubmit,
  } = useCiaTestForm({
    courseId,
    courseCode,
    editTestId,
    onSuccess,
    onClose,
  });

  if (!isOpen) return null;

  return (
    <div className="ui-modal-backdrop overflow-y-auto" onClick={onClose}>
      {/* Modal Dialog */}
      <div
        className="ui-card relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden !p-0 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="ui-card-header px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="ui-icon-badge">
              <Sparkles />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="ui-badge-code uppercase tracking-wider">
                  {courseCode || "CS301"}
                </span>
                <h3 className="section-ti">
                  {editTestId ? "Edit CIA Assessment" : "Create CIA Assessment"}
                </h3>
              </div>
              <p className="section-mini-cap mt-0.5">
                {courseTitle} • Multi-Section Course Level Test
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ui-btn-icon"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body / Scrollable Form */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto bg-white p-5 dark:bg-slate-900 sm:p-6">
          {/* Section 1: Basic Details */}
          <BasicDetailsSection
            courseCode={courseCode}
            formData={formData}
            formErrors={formErrors}
            onChange={updateField}
          />

          {/* Section 2: Multi-Section Assignment */}
          <SectionAssignSection
            availableInstances={availableInstances}
            selectedInstanceIds={formData.course_instance_ids}
            instancesLoading={instancesLoading}
            errorMessage={formErrors.course_instance_ids}
            onToggle={toggleInstanceSelection}
            onSelectAll={selectAllInstances}
          />

          {/* Section 3: Schedule & Duration */}
          <ScheduleSection
            formData={formData}
            formErrors={formErrors}
            onChange={updateField}
          />

          {/* Section 4: Blueprint & Question Paper */}
          <PaperLinkSection
            formData={formData}
            templates={templates}
            questionPapers={questionPapers}
            onChange={updateField}
          />
        </form>

        {/* Modal Footer */}
        <div className="ui-modal-footer !mt-0 flex-wrap justify-between border-t border-slate-100 bg-[#f9faff] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <p className="ui-muted-text">
            * All selected sections will be linked to this exam.
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="ui-btn-secondary"
            >
              <span>Cancel</span>
            </button>

            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={submitting}
              className="ui-btn-primary"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{editTestId ? "Updating Test..." : "Creating Test..."}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{editTestId ? "Update Assessment" : "Create Assessment"}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateCiaTestModal;
