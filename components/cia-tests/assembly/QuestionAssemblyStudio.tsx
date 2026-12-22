import React, { useState, useEffect } from "react";
import { useRouter } from "next/router";
import Models from "@/imports/models.import";
import useQuestionAssembly from "@/hook/useQuestionAssembly";
import BlueprintSlotsPane from "@/components/cia-tests/assembly/BlueprintSlotsPane";
import CandidatePoolPane from "@/components/cia-tests/assembly/CandidatePoolPane";
import AiGeneratorDrawer from "@/components/cia-tests/assembly/AiGeneratorDrawer";
import ManualQuestionModal from "@/components/cia-tests/assembly/ManualQuestionModal";
import ExamPaperPreviewModal from "@/components/cia-tests/assembly/ExamPaperPreviewModal";
import UploadPdfModal from "@/components/cia-tests/assembly/UploadPdfModal";
import { CandidateQuestion } from "@/types/cia-test.types";
import { Loader2, Sparkles, XCircle, AlertCircle, ArrowRight, ArrowLeft, Eye } from "lucide-react";

import { useCourseOutcomes } from "@/hook/useCourseOutcomes";
import ciaAssessmentService from "@/services/ciaAssessment.service";
import { getOrganizationId } from "@/utils/function.utils";
import instance from "@/utils/axios.utils";

export interface QuestionAssemblyStudioProps {
  courseId: string | number;
  templateId: string | number;
  ciaId?: string | number;
  courseCode?: string;
  courseTitle?: string;
  onBackToTemplates?: () => void;
  onProceedToSchedule?: () => void;
  onEditTemplateBlueprint?: () => void;
}

