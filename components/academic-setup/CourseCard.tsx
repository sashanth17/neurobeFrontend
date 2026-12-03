import React, { useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle,
  Clock,
  TrendingUp,
  TriangleAlert,
  RotateCw,
  Sparkles,
  Layers,
  ChevronDown,
  Plus,
  Lock,
  Pencil,
} from "lucide-react";
import { useRouter } from "next/router";
import { useCourseWorkflowStatus, StageWorkflowData } from "@/hook/useCourseWorkflowStatus";
import Models from "@/imports/models.import";
import { Success, Failure } from "@/utils/function.utils";

const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; cell: string }> = {
  not_started: {
    label: "Not started",
    icon: null,
    cell: "border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800",
  },
  approved: {
    label: "Approved",
    icon: <CheckCircle className="h-4 w-4 text-emerald-500" />,
    cell: "bg-emerald-50/60 border border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800",
  },
  review: {
    label: "Review",
    icon: <TriangleAlert className="h-4 w-4 text-amber-500" />,
    cell: "bg-amber-50/60 border border-amber-200 dark:bg-amber-950/20 dark:border-amber-800",
  },
  draft: {
    label: "Draft",
    icon: <Clock className="h-4 w-4 text-slate-700 dark:text-slate-300" />,
    cell: "bg-white border border-gray-200 dark:border-gray-700 dark:bg-gray-800",
  },
  generating: {
    label: "Generating...",
    icon: <RotateCw className="h-4 w-4 text-amber-500 animate-spin" />,
    cell: "bg-amber-50/60 border border-amber-300 dark:bg-amber-950/30",
  },
  redis_queued: {
    label: "Queued",
    icon: <Clock className="h-4 w-4 text-sky-500 animate-pulse" />,
    cell: "bg-sky-50/60 border border-sky-300 dark:bg-sky-950/30",
  },
  // Error / terminal states
  failed: {
    label: "Failed",
    icon: <AlertCircle className="h-4 w-4 text-red-500" />,
    cell: "bg-red-50/60 border border-red-200 dark:bg-red-950/20 dark:border-red-800",
  },
  cancelled_by_user: {
    label: "Cancelled",
    icon: <AlertCircle className="h-4 w-4 text-slate-400" />,
    cell: "bg-slate-50 border border-slate-200 dark:bg-slate-900/20 dark:border-slate-700",
  },
  cancelled_by_server: {
    label: "Cancelled",
    icon: <AlertCircle className="h-4 w-4 text-slate-400" />,
    cell: "bg-slate-50 border border-slate-200 dark:bg-slate-900/20 dark:border-slate-700",
  },
};

