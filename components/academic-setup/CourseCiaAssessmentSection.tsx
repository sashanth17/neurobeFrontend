import React, { useState, useEffect, useCallback } from "react";
import {
  FileCheck,
  Plus,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Calendar,
  Clock,
  Search,
  Edit3,
  Trash2,
  Archive,
  RotateCcw,
  Loader2,
  Users,
  RefreshCw,
  Layers,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { useCiaTemplates } from "@/hook/useCiaTemplates";
import useCiaTests from "@/hook/useCiaTests";
import { useCourseOutcomes } from "@/hook/useCourseOutcomes";
import {
  CIATestItem,
  CourseInstanceOption,
  QuestionPaperTemplate,
  CreateTemplatePayload,
} from "@/types/cia-test.types";
import CreateTemplateModal from "@/components/cia-tests/templates/CreateTemplateModal";
import QuestionAssemblyStudio from "@/components/cia-tests/assembly/QuestionAssemblyStudio";
import Models from "@/imports/models.import";
import { Success, Failure } from "@/utils/function.utils";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface CourseCiaAssessmentSectionProps {
  courseId: number | string;
  courseCode: string;
  courseTitle: string;
  initialSubTab?: string;
}

export type CiaFlowStep = "list" | "template_selection" | "assembly" | "schedule" | "proceedings";

const STATE_BADGE_MAP: Record<string, string> = {
  "Pending Template": "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  "Pending Assembly": "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  "Pending Schedule": "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800",
  "Pending Extraction": "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800",
  "Pending Approval": "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800",
  "Assembly Completed": "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
};

const isTemplateFullyAssembled = (tmpl: QuestionPaperTemplate | null): boolean => {
  if (!tmpl || !tmpl.sections || tmpl.sections.length === 0) return false;
  const allSlots = tmpl.sections.flatMap((s) => s.questions || []);
  if (allSlots.length === 0) return false;

  return allSlots.every((q: any) => {
    const struct =
      typeof q.sub_question_structure === "string"
        ? (() => {
            try {
              return JSON.parse(q.sub_question_structure);
            } catch {
              return null;
            }
          })()
        : q.sub_question_structure;

    const qType = (q.question_type || "direct").toLowerCase();
    if (qType === "either_or" || (struct && ("option_a" in struct || "option_b" in struct))) {
      const optA = struct?.option_a?.sub_questions || [];
      const optB = struct?.option_b?.sub_questions || [];
      if (optA.length === 0 || optB.length === 0) return false;
      return [...optA, ...optB].every(
        (sq: any) => Boolean(sq?.assigned_question_id || sq?.assigned_question?.id || sq?.question_id)
      );
    }
    if (Array.isArray(struct?.sub_questions) && struct.sub_questions.length > 0) {
      return struct.sub_questions.every(
        (sq: any) => Boolean(sq?.assigned_question_id || sq?.assigned_question?.id || sq?.question_id)
      );
    }
    return Boolean(q.actual_question_id);
  });
};

export const CourseCiaAssessmentSection: React.FC<CourseCiaAssessmentSectionProps> = ({
  courseId,
  courseCode,
  courseTitle,
}) => {
  const validCourseId = Number(courseId) || 1;

  // Main view: "list" | "template_selection" | "assembly" | "schedule"
  const [flowStep, setFlowStep] = useState<CiaFlowStep>("list");
  const [activeAssessment, setActiveAssessment] = useState<CIATestItem | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [assigningTemplate, setAssigningTemplate] = useState(false);

  // Create Assessment Basic Details Modal state
  const [isCreateBasicModalOpen, setIsCreateBasicModalOpen] = useState(false);
  const [basicDraftForm, setBasicDraftForm] = useState({
    test_name: "",
    test_code: "",
    test_type: "CIA",
    test_date: "",
    start_time: "",
    end_time: "",
  });

  // Template modal state
  const [isCreateTemplateModalOpen, setIsCreateTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<QuestionPaperTemplate | null>(null);

  // Cascade delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<CIATestItem | null>(null);
  const [deletingTest, setDeletingTest] = useState(false);

  // Course instances (sections) for scheduling step
  const [availableInstances, setAvailableInstances] = useState<CourseInstanceOption[]>([]);
  const [instancesLoading, setInstancesLoading] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Scheduling form state
  const [schedForm, setSchedForm] = useState({
    test_name: "",
    test_code: "",
    test_type: "CIA",
    branch: "",
    academic_year: "",
    year: 1,
    semester: 1,
    test_date: "",
    start_time: "",
    end_time: "",
    duration_minutes: 90,
    course_instance_ids: [] as number[],
  });

  // Hooks
  const {
    templates,
    loading: templatesLoading,
    actionLoadingId: templateActionId,
    refresh: refreshTemplates,
    handleDeleteTemplate,
    handleCreateTemplate,
  } = useCiaTemplates(validCourseId);

  const {
    activeTab: testListTab,
    setActiveTab: setTestListTab,
    activeTests,
    archivedTests,
    filteredTests,
    loading: testsLoading,
    actionLoadingId: testActionId,
    search: testSearch,
    setSearch: setTestSearch,
    refresh: refreshCiaTests,
    handleArchive,
    handleUnarchive,
  } = useCiaTests(validCourseId);

  const { coCodes } = useCourseOutcomes(validCourseId);

  const activeTemplate = templates.find((t) => t.id === selectedTemplateId) || null;
  const canSchedule = Boolean(selectedTemplateId && isTemplateFullyAssembled(activeTemplate));

  const loadCourseInstances = useCallback(async () => {
    try {
      setInstancesLoading(true);
      const res: any = await Models.cia_test.getCourseInstances(validCourseId);
      const list = Array.isArray(res) ? res : res?.items || res?.data || [];
      setAvailableInstances(list);
    } catch {
      setAvailableInstances([]);
    } finally {
      setInstancesLoading(false);
    }
  }, [validCourseId]);

  useEffect(() => {
    loadCourseInstances();
  }, [loadCourseInstances]);

  const populateScheduleForm = (test: CIATestItem, instancesList: CourseInstanceOption[] = availableInstances) => {
    const instIds = (test.assigned_instances || [])
      .map((i) => i.course_instance_id || i.id)
      .filter((id): id is number => Boolean(id));

    // Default to all available sections selected if none are assigned yet
    const defaultIds =
      instIds.length > 0 ? instIds : instancesList.map((inst) => inst.id);

    setSchedForm({
      test_name: test.test_name || "",
      test_code: test.test_code || "",
      test_type: test.test_type || "CIA",
      branch: test.branch || "",
      academic_year: test.academic_year || "",
      year: test.year || 1,
      semester: test.semester || 1,
      test_date: test.test_date || "",
      start_time: test.start_time || "",
      end_time: test.end_time || "",
      duration_minutes: test.duration_minutes || 90,
      course_instance_ids: defaultIds,
    });
  };

  // Ensure all sections are selected by default once availableInstances finishes loading for an unassigned assessment
  useEffect(() => {
    if (
      activeAssessment &&
      (activeAssessment.assigned_instances?.length || 0) === 0 &&
      availableInstances.length > 0 &&
      schedForm.course_instance_ids.length === 0
    ) {
      setSchedForm((prev) => ({
        ...prev,
        course_instance_ids: availableInstances.map((inst) => inst.id),
      }));
    }
  }, [availableInstances, activeAssessment, schedForm.course_instance_ids.length]);

  // ── Open Basic Details Modal before creating a Draft CIA entry ──────────
  const handleOpenCreateModal = () => {
    const nextNum = activeTests.length + archivedTests.length + 1;
    setBasicDraftForm({
      test_name: `CIA - ${nextNum}`,
      test_code: `${courseCode || "CIA"}-CIA${nextNum}`,
      test_type: "CIA",
      test_date: "",
      start_time: "",
      end_time: "",
    });
    setIsCreateBasicModalOpen(true);
  };

  // ── Create New Assessment: persists Draft CIA entry with basic details ──
  const handleCreateNewAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!basicDraftForm.test_name.trim()) {
      Failure("Assessment name is required");
      return;
    }
    try {
      setCreatingDraft(true);
      const draft: any = await Models.cia_test.createDraft(validCourseId, {
        test_name: basicDraftForm.test_name.trim(),
        test_code: basicDraftForm.test_code.trim() || `${courseCode}-CIA`,
        test_type: basicDraftForm.test_type || "CIA",
        test_date: basicDraftForm.test_date || undefined,
        start_time: basicDraftForm.start_time || undefined,
        end_time: basicDraftForm.end_time || undefined,
      });
      await refreshCiaTests();
      setIsCreateBasicModalOpen(false);
      setActiveAssessment(draft);
      setSelectedTemplateId(draft.question_paper_template_id || null);
      populateScheduleForm(draft, availableInstances);
      setFlowStep("template_selection");
      Success("New CIA assessment draft created");
    } catch (err: any) {
      Failure(err?.detail || err?.message || "Failed to create assessment draft");
    } finally {
      setCreatingDraft(false);
    }
  };

  // ── Open existing assessment card at the last step where user left off ────
  const handleOpenAssessment = (test: CIATestItem) => {
    setActiveAssessment(test);
    setSelectedTemplateId(test.question_paper_template_id || null);
    populateScheduleForm(test);

    const step = test.last_step;
    if (step === "template_selection" || !test.question_paper_template_id) {
      setFlowStep("template_selection");
    } else if (step === "assembly") {
      setFlowStep("assembly");
    } else if (test.current_state === "Pending Schedule" || (test.status || "").toLowerCase() === "draft") {
      setFlowStep("schedule");
    } else {
      // Already scheduled/active -> show current CIA assessment proceedings
      setFlowStep("proceedings");
    }
  };

  // ── Choose / Swap Template: clones into an isolated per-CIA instance ──────
  const handleSelectTemplateForAssessment = async (templateId: number) => {
    if (!activeAssessment) return;
    try {
      setAssigningTemplate(true);
      const updated: any = await Models.cia_test.assignQuestionPaper(activeAssessment.id, {
        question_paper_template_id: templateId,
        clone_for_instance: true,
      });
      setActiveAssessment(updated);
      setSelectedTemplateId(updated.question_paper_template_id || templateId);
      await Promise.all([refreshCiaTests(), refreshTemplates()]);
      setFlowStep("assembly");
      Success("Template instance linked to this CIA assessment");
    } catch (err: any) {
      Failure(err?.detail || err?.message || "Failed to assign template instance");
    } finally {
      setAssigningTemplate(false);
    }
  };

  // ── Create / Edit Template Modal Submit (forks if assigned to other exams) ─
  const handleTemplateModalSubmit = async (
    payload: CreateTemplatePayload,
    editId?: number
  ): Promise<boolean> => {
    if (editId) {
      try {
        const res: any = await Models.cia_test.updateTemplate(editId, payload, true);
        await refreshTemplates();
        // If we are editing the current assessment's template and backend forked a new ID, relink it
        if (activeAssessment && res?.id && res.id !== editId && selectedTemplateId === editId) {
          const updated: any = await Models.cia_test.assignQuestionPaper(activeAssessment.id, {
            question_paper_template_id: res.id,
            clone_for_instance: false,
          });
          setActiveAssessment(updated);
          setSelectedTemplateId(res.id);
        }
        Success(
          res?.id !== editId
            ? "Created a new template copy with your edits (existing exams undisturbed)"
            : "Template updated successfully"
        );
        return true;
      } catch (err: any) {
        Failure(err?.detail || err?.message || "Failed to update template");
        return false;
      }
    } else {
      const res: any = await handleCreateTemplate(payload);
      if (res && typeof res === "object" && res.id) {
        setIsCreateTemplateModalOpen(false);
        if (activeAssessment) {
          await handleSelectTemplateForAssessment(res.id);
        }
        return true;
      }
      return Boolean(res);
    }
  };

  // ── Save Scheduling & Publish CIA Test ────────────────────────────────────
  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssessment) return;
    if (!canSchedule) {
      Failure("Please assign questions to all template slots in Assembly Studio before scheduling.");
      setFlowStep("assembly");
      return;
    }
    if (!schedForm.test_name.trim() || !schedForm.test_code.trim()) {
      Failure("Test Name and Test Code are required");
      return;
    }

    try {
      setSavingSchedule(true);
      await Models.cia_test.update(activeAssessment.id, {
        test_name: schedForm.test_name.trim(),
        test_code: schedForm.test_code.trim(),
        test_type: schedForm.test_type,
        branch: schedForm.branch.trim() || undefined,
        academic_year: schedForm.academic_year.trim() || undefined,
        year: Number(schedForm.year) || undefined,
        semester: Number(schedForm.semester) || undefined,
        test_date: schedForm.test_date || undefined,
        start_time: schedForm.start_time || undefined,
        end_time: schedForm.end_time || undefined,
        duration_minutes: Number(schedForm.duration_minutes) || 90,
        status: schedForm.test_date ? "Scheduled" : "Approved",
      });

      if (schedForm.course_instance_ids.length > 0) {
        await Models.cia_test.assignInstances(
          activeAssessment.id,
          schedForm.course_instance_ids
        );
      }

      await refreshCiaTests();
      Success("CIA assessment schedule saved");
      setFlowStep("list");
      setActiveAssessment(null);
      setSelectedTemplateId(null);
    } catch (err: any) {
      Failure(err?.detail || err?.message || "Failed to save assessment schedule");
    } finally {
      setSavingSchedule(false);
    }
  };

  // ── Cascade Delete Assessment ─────────────────────────────────────────────
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingTest(true);
      await Models.cia_test.delete(deleteTarget.id);
      Success("CIA assessment and all associated extraction data deleted");
      setDeleteTarget(null);
      await refreshCiaTests();
    } catch (err: any) {
      Failure(err?.detail || err?.message || "Failed to delete assessment");
    } finally {
      setDeletingTest(false);
    }
  };

  const toggleSectionInstance = (id: number) => {
    setSchedForm((prev) => ({
      ...prev,
      course_instance_ids: prev.course_instance_ids.includes(id)
        ? prev.course_instance_ids.filter((x) => x !== id)
        : [...prev.course_instance_ids, id],
    }));
  };

  return (
    <div className="ui-card-bg space-y-4">
      {/* ── Top Bar: ONLY TWO BUTTONS (CIA Assessments & Create New Assessment) ── */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFlowStep("list");
              setActiveAssessment(null);
              setSelectedTemplateId(null);
            }}
            className={`ui-tab-pill-2 cursor-pointer ${
              flowStep === "list" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
            }`}
          >
            <FileCheck className="h-4 w-4" />
            <span>CIA Assessments</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                flowStep === "list"
                  ? "bg-white/20 !text-white"
                  : "bg-indigo-100 !text-indigo-700 dark:bg-indigo-950/60 dark:!text-indigo-300"
              }`}
            >
              {activeTests.length}
            </span>
          </button>

          <button
            type="button"
            disabled={creatingDraft}
            onClick={handleOpenCreateModal}
            className={`ui-btn-primary !h-9 cursor-pointer ${
              flowStep !== "list" ? "ring-2 ring-indigo-300 dark:ring-indigo-700" : ""
            }`}
          >
            {creatingDraft ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>Create New Assessment</span>
          </button>
        </div>

        {flowStep !== "list" && activeAssessment && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="ui-badge-code">{activeAssessment.test_code}</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[220px]">
              {activeAssessment.test_name}
            </span>
          </div>
        )}
      </div>

      {/* ── VIEW 1: CIA ASSESSMENTS LIST (2 Small Rectangular Cards Per Row) ── */}
      {flowStep === "list" && (
        <div className="space-y-3">
          {/* Compact Filter & Search Bar */}
          <div className="ui-card-compact !py-2 !px-3 flex flex-wrap items-center justify-between gap-2">
            <div className="ui-tab-bar-in !p-0.5">
              <button
                type="button"
                onClick={() => setTestListTab("active")}
                className={`ui-tab-pill !px-3 !py-1 !text-xs cursor-pointer ${
                  testListTab === "active" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <span>Active ({activeTests.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTestListTab("archived")}
                className={`ui-tab-pill !px-3 !py-1 !text-xs cursor-pointer ${
                  testListTab === "archived" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <span>Archived ({archivedTests.length})</span>
              </button>
            </div>

            <div className="ui-search-wrap w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={testSearch}
                onChange={(e) => setTestSearch(e.target.value)}
                placeholder="Search assessments..."
                className="ui-search-input !h-8 !text-xs"
              />
            </div>
          </div>

          {testsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="ui-subcard h-36 animate-pulse !p-3.5" />
              ))}
            </div>
          ) : filteredTests.length === 0 ? (
            <div className="ui-empty-state !py-10">
              <FileCheck className="h-9 w-9 text-slate-300 mb-2" />
              <p className="section-ti">
                {testListTab === "archived" ? "No Archived CIA Assessments" : "No CIA Assessments Found"}
              </p>
              <p className="section-mini-cap mt-1">
                Click &quot;Create New Assessment&quot; above to start a new CIA assessment.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredTests.map((test) => {
                const rawStateLabel = test.current_state || test.status || "Pending";
                const stateLabel =
                  rawStateLabel === "Approved" ? "Assembly Completed" : rawStateLabel;
                const stateClass =
                  STATE_BADGE_MAP[stateLabel] || STATE_BADGE_MAP["Pending Schedule"];
                const approvedCount = test.approved_marksheets_count ?? 0;
                const pendingCount = test.pending_marksheets_count ?? 0;
                const sections = test.assigned_instances || [];
                const isBusy = testActionId === test.id;

                return (
                  <div
                    key={test.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenAssessment(test)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenAssessment(test);
                      }
                    }}
                    className="ui-subcard !p-3 rounded-xl cursor-pointer transition-all hover:border-indigo-400 hover:shadow-sm flex flex-col justify-between gap-2 text-left"
                  >
                    {/* Top Row: Code + State + Action Icons */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="ui-badge-code !text-[10px] !py-0 !px-1.5">
                            {test.test_code}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${stateClass}`}
                          >
                            {stateLabel}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">
                            {test.max_marks || 0} Marks
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate mt-1">
                          {test.test_name}
                        </h4>
                      </div>

                      {/* Edit / Archive / Delete buttons */}
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          title="Edit / Schedule"
                          onClick={() => {
                            setActiveAssessment(test);
                            setSelectedTemplateId(test.question_paper_template_id || null);
                            populateScheduleForm(test);
                            setFlowStep("schedule");
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {testListTab === "active" ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            title="Move to Archive"
                            onClick={() => handleArchive(test.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            title="Restore from Archive"
                            onClick={() => handleUnarchive(test.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          title="Delete Assessment (Cascade)"
                          onClick={() => setDeleteTarget(test)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Middle Row: Batch, Date, Time, Sections */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                      {(test.academic_year || test.branch || test.semester) && (
                        <span className="truncate">
                          {[test.branch, test.academic_year, test.semester ? `Sem ${test.semester}` : null]
                            .filter(Boolean)
                            .join(" • ")}
                        </span>
                      )}
                      {test.test_date && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          {test.test_date}
                        </span>
                      )}
                      {(test.start_time || test.end_time) && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-slate-400" />
                          {[test.start_time, test.end_time].filter(Boolean).join(" - ")}
                        </span>
                      )}
                    </div>

                    {/* Bottom Row: Assigned Sections + Marksheet Approval Counts */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                      <div className="flex items-center gap-1 flex-wrap min-w-0">
                        <Users className="h-3 w-3 text-slate-400 shrink-0" />
                        {sections.length === 0 ? (
                          <span className="text-slate-400 italic">No sections assigned</span>
                        ) : (
                          sections.slice(0, 3).map((s) => (
                            <span
                              key={s.id || s.course_instance_id}
                              className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-300"
                            >
                              {s.course_instance_name || `Sec #${s.course_instance_id}`}
                            </span>
                          ))
                        )}
                        {sections.length > 3 && (
                          <span className="text-[10px] font-semibold text-slate-500">
                            +{sections.length - 3}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          Approved: {approvedCount}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          Pending: {pendingCount}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── FLOW STEPPER (Visible during Steps 1, 2, 3) ────────────────────── */}
      {flowStep !== "list" && flowStep !== "proceedings" && (
        <div className="ui-card-compact !py-2 !px-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setFlowStep("template_selection")}
              className={`ui-tab-pill-2 !py-1 !px-2.5 !text-xs cursor-pointer ${
                flowStep === "template_selection" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
              }`}
            >
              <span>1. Template</span>
              {selectedTemplateId && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
            </button>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <button
              type="button"
              disabled={!selectedTemplateId}
              onClick={() => selectedTemplateId && setFlowStep("assembly")}
              className={`ui-tab-pill-2 !py-1 !px-2.5 !text-xs cursor-pointer ${
                flowStep === "assembly" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
              } ${!selectedTemplateId ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <span>2. Assembly Studio</span>
            </button>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <button
              type="button"
              disabled={!canSchedule}
              title={
                canSchedule
                  ? "Schedule & Assign Sections"
                  : "Assign questions to all template slots in Assembly Studio first"
              }
              onClick={() => canSchedule && setFlowStep("schedule")}
              className={`ui-tab-pill-2 !py-1 !px-2.5 !text-xs ${
                flowStep === "schedule" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
              } ${!canSchedule ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <span>3. Schedule &amp; Sections</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setFlowStep("list");
              setActiveAssessment(null);
              setSelectedTemplateId(null);
            }}
            className="ui-btn-secondary-sm cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Assessments</span>
          </button>
        </div>
      )}

      {/* ── PROCEEDINGS VIEW (For already-scheduled / active CIA assessments) ─ */}
      {flowStep === "proceedings" && activeAssessment && (
        <div className="ui-card space-y-4">
          <div className="ui-card-header">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="section-ti">{activeAssessment.test_name}</h3>
                <span className="ui-badge-code">{activeAssessment.test_code}</span>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    STATE_BADGE_MAP[activeAssessment.current_state || ""] ||
                    STATE_BADGE_MAP["Pending Schedule"]
                  }`}
                >
                  {(activeAssessment.current_state || activeAssessment.status) === "Approved"
                    ? "Assembly Completed"
                    : activeAssessment.current_state || activeAssessment.status}
                </span>
              </div>
              <p className="section-mini-cap mt-1">
                Current state of CIA assessment proceedings &amp; isolated template instance
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setFlowStep("list");
                setActiveAssessment(null);
                setSelectedTemplateId(null);
              }}
              className="ui-btn-secondary-sm cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Assessments</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="ui-subcard !p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Marksheets Approved</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">
                {activeAssessment.approved_marksheets_count ?? 0}
              </p>
            </div>
            <div className="ui-subcard !p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Pending Approval</p>
              <p className="text-xl font-bold text-amber-600 mt-1">
                {activeAssessment.pending_marksheets_count ?? 0}
              </p>
            </div>
            <div className="ui-subcard !p-3">
              <p className="text-[11px] font-semibold text-slate-500 uppercase">Extraction Jobs</p>
              <p className="text-xl font-bold text-indigo-600 mt-1">
                {activeAssessment.extraction_jobs_count ?? 0}
              </p>
            </div>
          </div>

          <div className="ui-subcard !p-3.5 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Schedule &amp; Assigned Sections
              </span>
              <button
                type="button"
                onClick={() => setFlowStep("schedule")}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Schedule &amp; Sections</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600 dark:text-slate-400">
              <span>Date: <strong>{activeAssessment.test_date || "Not set"}</strong></span>
              <span>
                Time:{" "}
                <strong>
                  {[activeAssessment.start_time, activeAssessment.end_time].filter(Boolean).join(" - ") || "Not set"}
                </strong>
              </span>
              <span>Max Marks: <strong>{activeAssessment.max_marks}</strong></span>
              {activeAssessment.academic_year && (
                <span>Batch/Year: <strong>{activeAssessment.academic_year}</strong></span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-slate-500 font-semibold">Sections:</span>
              {(activeAssessment.assigned_instances || []).length === 0 ? (
                <span className="text-slate-400 italic">None assigned</span>
              ) : (
                (activeAssessment.assigned_instances || []).map((s) => (
                  <span
                    key={s.id || s.course_instance_id}
                    className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {s.course_instance_name || `Section #${s.course_instance_id}`}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="ui-subcard !p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Isolated Template Instance
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {activeAssessment.template_name || `Template #${activeAssessment.question_paper_template_id}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFlowStep("template_selection")}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Swap Template</span>
              </button>
              <button
                type="button"
                onClick={() => setFlowStep("assembly")}
                className="ui-btn-primary-sm cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Open Assembly Studio</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── STEP 1: TEMPLATE SELECTION / CREATION ──────────────────────────── */}
      {flowStep === "template_selection" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="ui-card space-y-3 lg:col-span-2">
            <div className="ui-card-header">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-indigo-600" />
                <div>
                  <h3 className="section-ti">
                    Select or Manage Templates ({templates.length})
                  </h3>
                  {activeAssessment && (
                    <p className="section-mini-cap">
                      Assigning template for:{" "}
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        {activeAssessment.test_name} ({activeAssessment.test_code})
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <span className="text-[11px] text-slate-500">
                Choosing a template creates an isolated instance for this CIA
              </span>
            </div>

            {templatesLoading ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : templates.length === 0 ? (
              <div className="ui-empty-state !py-8">
                <p className="section-mini-cap">
                  No templates yet. Create a new template on the right.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {templates.map((tmpl) => {
                  const assignedCias = [...activeTests, ...archivedTests].filter(
                    (t) => t.question_paper_template_id === tmpl.id
                  );
                  return (
                  <div
                    key={tmpl.id}
                    className={`ui-subcard !p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      selectedTemplateId === tmpl.id ? "border-indigo-500 bg-indigo-50/30" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="card-ti truncate">{tmpl.template_name}</h4>
                        <span className="ui-badge-code !text-[10px]">
                          {tmpl.total_maximum_marks} Marks
                        </span>
                        <span className="ui-badge-purple !text-[10px] uppercase">
                          {tmpl.status || "drafted"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap mt-1">
                        <p className="ui-muted-text truncate">
                          {tmpl.sections?.length || 0} Sections •{" "}
                          {tmpl.sections?.reduce((a, s) => a + (s.questions?.length || 0), 0) || 0} Questions
                        </p>
                        {assignedCias.length > 0 ? (
                          assignedCias.map((cia) => (
                            <span
                              key={cia.id}
                              className="inline-flex items-center gap-1 rounded-md bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300"
                            >
                              Assigned to: {cia.test_name} ({cia.test_code})
                            </span>
                          ))
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            Not assigned to any CIA
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        title="Edit Template (creates a new copy if already assigned)"
                        onClick={() => {
                          setEditingTemplate(tmpl);
                          setIsCreateTemplateModalOpen(true);
                        }}
                        className="ui-btn-secondary-sm cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={templateActionId === tmpl.id}
                        title="Delete Template"
                        onClick={() => handleDeleteTemplate(tmpl.id)}
                        className="ui-btn-secondary-sm !text-rose-600 hover:!bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={assigningTemplate}
                        onClick={() => handleSelectTemplateForAssessment(tmpl.id)}
                        className="ui-btn-primary-sm cursor-pointer"
                      >
                        {assigningTemplate ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <>
                            <span>Use Template</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Create New Template Card */}
          <div className="ui-card space-y-3">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge">
                <Sparkles className="h-4 w-4" />
              </div>
              <h4 className="section-ti">Create New Template</h4>
            </div>
            <p className="section-mini-cap">
              Define sections, marks per question, and CO distribution. It will be cloned as an isolated template for this assessment.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingTemplate(null);
                setIsCreateTemplateModalOpen(true);
              }}
              className="ui-btn-primary w-full cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Create Template</span>
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 2: QUESTION ASSEMBLY STUDIO ───────────────────────────────── */}
      {flowStep === "assembly" && selectedTemplateId && (
        <div className="space-y-3">
          <div className="ui-card-compact !py-2 !px-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Isolated Template Instance:
              </span>
              <span className="ui-badge-code">
                {activeTemplate?.template_name || `Template #${selectedTemplateId}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFlowStep("template_selection")}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Swap Template</span>
              </button>
              {activeTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTemplate(activeTemplate);
                    setIsCreateTemplateModalOpen(true);
                  }}
                  className="ui-btn-secondary-sm cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Template</span>
                </button>
              )}
            </div>
          </div>

          <QuestionAssemblyStudio
            courseId={validCourseId}
            templateId={selectedTemplateId}
            courseCode={courseCode}
            courseTitle={courseTitle}
            onBackToTemplates={() => setFlowStep("template_selection")}
            onProceedToSchedule={async () => {
              await Promise.all([refreshTemplates(), refreshCiaTests()]);
              setFlowStep("schedule");
            }}
            onEditTemplateBlueprint={() => {
              if (activeTemplate) {
                setEditingTemplate(activeTemplate);
                setIsCreateTemplateModalOpen(true);
              }
            }}
          />
        </div>
      )}

      {/* ── STEP 3: SCHEDULING & SECTIONS ──────────────────────────────────── */}
      {flowStep === "schedule" && activeAssessment && (
        <form onSubmit={handleSaveSchedule} className="ui-card space-y-4">
          <div className="ui-card-header">
            <div>
              <h3 className="section-ti">Schedule &amp; Assign Sections</h3>
              <p className="section-mini-cap">
                Configure assessment metadata, batch/semester, date/time, and target sections.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFlowStep("template_selection")}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Swap Template</span>
              </button>
              <button
                type="button"
                onClick={() => setFlowStep("assembly")}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Assembly Studio</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="ui-label">Test Name *</label>
              <input
                type="text"
                required
                value={schedForm.test_name}
                onChange={(e) => setSchedForm({ ...schedForm, test_name: e.target.value })}
                className="ui-input w-full"
              />
            </div>
            <div>
              <label className="ui-label">Test Code *</label>
              <input
                type="text"
                required
                value={schedForm.test_code}
                onChange={(e) => setSchedForm({ ...schedForm, test_code: e.target.value })}
                className="ui-input w-full"
              />
            </div>
            <div>
              <label className="ui-label">Test Type</label>
              <StyledSelect
                value={schedForm.test_type}
                onChange={(e) => setSchedForm({ ...schedForm, test_type: e.target.value })}
                className="ui-select w-full"
              >
                <option value="CIA">CIA</option>
                <option value="MODEL">MODEL</option>
                <option value="RETEST">RETEST</option>
                <option value="QUIZ">QUIZ</option>
              </StyledSelect>
            </div>
            <div>
              <label className="ui-label">Branch / Batch</label>
              <input
                type="text"
                placeholder="e.g. ECE / 2026-2030"
                value={schedForm.branch}
                onChange={(e) => setSchedForm({ ...schedForm, branch: e.target.value })}
                className="ui-input w-full"
              />
            </div>
            <div>
              <label className="ui-label">Academic Year</label>
              <input
                type="text"
                placeholder="e.g. 2026-2027"
                value={schedForm.academic_year}
                onChange={(e) => setSchedForm({ ...schedForm, academic_year: e.target.value })}
                className="ui-input w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="ui-label">Year</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={schedForm.year}
                  onChange={(e) => setSchedForm({ ...schedForm, year: Number(e.target.value) })}
                  className="ui-input w-full"
                />
              </div>
              <div>
                <label className="ui-label">Semester</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={schedForm.semester}
                  onChange={(e) => setSchedForm({ ...schedForm, semester: Number(e.target.value) })}
                  className="ui-input w-full"
                />
              </div>
            </div>
            <div>
              <label className="ui-label">Exam Date</label>
              <input
                type="date"
                value={schedForm.test_date}
                onChange={(e) => setSchedForm({ ...schedForm, test_date: e.target.value })}
                className="ui-input w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="ui-label">Start Time</label>
                <input
                  type="time"
                  value={schedForm.start_time}
                  onChange={(e) => setSchedForm({ ...schedForm, start_time: e.target.value })}
                  className="ui-input w-full"
                />
              </div>
              <div>
                <label className="ui-label">End Time</label>
                <input
                  type="time"
                  value={schedForm.end_time}
                  onChange={(e) => setSchedForm({ ...schedForm, end_time: e.target.value })}
                  className="ui-input w-full"
                />
              </div>
            </div>
            <div>
              <label className="ui-label">Duration (Minutes)</label>
              <input
                type="number"
                min={15}
                value={schedForm.duration_minutes}
                onChange={(e) =>
                  setSchedForm({ ...schedForm, duration_minutes: Number(e.target.value) })
                }
                className="ui-input w-full"
              />
            </div>
          </div>

          {/* Assigned Sections */}
          <div className="ui-subcard !p-3 space-y-2">
            <label className="ui-label">Assign Sections (Course Instances)</label>
            {instancesLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            ) : availableInstances.length === 0 ? (
              <p className="text-xs text-slate-400">No sections found for this course.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableInstances.map((inst) => {
                  const checked = schedForm.course_instance_ids.includes(inst.id);
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => toggleSectionInstance(inst.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer transition ${
                        checked
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      <span>
                        {inst.course_instance_name || inst.section_name || inst.instance_name || `Section #${inst.id}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setFlowStep("list");
                setActiveAssessment(null);
              }}
              className="ui-btn-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSchedule}
              className="ui-btn-primary cursor-pointer"
            >
              {savingSchedule ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              <span>Save &amp; Finish</span>
            </button>
          </div>
        </form>
      )}

      {/* ── Template Creation / Edit Modal ─────────────────────────────────── */}
      <CreateTemplateModal
        isOpen={isCreateTemplateModalOpen}
        courseCode={courseCode}
        courseId={validCourseId}
        availableCos={coCodes}
        initialData={editingTemplate}
        onClose={() => {
          setIsCreateTemplateModalOpen(false);
          setEditingTemplate(null);
        }}
        onSubmit={handleTemplateModalSubmit}
      />

      {/* ── Create Assessment Basic Details Modal ──────────────────────────── */}
      {isCreateBasicModalOpen && (
        <div
          className="ui-modal-backdrop"
          onClick={() => !creatingDraft && setIsCreateBasicModalOpen(false)}
        >
          <form
            onSubmit={handleCreateNewAssessment}
            onClick={(e) => e.stopPropagation()}
            className="ui-card max-w-lg w-full space-y-4 !p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="section-ti">New CIA Assessment Details</h3>
                <p className="section-mini-cap mt-0.5">
                  Enter the assessment name, date, and timing before selecting a template.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="ui-label">Assessment Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CIA - I"
                  value={basicDraftForm.test_name}
                  onChange={(e) =>
                    setBasicDraftForm({ ...basicDraftForm, test_name: e.target.value })
                  }
                  className="ui-input w-full"
                />
              </div>

              <div>
                <label className="ui-label">Assessment Code *</label>
                <input
                  type="text"
                  required
                  value={basicDraftForm.test_code}
                  onChange={(e) =>
                    setBasicDraftForm({ ...basicDraftForm, test_code: e.target.value })
                  }
                  className="ui-input w-full"
                />
              </div>

              <div>
                <label className="ui-label">Assessment Type</label>
                <StyledSelect
                  value={basicDraftForm.test_type}
                  onChange={(e) =>
                    setBasicDraftForm({ ...basicDraftForm, test_type: e.target.value })
                  }
                  className="ui-select w-full"
                >
                  <option value="CIA">CIA</option>
                  <option value="MODEL">MODEL</option>
                  <option value="RETEST">RETEST</option>
                  <option value="QUIZ">QUIZ</option>
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label">Exam Date</label>
                <input
                  type="date"
                  value={basicDraftForm.test_date}
                  onChange={(e) =>
                    setBasicDraftForm({ ...basicDraftForm, test_date: e.target.value })
                  }
                  className="ui-input w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="ui-label">Start Time</label>
                  <input
                    type="time"
                    value={basicDraftForm.start_time}
                    onChange={(e) =>
                      setBasicDraftForm({ ...basicDraftForm, start_time: e.target.value })
                    }
                    className="ui-input w-full"
                  />
                </div>
                <div>
                  <label className="ui-label">End Time</label>
                  <input
                    type="time"
                    value={basicDraftForm.end_time}
                    onChange={(e) =>
                      setBasicDraftForm({ ...basicDraftForm, end_time: e.target.value })
                    }
                    className="ui-input w-full"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={creatingDraft}
                onClick={() => setIsCreateBasicModalOpen(false)}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingDraft}
                className="ui-btn-primary-sm cursor-pointer"
              >
                {creatingDraft ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                <span>Create &amp; Choose Template</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Cascade Delete Confirmation Modal ──────────────────────────────── */}
      {deleteTarget && (
        <div className="ui-modal-backdrop" onClick={() => !deletingTest && setDeleteTarget(null)}>
          <div
            className="ui-card max-w-md w-full space-y-4 !p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="section-ti">Delete CIA Assessment?</h3>
                <p className="section-mini-cap mt-1">
                  This will permanently delete <strong>{deleteTarget.test_name}</strong> and cascade-delete all associated extraction jobs, student marksheets, and approved marks.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingTest}
                onClick={() => setDeleteTarget(null)}
                className="ui-btn-secondary-sm cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingTest}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                {deletingTest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseCiaAssessmentSection;