export const QuestionAssemblyStudio: React.FC<QuestionAssemblyStudioProps> = ({
  courseId,
  templateId,
  ciaId,
  courseCode: initialCode,
  courseTitle: initialTitle,
  onBackToTemplates,
  onProceedToSchedule,
  onEditTemplateBlueprint,
}) => {
  const router = useRouter();
  const validCourseId = Array.isArray(courseId) ? courseId[0] : courseId || "";
  const validTemplateId = Array.isArray(templateId) ? templateId[0] : templateId || "";

  const { coCodes } = useCourseOutcomes(validCourseId);

  const [testName, setTestName] = useState<string>("");
  const [organizationName, setOrganizationName] = useState<string>("");

  const [courseInfo, setCourseInfo] = useState<{
    code: string;
    title: string;
  }>({
    code: initialCode || "COURSE",
    title: initialTitle || "Academic Course",
  });

  // Modal Visibility States
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isUploadPdfModalOpen, setIsUploadPdfModalOpen] = useState(false);

  // Question being edited
  const [questionToEdit, setQuestionToEdit] = useState<CandidateQuestion | null>(null);

  // Main Assembly Hook
  const {
    template,
    candidates,
    filteredCandidates,
    loading,
    actionLoadingId,
    activeSlotId,
    setActiveSlotId,
    activeSubId,
    setActiveSubId,
    activeSlot,
    allSlots,
    assemblyStats,
    filters,
    setFilters,
    // AI Generation
    isGenerating,
    jobProgress,
    statusMessage,
    generationError,
    triggerAiGeneration,
    handleCancelGeneration,
    cancellingJob,
    // Slot Actions
    handleAssignSlot,
    handleUnassignSlot,
    handleUpdateSlotStructure,
    // Candidate Actions
    handleCreateManualQuestion,
    handleUpdateCandidateQuestion,
    handleDeleteCandidateQuestion,
    handleUploadDiagram,
    // Preview & PDF
    previewData,
    previewLoading,
    fetchExamPreview,
    uploadingPdf,
    handleUploadFinalPdf,
    syllabusTopics,
    topicsLoading,
    refreshCandidates,
  } = useQuestionAssembly(validCourseId, validTemplateId, ciaId);

  // Load Course & Organization Details
  useEffect(() => {
    if (!validCourseId) return;
    const fetchCourseDetails = async () => {
      try {
        const fetchFn = Models.course?.detail || Models.course?.details;
        const res: any = fetchFn ? await fetchFn(validCourseId).catch(() => null) : null;
        if (res) {
          setCourseInfo((prev) => ({
            ...prev,
            code: res.course_code || res.code || prev.code,
            title: res.course_title || res.title || res.name || prev.title,
          }));
          if (res.organization_name || res.organization?.name || res.institution_name) {
            setOrganizationName(res.organization_name || res.organization?.name || res.institution_name);
          }
        }
      } catch (e) {
        console.error("Failed to load course details:", e);
      }
    };
    fetchCourseDetails();

    try {
      const uStr = typeof window !== "undefined" ? localStorage.getItem("user") : null;
      if (uStr) {
        const u = JSON.parse(uStr);
        const name = u?.organization_name || u?.organization?.organization_name || u?.organization?.name || u?.institution_name;
        if (name) setOrganizationName((prev) => prev || name);
      }
    } catch {}

    const orgId = getOrganizationId();
    if (orgId) {
      instance()
        .get(`organizations/${orgId}`)
        .then((res) => {
          const name = res.data?.organization_name || res.data?.name;
          if (name) setOrganizationName((prev) => prev || name);
        })
        .catch(() => {});
    }
  }, [validCourseId]);

  // Load Assigned Test Name if not already set
  useEffect(() => {
    if (!validTemplateId || testName) return;
    const fetchAssigned = async () => {
      try {
        const tests: any = await ciaAssessmentService.getTemplateAssignedCiaTests(validTemplateId);
        if (Array.isArray(tests) && tests.length > 0 && tests[0]?.test_name) {
          setTestName(tests[0].test_name);
        }
      } catch (e) {
        console.warn("Could not fetch assigned test for template:", e);
      }
    };
    fetchAssigned();
  }, [validTemplateId, testName]);

  const handleOpenPreviewModal = async () => {
    setIsPreviewModalOpen(true);
    await fetchExamPreview();
  };

  const handleOpenEditModal = (question: CandidateQuestion) => {
    setQuestionToEdit(question);
    setIsManualModalOpen(true);
  };

  const handleSaveManualQuestion = async (payload: any) => {
    if (questionToEdit) {
      return await handleUpdateCandidateQuestion(questionToEdit.id, payload);
    } else {
      return await handleCreateManualQuestion(payload);
    }
  };

  const isCoFinalized = React.useMemo(() => {
    if (!template?.sections || template.sections.length === 0) return true;
    return template.sections.every(
      (sec) =>
        sec.questions &&
        sec.questions.length > 0 &&
        sec.questions.every((q) => Boolean(q.target_co && q.target_co.trim()))
    );
  }, [template]);

  if (loading) {
    return (
      <div className="ui-card flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-color2" />
        <p className="section-mini-cap">
          Loading Question Assembly Studio &amp; Blueprint...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Single-Row Compact Action Bar: Left = Icon Back + Swap/Edit + Template, Right = Live Preview + Schedule */}
      <div className="ui-card-compact !py-1.5 !px-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {onBackToTemplates && (
            <button
              type="button"
              onClick={onBackToTemplates}
              title="Back"
              aria-label="Back"
              className="ui-btn-secondary-sm !h-7 !w-7 !p-0 inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}
          {onBackToTemplates && (
            <button
              type="button"
              onClick={onBackToTemplates}
              className="ui-btn-secondary-sm !h-7 !px-2.5 !text-[11px] cursor-pointer"
            >
              <span>Swap Template</span>
            </button>
          )}
          {onEditTemplateBlueprint && (
            <button
              type="button"
              onClick={onEditTemplateBlueprint}
              className="ui-btn-secondary-sm !h-7 !px-2.5 !text-[11px] cursor-pointer"
            >
              <span>Edit Template</span>
            </button>
          )}
          <span className="ui-badge-code !text-[10px] !py-0.5 !px-2 truncate max-w-[240px]">
            {template?.template_name || `Template #${validTemplateId}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenPreviewModal}
            className="ui-btn-secondary-sm !h-7 !px-2.5 !text-[11px] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Live Exam Paper Preview</span>
          </button>

          {onProceedToSchedule && (() => {
            const hasSections = Boolean(template?.sections && template.sections.length > 0);
            const allSectionsHaveSlots =
              hasSections &&
              template!.sections!.every((sec) => (sec.questions?.length || 0) > 0);
            const allAssigned =
              allSectionsHaveSlots &&
              assemblyStats.totalSlots > 0 &&
              assemblyStats.assignedSlots >= assemblyStats.totalSlots;
            return (
              <button
                type="button"
                disabled={!allAssigned}
                onClick={() => {
                  if (allAssigned) onProceedToSchedule();
                }}
                title={
                  allAssigned
                    ? "Proceed to schedule this CIA test"
                    : `Assign questions to all ${assemblyStats.totalSlots} template slots first (${assemblyStats.assignedSlots}/${assemblyStats.totalSlots} assigned)`
                }
                className={`ui-btn-primary !h-7 !px-3 !text-[11px] ${
                  !allAssigned
                    ? "!opacity-45 !cursor-not-allowed !shadow-none"
                    : "cursor-pointer"
                }`}
              >
                <span>
                  {allAssigned
                    ? "Schedule CIA Test with this Paper"
                    : `Assign All Questions (${assemblyStats.assignedSlots}/${assemblyStats.totalSlots})`}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            );
          })()}
        </div>
      </div>

      {/* CO Finalization Guard Banner */}
      {!isCoFinalized && (
        <div className="ui-card-compact flex flex-col justify-between gap-3 border-amber-200 bg-amber-50/80 dark:border-amber-800 dark:bg-amber-950/30 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3 sm:items-center">
            <div className="ui-icon-badge shrink-0 text-amber-600 dark:text-amber-400">
              <AlertCircle />
            </div>
            <div>
              <div className="section-ti-sec text-amber-900 dark:text-amber-100">
                Course Outcome (CO) Finalization Required
              </div>
              <p className="section-mini-cap mt-0.5 text-amber-800 dark:text-amber-300">
                You must finalize the Course Outcome (CO) of each question in the question paper template before assembling questions.
              </p>
            </div>
          </div>
          {onEditTemplateBlueprint ? (
            <button
              type="button"
              onClick={onEditTemplateBlueprint}
              className="ui-btn-primary-sm shrink-0 self-end sm:self-center"
            >
              <span>Edit Template Blueprint</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onBackToTemplates?.()}
              className="ui-btn-primary-sm shrink-0 self-end sm:self-center"
            >
              <span>Go to Template Blueprint</span>
            </button>
          )}
        </div>
      )}

      {/* Live AI Question Generation Banner */}
      {isGenerating && (
        <div className="ui-card-compact space-y-3 border-indigo-200 bg-[#EEF2FF]/70 dark:border-indigo-800 dark:bg-indigo-950/30">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="ui-icon-badge shrink-0">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="section-ti-sec uppercase tracking-wider !text-xs">
                    AI Question Synthesis in Progress
                  </span>
                  <span className="ui-badge-code">
                    {jobProgress}%
                  </span>
                </div>
                <p className="ui-body-text !text-xs">
                  {statusMessage || "AI is synthesizing candidate questions strictly focused on selected topics..."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => setIsAiDrawerOpen(true)}
                className="ui-btn-secondary-sm"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>View Details</span>
              </button>
              <button
                type="button"
                onClick={() => handleCancelGeneration()}
                disabled={cancellingJob}
                className="ui-btn-secondary-sm !border-rose-200 !text-rose-600 hover:!bg-rose-50 dark:!border-rose-800 dark:!text-rose-400"
              >
                {cancellingJob ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 !text-rose-600 dark:!text-rose-400" />
                )}
                <span className="!text-rose-600 dark:!text-rose-400">
                  {cancellingJob ? "Cancelling..." : "Cancel Generation"}
                </span>
              </button>
            </div>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-900">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${Math.max(5, jobProgress)}%`,
                background: "linear-gradient(90deg, #1D0EFF 0%, #6E33F9 100%)",
              }}
            />
          </div>
        </div>
      )}

      {/* Main Dual-Pane Assembly Workspace */}
      <div className="grid grid-cols-1 items-start gap-2.5 lg:grid-cols-12">
        {/* LEFT PANE: Blueprint Slots */}
        <div className="lg:col-span-6">
          <BlueprintSlotsPane
            courseId={validCourseId}
            templateId={validTemplateId}
            template={template}
            candidates={candidates}
            coCodes={coCodes}
            activeSlotId={activeSlotId}
            activeSubId={activeSubId}
            actionLoadingId={actionLoadingId}
            onSelectSlot={(slotId, subId) => {
              setActiveSlotId(slotId);
              setActiveSubId(subId || null);
            }}
            onUnassignSlot={handleUnassignSlot}
            onAssignSlot={handleAssignSlot}
            onEditQuestion={handleOpenEditModal}
            onUpdateSlotStructure={handleUpdateSlotStructure}
          />
        </div>

        {/* RIGHT PANE: Question Studio & Candidate Pool */}
        <div className="lg:col-span-6">
          <CandidatePoolPane
            courseId={validCourseId}
            templateId={validTemplateId}
            courseCode={courseInfo.code}
            candidates={candidates}
            filteredCandidates={filteredCandidates}
            coCodes={coCodes}
            allSlots={allSlots}
            activeSlot={activeSlot}
            filters={filters}
            actionLoadingId={actionLoadingId}
            onFilterChange={setFilters}
            onClearActiveSlot={() => {
              setActiveSlotId(null);
              setActiveSubId(null);
            }}
            onOpenAiGenerator={() => setIsAiDrawerOpen(true)}
            onOpenManualAuthor={() => {
              setQuestionToEdit(null);
              setIsManualModalOpen(true);
            }}
            onAssignToSlot={handleAssignSlot}
            onEditQuestion={handleOpenEditModal}
            onDeleteQuestion={handleDeleteCandidateQuestion}
            onRefreshCandidates={refreshCandidates}
          />
        </div>
      </div>

      {/* AI Question Generation Drawer */}
      <AiGeneratorDrawer
        isOpen={isAiDrawerOpen}
        isGenerating={isGenerating}
        jobProgress={jobProgress}
        statusMessage={statusMessage}
        generationError={generationError}
        defaultMarks={activeSlot?.max_marks || null}
        syllabusTopics={syllabusTopics}
        topicsLoading={topicsLoading}
        onClose={() => setIsAiDrawerOpen(false)}
        onGenerate={triggerAiGeneration}
        onCancelGeneration={handleCancelGeneration}
        cancellingJob={cancellingJob}
      />

      {/* Manual Author / Edit Modal */}
      <ManualQuestionModal
        isOpen={isManualModalOpen}
        questionToEdit={questionToEdit}
        defaultMarks={activeSlot?.max_marks || null}
        availableCos={coCodes}
        syllabusTopics={syllabusTopics}
        onClose={() => {
          setIsManualModalOpen(false);
          setQuestionToEdit(null);
        }}
        onSave={handleSaveManualQuestion}
      />

      {/* Live University Exam Paper Preview Modal */}
      <ExamPaperPreviewModal
        isOpen={isPreviewModalOpen}
        previewData={previewData}
        template={template}
        candidates={candidates}
        courseCode={courseInfo.code}
        courseTitle={courseInfo.title}
        organizationName={organizationName}
        testName={testName}
        loading={previewLoading}
        onClose={() => setIsPreviewModalOpen(false)}
      />

      {/* Upload Finalized Question Paper PDF Modal */}
      <UploadPdfModal
        isOpen={isUploadPdfModalOpen}
        uploading={uploadingPdf}
        onClose={() => setIsUploadPdfModalOpen(false)}
        onUpload={handleUploadFinalPdf}
      />
    </div>
  );
};

export default QuestionAssemblyStudio;