export default function CourseCard(props: any) {
  const router = useRouter();
  const {
    isNew,
    code,
    credits,
    role,
    title,
    readiness,
    programme,
    batch,
    term,
    students,
    nextAction,
    instructors,
    actionLabel,
    onAction,
    onInstructorAction,
    onCoordinatorAction,
    data,
  } = props;

  const targetCourseId = data?.id || data?.course_id || code;
  const courseCode = data?.course_code || code || "";

  // Live master workflow status polling
  const { workflowStatus, syllabusFiles, refetch } = useCourseWorkflowStatus(targetCourseId);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [optimisticVersions, setOptimisticVersions] = useState<Record<string, number>>({});
  const [isEditingCredits, setIsEditingCredits] = useState(false);
  const [editCreds, setEditCreds] = useState<number>(data?.credits ?? credits);
  const [editL, setEditL] = useState<number>(data?.lecture_hours ?? 3);
  const [editT, setEditT] = useState<number>(data?.tutorial_hours ?? 0);
  const [editP, setEditP] = useState<number>(data?.practical_hours ?? 0);
  const [isSavingCredits, setIsSavingCredits] = useState(false);
  const [localFormattedCredits, setLocalFormattedCredits] = useState<string | null>(null);

  const handleSaveCredits = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setIsSavingCredits(true);
      const payload = {
        credits: Number(editCreds),
        lecture_hours: Number(editL),
        tutorial_hours: Number(editT),
        practical_hours: Number(editP),
      };
      await Models.course.update(targetCourseId, payload);
      setLocalFormattedCredits(`${payload.credits} Credits • L: ${payload.lecture_hours} • T: ${payload.tutorial_hours} • P: ${payload.practical_hours}`);
      Success("Course credits updated successfully!");
      setIsEditingCredits(false);
      refetch?.();
    } catch (err: any) {
      Failure(typeof err === "string" ? err : err?.message || "Failed to update credits");
    } finally {
      setIsSavingCredits(false);
    }
  };

  const getRolesList = (roleData: any): string[] => {
    if (!roleData) return [];
    if (Array.isArray(roleData)) return roleData.map((r) => String(r));
    return [String(roleData)];
  };

  const rawRole = data?.role || role || data?.role_badge;
  const rolesList = getRolesList(rawRole);

  const hasInstructorRole = rolesList.some((r) => {
    const normalized = r.toLowerCase().replace(/[\s_]+/g, "");
    return normalized.includes("instructor");
  });

  // Compute live stage state from workflowStatus if available, otherwise fallback to data
  const getStageInfo = (
    stageKey: string,
    wfItem?: any,
    fallbackState?: string
  ) => {
    const versionsList: any[] = wfItem?.versions || wfItem?.versions_detailed || [];
    const activeFromList = versionsList.find((v: any) => v.is_active);
    // Prioritize is_active=true from the versions list (source of truth), fall back to wfItem.active_version
    const currentVer =
      optimisticVersions[stageKey] ||
      activeFromList?.version_number ||
      activeFromList?.version ||
      wfItem?.active_version ||
      (versionsList.length > 0 ? versionsList[versionsList.length - 1]?.version_number || versionsList[versionsList.length - 1]?.version : null);

    const currentVersionObj = versionsList.find(
      (v: any) => (v.version_number ?? v.version) === currentVer
    );

    let status = currentVersionObj?.status || wfItem?.status || fallbackState || "not_started";
    status = String(status).toLowerCase().trim();

    const hasVersions =
      versionsList.length > 0 ||
      (wfItem?.total_versions !== undefined && wfItem.total_versions > 0) ||
      (wfItem?.available_versions && wfItem.available_versions.length > 0) ||
      (currentVer !== null && status !== "not_started");

    const totalVers = versionsList.length > 0
      ? versionsList.length
      : (wfItem?.total_versions || wfItem?.available_versions?.length || (currentVer ? 1 : 0));

    const availableVersions: number[] = versionsList.length > 0
      ? versionsList.map((v: any) => v.version_number ?? v.version)
      : (wfItem?.available_versions && wfItem.available_versions.length > 0
          ? wfItem.available_versions
          : totalVers > 1
          ? Array.from({ length: totalVers }, (_, i) => i + 1)
          : (currentVer ? [currentVer] : []));

    return {
      status,
      ver: currentVer,
      totalVers,
      availableVersions,
      versions: versionsList,
      canGenerate: wfItem?.can_generate ?? true,
      hasVersions,
    };
  };

  const sSyllabus = getStageInfo("extraction", workflowStatus?.step_1_syllabus_extraction, data?.academic_preparation?.syllabus?.state);
  const sCopo = getStageInfo("copo", workflowStatus?.step_2_copo_mapping, data?.academic_preparation?.copo_mapping?.state);

  const activeExtractionVer =
    optimisticVersions.extraction ||
    sSyllabus.ver ||
    syllabusFiles?.find((f: any) => f.is_active)?.version_number ||
    1;

  // Filter CO-PO versions to children of active extraction version, or fall back to all CO-PO versions
  const copoDetailed = (workflowStatus?.step_2_copo_mapping as any)?.versions_detailed || (workflowStatus?.step_2_copo_mapping as any)?.versions;
  let copoStatus = sCopo.status;
  let copoVer = optimisticVersions.copo || sCopo.ver;
  let copoTotalVers = sCopo.totalVers;
  let copoAvailableVersions = sCopo.availableVersions;

  if (Array.isArray(copoDetailed) && copoDetailed.length > 0) {
    const matchingChildCopo = copoDetailed.filter(
      (v: any) => (v.extraction_version_used ?? v.parent_version ?? 1) === activeExtractionVer
    );
    const candidates = matchingChildCopo.length > 0 ? matchingChildCopo : copoDetailed;
    const activeMatch =
      candidates.find((v: any) => (v.version_number ?? v.version) === copoVer) ||
      candidates.find((v: any) => v.is_active) ||
      candidates[candidates.length - 1];

    copoVer = optimisticVersions.copo || activeMatch?.version_number || activeMatch?.version || sCopo.ver;
    copoTotalVers = candidates.length;
    copoAvailableVersions = candidates.map((v: any) => v.version_number ?? v.version);

    if (activeMatch?.status) {
      copoStatus = String(activeMatch.status).toLowerCase();
    } else if (sCopo.status === "generating" || sCopo.status === "redis_queued") {
      copoStatus = sCopo.status;
    } else {
      copoStatus = sCopo.status || "not_started";
    }
  }

  const sPedagogy = getStageInfo("pedagogy", workflowStatus?.step_3_pedagogy_generation || workflowStatus?.step_4_pedagogy_generation, data?.academic_preparation?.pedagogy?.state);
  const sLesson = getStageInfo("schedule", workflowStatus?.step_4_lesson_plan_schedules || workflowStatus?.step_5_lesson_plan_schedules, data?.academic_preparation?.lesson_plan?.state);
  const sQuestionBank = getStageInfo("question-bank", (workflowStatus as any)?.step_6_question_bank, data?.academic_preparation?.question_bank?.state);

  const qbData = data?.academic_preparation?.question_bank;
  const qbCount = qbData?.count ?? qbData?.questions_count ?? data?.questions_count ?? (Array.isArray(data?.questions) ? data?.questions.length : undefined);

  // Approval status indicators for topological gating
  const isSyllabusApproved = sSyllabus.status === "approved";
  const isPedagogyApproved = sPedagogy.status === "approved";
  const isLessonApproved = sLesson.status === "approved";

  // Calculate live readiness percentage dynamically from active/toggled stage states
  const calculateReadiness = () => {
    const stageStatuses = [sSyllabus.status, copoStatus, sPedagogy.status, sLesson.status];
    let points = 0;
    stageStatuses.forEach((st: string) => {
      if (st === "approved") points += 25;
      else if (st === "draft") points += 12;
    });
    return Math.min(points, 100);
  };

  const readinessPct = calculateReadiness();

  const preparations = [
    {
      label: "SYLLABUS",
      stageKey: "extraction",
      status: sSyllabus.status,
      version: optimisticVersions.extraction || sSyllabus.ver,
      totalVersions: sSyllabus.totalVers,
      availableVersions: sSyllabus.availableVersions,
      versions: sSyllabus.versions,
      extra: syllabusFiles && syllabusFiles.length > 0 ? `${syllabusFiles.length} file${syllabusFiles.length > 1 ? "s" : ""}` : undefined,
      route: `/neurobe/syllabus?course_id=${targetCourseId}`,
      artifactsTab: "syllabus",
      isUnlocked: true,
      unlockMessage: "",
    },
    {
      label: "CO-PO MAPPING",
      stageKey: "copo",
      status: copoStatus,
      version: copoVer,
      totalVersions: copoTotalVers,
      availableVersions: copoAvailableVersions,
      versions: sCopo.versions,
      route: `/neurobe/co-po-mapping?course_id=${targetCourseId}`,
      artifactsTab: "copo",
      isUnlocked: isSyllabusApproved,
      unlockMessage: "Requires Syllabus Extraction to be approved first.",
    },
    {
      label: "PEDAGOGY",
      stageKey: "pedagogy",
      status: sPedagogy.status,
      version: optimisticVersions.pedagogy || sPedagogy.ver,
      totalVersions: sPedagogy.totalVers,
      availableVersions: sPedagogy.availableVersions,
      versions: sPedagogy.versions,
      route: `/neurobe/course-artifacts?course_id=${targetCourseId}&tab=pedagogy`,
      artifactsTab: "pedagogy",
      isUnlocked: isSyllabusApproved,
      unlockMessage: "Requires Syllabus Extraction to be approved first.",
    },
    {
      label: "LESSON PLAN",
      stageKey: "schedule",
      status: sLesson.status,
      version: optimisticVersions.schedule || sLesson.ver,
      totalVersions: sLesson.totalVers,
      availableVersions: sLesson.availableVersions,
      versions: sLesson.versions,
      route: `/neurobe/lesson-plan?course_id=${targetCourseId}`,
      artifactsTab: "lesson-plan",
      isUnlocked: isPedagogyApproved,
      unlockMessage: "Requires Pedagogy Recommendations to be approved first.",
    },
    {
      label: "LEARNING MATERIALS",
      stageKey: "learning-materials",
      status: data?.academic_preparation?.learning_materials?.state || "not_started",
      route: `/neurobe/learning-materials?course_id=${targetCourseId}`,
      artifactsTab: "learning-materials",
      isUnlocked: isLessonApproved,
      unlockMessage: "Requires Lesson Plan to be approved first.",
    },
    {
      label: "QUESTION BANK",
      stageKey: "question-bank",
      status: sQuestionBank.status !== "not_started" ? sQuestionBank.status : (data?.academic_preparation?.question_bank?.state || (qbCount && qbCount > 0 ? "draft" : "not_started")),
      version: optimisticVersions["question-bank"] || sQuestionBank.ver,
      totalVersions: sQuestionBank.totalVers,
      availableVersions: sQuestionBank.availableVersions,
      extra: qbCount !== undefined ? `${qbCount} Questions` : undefined,
      route: `/neurobe/course-artifacts?course_id=${targetCourseId}&tab=mcq_generation`,
      artifactsTab: "question-bank",
      isUnlocked: isSyllabusApproved,
      unlockMessage: "Requires Syllabus Extraction to be approved first.",
    },
    {
      label: "CIA QUESTION PAPER",
      stageKey: "cia-papers",
      status: data?.academic_preparation?.cia_question_paper?.state || "not_started",
      route: `/neurobe/course-artifacts?course_id=${targetCourseId}&tab=cia`,
      artifactsTab: "cia-papers",
      isUnlocked: isSyllabusApproved,
      unlockMessage: "Requires Syllabus Extraction to be approved first.",
    },
  ];

  // Dynamic Next Action computation
  const getComputedNextAction = () => {
    if (sSyllabus.status === "not_started") return "Upload Syllabus & Extract";
    if (sCopo.status === "not_started") return "Generate CO-PO Mapping";
    if (sPedagogy.status === "not_started") return "Generate Pedagogy Suggestions";
    if (sLesson.status === "not_started") return "Generate Lesson Plan / Schedule";
    return data?.next_action || nextAction || "Review Course Curriculum";
  };

  const computedNextAction = getComputedNextAction();

  // Navigation when touching a section
  const handleOpenSection = (item: typeof preparations[0]) => {
    if (!item.isUnlocked) {
      Failure(item.unlockMessage || "This stage is locked.");
      return;
    }
    if (item.stageKey === "extraction") {
      router.push(`/neurobe/syllabus?course_id=${targetCourseId}`);
    } else if (item.stageKey === "copo") {
      router.push(`/neurobe/co-po-mapping?course_id=${targetCourseId}`);
    } else if (item.route) {
      router.push(item.route);
    } else {
      router.push(`/neurobe/course-artifacts?code=${courseCode}&course_id=${targetCourseId}&stage=${item.stageKey}`);
    }
  };

  // Version activation directly from card
  const handleToggleVersion = async (stageKey: string, newVer: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const stepKeyMap: Record<string, string> = {
      extraction: "step_1_syllabus_extraction",
      copo: "step_2_copo_mapping",
      hierarchy: "step_1_syllabus_extraction",
      pedagogy: "step_3_pedagogy_generation",
      schedule: "step_4_lesson_plan_schedules",
    };
    try {
      setActionLoading(stageKey);
      setOptimisticVersions((prev) => ({ ...prev, [stageKey]: newVer }));
      await Models.syllabus.activate_version(targetCourseId, stageKey, newVer);
      Success(`Activated Version ${newVer} for ${stageKey.toUpperCase()}`);
      await refetch();
      setActiveMenu(null);
    } catch (err: any) {
      console.error("Failed to activate version:", err);
      setOptimisticVersions((prev) => {
        const next = { ...prev };
        delete next[stageKey];
        return next;
      });
      Failure(typeof err === "string" ? err : err?.message || `Failed to activate Version ${newVer}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Syllabus file version activation
  const handleActivateSyllabusVersion = async (newVer: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setActionLoading("extraction");
      setOptimisticVersions((prev) => ({ ...prev, extraction: newVer }));
      try {
        await (Models.syllabus as any).activateFileVersion(targetCourseId, newVer);
      } catch (err) {
        console.warn("activateFileVersion warning:", err);
      }
      try {
        await Models.syllabus.activate_version(targetCourseId, "extraction", newVer);
      } catch (err) {
        console.warn("activate_version extraction warning:", err);
      }
      Success(`Activated Version ${newVer} for SYLLABUS`);
      await refetch();
      setActiveMenu(null);
    } catch (err: any) {
      console.error("Failed to activate syllabus version:", err);
      setOptimisticVersions((prev) => {
        const next = { ...prev };
        delete next.extraction;
        return next;
      });
      Failure(typeof err === "string" ? err : err?.message || `Failed to activate Version ${newVer}`);
    } finally {
      setActionLoading(null);
    }
  };

  // Extract from specific syllabus file version directly from card
  const handleExtractFromFile = async (fileVersionId: number, versionNum: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setActionLoading("extraction");
      await Models.syllabus.extractFromFileVersion(targetCourseId, fileVersionId);
      Success(`Started extraction from syllabus v${versionNum}`);
      setActiveMenu(null);
      await refetch();
      router.push(`/neurobe/syllabus?course_id=${targetCourseId}`);
    } catch (err: any) {
      Failure(typeof err === "string" ? err : err?.message || "Failed to start extraction");
    } finally {
      setActionLoading(null);
    }
  };

  // Quick Regeneration handler directly from card
  const handleRegenerate = async (stageKey: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setActionLoading(stageKey);
      if (stageKey === "hierarchy") {
        await Models.topics.generate_hierarchy(targetCourseId);
      } else if (stageKey === "copo") {
        await Models.copo_map.generate_copo(targetCourseId);
      } else if (stageKey === "pedagogy") {
        await Models.pedagogy.generate_pedagogies(targetCourseId);
      } else if (stageKey === "schedule") {
        await Models.lession_plan.generate_timeline(targetCourseId);
      }
      await refetch();
    } catch (err) {
      console.error(`Failed to regenerate ${stageKey}:`, err);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md dark:border-gray-700 dark:bg-gray-900">
      {/* 1. Header Badges */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {data?.is_new || isNew ? (
            <span className="rounded-md bg-[#F3F4F6] px-2.5 py-0.5 text-md font-bold text-primary">
              NEW
            </span>
          ) : (
            <span className="rounded-md bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-[#000] dark:bg-gray-700 dark:text-gray-200">
              {courseCode}
            </span>
          )}
          <div className="relative flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {localFormattedCredits || data?.formatted_credits || (credits ? `${credits} Credits` : "4 Credits")}
            </span>
            <button
              type="button"
              onClick={() => setIsEditingCredits(!isEditingCredits)}
              className="inline-flex items-center justify-center p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
              title="Edit Course Credits & L-T-P"
            >
              <Pencil className="h-3 w-3" />
            </button>

            {isEditingCredits && (
              <div
                className="absolute left-0 top-full mt-2 z-50 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-800"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2 dark:border-slate-700">
                  <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                    Edit Course Credits
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsEditingCredits(false)}
                    className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                  >
                    ✕
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2 mb-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Credits</label>
                    <input
                      type="number"
                      min="0"
                      max="12"
                      value={editCreds}
                      onChange={(e) => setEditCreds(Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-bold text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 mb-1">L</label>
                    <input
                      type="number"
                      min="0"
                      value={editL}
                      onChange={(e) => setEditL(Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 mb-1">T</label>
                    <input
                      type="number"
                      min="0"
                      value={editT}
                      onChange={(e) => setEditT(Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 mb-1">P</label>
                    <input
                      type="number"
                      min="0"
                      value={editP}
                      onChange={(e) => setEditP(Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-700 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingCredits(false)}
                    className="rounded px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSavingCredits}
                    onClick={handleSaveCredits}
                    className="rounded bg-indigo-600 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {isSavingCredits ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {rolesList.length > 0 ? (
            rolesList.map((r, idx) => (
              <span
                key={idx}
                className="rounded-full border border-purple-300 bg-purple-50 px-3 py-0.5 text-xs font-semibold text-purple-700 dark:border-purple-600 dark:bg-purple-900/30 dark:text-purple-300"
              >
                {r}
              </span>
            ))
          ) : (
            <span className="rounded-full border border-purple-300 px-3 py-1 text-xs font-medium text-purple-700">
              {data?.role_badge || "—"}
            </span>
          )}
        </div>
      </div>

      {/* 2. Course Title & Readiness */}
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold text-[#000] dark:text-white truncate">
          {data?.course_title || title}
        </h3>
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
          <TrendingUp className="h-4 w-4" /> {readinessPct}% Ready
        </span>
      </div>

      {/* 3. Academic Metadata Grid */}
      <div className="grid grid-cols-4 gap-2 border-t border-gray-100 pt-3 dark:border-gray-700">
        {[
          { label: "PROGRAMME", value: data?.programme || programme || "—" },
          { label: "BATCH", value: data?.batch_name || batch || "—" },
          { label: "TERM", value: data?.term || term || "—" },
          {
            label: "STUDENTS",
            value: data?.students_count !== undefined ? `${data.students_count} Students` : students ? `${students} Students` : "—",
          },
        ].map((m) => (
          <div key={m.label}>
            <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
              {m.label}
            </p>
            <p className="text-xs font-bold text-[#000] dark:text-gray-200 truncate">
              {m.value}
            </p>
          </div>
        ))}
      </div>

      {/* 4. Academic Preparation Progress (2-Column Grid) */}
      <div>
        <div className="mb-2 flex items-center justify-between border-t border-gray-100 pt-3 dark:border-gray-800">
          <p className="text-sm font-bold text-[#000] dark:text-gray-200">
            Academic Preparation Progress
          </p>
          <span className="text-[11px] text-slate-400">Click section to open & toggle version</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {preparations.map((item) => {
            const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.not_started;
            const isMenuOpen = activeMenu === item.stageKey;
            const isLoading = actionLoading === item.stageKey;
            const isUnlocked = item.isUnlocked;

            return (
              <div
                key={item.label}
                onClick={() => handleOpenSection(item)}
                className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 transition-all duration-150 ${
                  isUnlocked
                    ? `cursor-pointer hover:border-indigo-400 hover:shadow-sm ${cfg.cell}`
                    : "cursor-not-allowed opacity-60 border border-gray-200 bg-gray-50/80 dark:border-gray-800 dark:bg-gray-800/40"
                }`}
                title={!isUnlocked ? item.unlockMessage : undefined}
              >
                <div className="flex-1 min-w-0 pr-2">
                  <div className="flex items-center gap-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400 truncate">
                      {item.label}
                    </p>
                    {!isUnlocked && <Lock className="h-3 w-3 text-slate-400 shrink-0" />}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-sm font-bold text-[#000] dark:text-gray-200">
                      {!isUnlocked ? "Locked" : cfg.label}
                      {isUnlocked && item.extra && <span className="ml-1 text-xs text-slate-500">{item.extra}</span>}
                    </span>

                    {/* Version Selector Pill right on the card */}
                    {item.stageKey === "extraction" ? (
                      <div className="relative inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        {(!syllabusFiles || syllabusFiles.length === 0) ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/neurobe/syllabus?course_id=${targetCourseId}&step=1`);
                            }}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-indigo-400 bg-indigo-50/70 text-indigo-600 hover:bg-indigo-100 hover:border-indigo-500 active:scale-95 transition-all dark:border-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400"
                            title="Add Syllabus"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <>
                            {/* Version Dropdown */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenu(isMenuOpen ? null : item.stageKey);
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition-all dark:bg-slate-700 dark:text-slate-300"
                              title="Click to toggle version"
                            >
                              <span>v{item.version || 1}</span>
                              <ChevronDown className="h-3 w-3 opacity-60" />
                            </button>

                            {/* Plus Button to add another version */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(`/neurobe/syllabus?course_id=${targetCourseId}&step=1`);
                              }}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-indigo-400 bg-indigo-50/70 text-indigo-600 hover:bg-indigo-100 hover:border-indigo-500 active:scale-95 transition-all dark:border-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400"
                              title="Upload New Version"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>

                            {/* Syllabus File/Extraction Version Dropdown Menu */}
                            {isMenuOpen && (
                              <div className="absolute left-0 top-full z-30 mt-1 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-800">
                                <div className="mb-1 px-2 py-1 text-[10px] font-bold text-slate-400">
                                  Select Active Version
                                </div>
                                <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">
                                  {((item.versions && item.versions.length > 0)
                                    ? item.versions
                                    : (syllabusFiles && syllabusFiles.length > 0)
                                    ? syllabusFiles
                                    : [{ version: item.version || 1, status: item.status }]
                                  ).map((fv: any) => {
                                    const vNum = fv.version_number ?? fv.version;
                                    const isCurrent = vNum === item.version;
                                    const vStatus = (fv.status || "draft").toLowerCase();
                                    const matchingFile = syllabusFiles?.find(
                                      (sf: any) => (sf.version_number ?? sf.id) === (fv.syllabus_file_version_id ?? vNum)
                                    );
                                    const fileName = matchingFile?.original_filename || fv.original_filename || "";

                                    return (
                                      <button
                                        key={fv.id || vNum}
                                        type="button"
                                        disabled={actionLoading === "extraction"}
                                        onClick={(e) => handleActivateSyllabusVersion(vNum, e)}
                                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-all ${
                                          isCurrent
                                            ? "bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400"
                                            : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                        }`}
                                      >
                                        <div className="min-w-0 pr-1">
                                          <div className="flex items-center gap-1.5">
                                            <span className="font-bold">v{vNum}</span>
                                            <span
                                              className={`rounded px-1.5 py-0.2 text-[9px] font-bold capitalize ${
                                                vStatus === "approved"
                                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                                  : vStatus === "redis_queued"
                                                  ? "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                                                  : "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                                              }`}
                                            >
                                              {vStatus === "redis_queued" ? "Queued" : vStatus}
                                            </span>
                                            {isCurrent && (
                                              <span className="rounded bg-indigo-100 px-1 py-0.2 text-[9px] font-bold text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                                                Active
                                              </span>
                                            )}
                                          </div>
                                          {fileName && (
                                            <span className="block truncate text-[10px] text-slate-400">
                                              {fileName}
                                            </span>
                                          )}
                                        </div>
                                        {isCurrent && (
                                          <CheckCircle className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ) : (!item.version || item.status === "not_started") ? (
                      isUnlocked ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenSection(item);
                          }}
                          className="inline-flex items-center gap-0.5 rounded-md border border-dashed border-indigo-400 bg-indigo-50/60 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 hover:bg-indigo-100 hover:border-indigo-500 dark:border-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400"
                          title={`Create ${item.label}`}
                        >
                          <Plus className="h-2.5 w-2.5" />
                          <span>Add</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-slate-400">
                          <Lock className="h-2.5 w-2.5" />
                          <span>Locked</span>
                        </span>
                      )
                    ) : (
                      <div className="relative inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        {item.availableVersions && item.availableVersions.length > 1 ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenu(isMenuOpen ? null : item.stageKey);
                              }}
                              className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-indigo-100 hover:text-indigo-700 dark:bg-slate-700 dark:text-slate-300"
                              title="Click to switch version"
                            >
                              <span>v{item.version}</span>
                              <ChevronDown className="h-2.5 w-2.5 opacity-60" />
                            </button>

                            {/* Version Dropdown Menu */}
                            {isMenuOpen && (
                              <div className="absolute left-0 top-full z-20 mt-1 w-36 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                                <div className="px-2 py-1 text-[9px] font-semibold text-slate-400">
                                  Switch Version
                                </div>
                                {item.availableVersions.map((v: number) => {
                                  const matchVerObj = item.versions?.find(
                                    (vo: any) => (vo.version_number ?? vo.version) === v
                                  );
                                  const vStat = matchVerObj?.status ? String(matchVerObj.status).toLowerCase() : null;
                                  return (
                                    <button
                                      key={v}
                                      type="button"
                                      onClick={(e) => handleToggleVersion(item.stageKey, v, e)}
                                      className={`flex w-full items-center justify-between rounded px-2 py-1 text-xs ${
                                        v === item.version
                                          ? "bg-indigo-50 font-bold text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400"
                                          : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                      }`}
                                    >
                                      <div className="flex items-center gap-1.5">
                                        <span>v{v}</span>
                                        {vStat && (
                                          <span
                                            className={`rounded px-1 text-[8px] font-bold capitalize ${
                                              vStat === "approved"
                                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                                : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                                            }`}
                                          >
                                            {vStat === "redis_queued" ? "Queued" : vStat}
                                          </span>
                                        )}
                                      </div>
                                      {v === item.version && <CheckCircle className="h-3 w-3 text-indigo-600" />}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                            v{item.version}
                          </span>
                        )}

                        {/* Plus button for all AI stages when unlocked */}
                        {["copo", "hierarchy", "pedagogy", "schedule"].includes(item.stageKey) && isUnlocked && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenSection(item);
                            }}
                            className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-dashed border-indigo-400 bg-indigo-50/70 text-indigo-600 hover:bg-indigo-100 hover:border-indigo-500 active:scale-95 transition-all dark:border-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-400"
                            title={`Add / Generate New ${item.label} Version`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Status Icon & Quick Actions */}
                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {isLoading ? (
                    <RotateCw className="h-4 w-4 animate-spin text-indigo-500" />
                  ) : !isUnlocked ? (
                    <Lock className="h-4 w-4 text-slate-400" />
                  ) : (
                    <>
                      {/* Quick Regenerate button on supported AI stages — visible on hover;
                   also shown on failed/cancelled so users can retry inline */}
                      {["hierarchy", "copo", "pedagogy", "schedule"].includes(item.stageKey) &&
                        item.status !== "not_started" && (
                          <button
                            type="button"
                            title={`Regenerate ${item.label}`}
                            onClick={(e) => handleRegenerate(item.stageKey, e)}
                            className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition-all dark:hover:bg-slate-700"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                          </button>
                        )}
                      {cfg.icon}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Next Action Banner */}
      <div
        onClick={() => {
          if (computedNextAction.toLowerCase().includes("syllabus")) {
            router.push(`/neurobe/syllabus?course_id=${targetCourseId}`);
          } else {
            router.push(`/neurobe/course-artifacts?code=${courseCode}&course_id=${targetCourseId}`);
          }
        }}
        className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-sm text-amber-800 transition-all hover:bg-amber-100/70 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-300"
      >
        <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span className="truncate">
          <span className="font-semibold">Next Action:</span> {computedNextAction}
        </span>
      </div>

      {/* 6. Footer & Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3 dark:border-gray-800">
        <p className="text-xs text-gray-500 truncate max-w-[60%]">
          <span className="font-medium">Instructors: </span>
          {data?.instructors?.length > 0
            ? data.instructors.map((item: any) => `${item?.name || item?.first_name || ""} (${item?.role || "Instructor"})`).join(", ")
            : instructors || "—"}
        </p>

        <button
          type="button"
          onClick={() =>
            router.push(`/neurobe/ins-course-artifacts?course_id=${targetCourseId}&from=my-courses`)
          }
          className="rounded-xl border border-purple-600 bg-white px-4 py-2 text-xs font-bold text-purple-700 shadow-sm transition-all hover:bg-purple-50 active:scale-95 dark:bg-gray-800 dark:text-purple-300 dark:hover:bg-purple-900/30"
        >
          View as Course Instructor →
        </button>
      </div>
    </div>
  );
}
