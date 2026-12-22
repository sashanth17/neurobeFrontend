import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import {
  BookOpen,
  Beaker,
  Layers,
  GraduationCap,
  Clock,
  Monitor,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Award,
  Presentation,
  Calendar,
  ArrowLeft,
  Upload,
  FileText,
  ShieldCheck,
  UserCheck,
  Users,
  Check,
  History,
  Columns,
  Edit2,
  Plus,
  Trash2,
  Save,
  X,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  ExternalLink,
  BarChart2,
  Settings,
  LayoutDashboard,
  Eye,
  Download,
  Network,
  Target,
  MoreHorizontal,
  ClipboardList,
  FileBarChart2,
  CheckCheck,
} from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import {
  Success,
  Failure,
  getErrorMessage,
  isLimitExhaustion,
  showLimitExhaustedModal,
  LIMIT_EXHAUSTED_MESSAGE,
} from "@/utils/function.utils";
import PrivateRouter from "@/hook/privateRouter";
import Models from "@/imports/models.import";
import { normalizeCoCode } from "@/hook/useCourseOutcomes";
import PDFViewer from "@/components/academic-setup/PDFViewer";
import CoPsoMappingSection from "@/components/academic-setup/CoPsoMappingSection";
import CoursePortfolioReport from "@/components/academic-setup/CoursePortfolioReport";
import CourseCoordinatorDashboard from "@/components/academic-setup/CourseCoordinatorDashboard";
import CourseCiaAssessmentSection from "@/components/academic-setup/CourseCiaAssessmentSection";
import CourseQuestionBankTab from "@/components/question-bank/CourseQuestionBankTab";
import {
  SimplifiedMCQGenerator,
  HierarchyUnitItem,
} from "@/components/mcq-generation/SimplifiedMCQGenerator";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import { BACKEND_URL } from "@/utils/constant.utils";

interface VersionSortConfig {
  idKey: string;
}

const sortAndNumberVersions = (
  items: any[],
  config: VersionSortConfig,
): any[] => {
  if (!Array.isArray(items)) {
    return [];
  }
  return [...items]
    .sort((a, b) => Number(a[config.idKey]) - Number(b[config.idKey]))
    .map((item, index) => ({
      ...item,
      version_number: index + 1,
    }));
};

// Priority Resolver: 1. Active > 2. Approved (latest) > 3. Draft (latest)
const pickPrioritizedVersion = (items: any[]): any | null => {
  if (!Array.isArray(items) || items.length === 0) return null;
  // Priority 1: Active version
  const active = items.find((v) => Boolean(v.is_active));
  if (active) return active;
  // Priority 2: Approved version (highest version number)
  const approvedList = items.filter((v) => Boolean(v.is_approved));
  if (approvedList.length > 0) {
    return [...approvedList].sort(
      (a, b) =>
        (Number(b.version_number) || 0) - (Number(a.version_number) || 0),
    )[0];
  }
  // Priority 3: Draft version (highest version number)
  return [...items].sort(
    (a, b) => (Number(b.version_number) || 0) - (Number(a.version_number) || 0),
  )[0];
};

const InsCourseArtifacts = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  const courseIdParam = useMemo(() => {
    if (typeof router.query.course_id === "string")
      return router.query.course_id;
    if (typeof router.query.id === "string") return router.query.id;
    if (typeof window !== "undefined")
      return localStorage.getItem("active_course_id");
    return null;
  }, [router.query.course_id, router.query.id]);

  useEffect(() => {
    if (courseIdParam) {
      try {
        localStorage.setItem("active_course_id", courseIdParam);
      } catch { }
    }
  }, [courseIdParam]);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [portfolio, setPortfolio] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    | "dashboard"
    | "syllabus"
    | "copo"
    | "copso"
    | "pedagogy"
    | "lesson_plan"
    | "mcq_generation"
    | "co-attainment"
    | "report"
    | "cia"
    | "cia_analytics"
    | "mcq_viva"
  >(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("tab");
      if (p === "mcq_viva") return "mcq_generation";
      if (p === "cia_analytics") return "cia";
      if (p) return p as any;
    }
    return "dashboard";
  });

  const [mcqSubTab, setMcqSubTab] = useState<
    "generator" | "question_sets" | "all_questions" | "viva_report"
  >(
    () => {
      if (typeof window !== "undefined") {
        const p = new URLSearchParams(window.location.search).get("tab");
        if (p === "mcq_viva") return "viva_report";
      }
      return "generator";
    },
  );

  // Synchronize URL query parameter `tab` with activeTab state
  useEffect(() => {
    if (!router.isReady) return;
    const tabQuery = router.query.tab;
    if (typeof tabQuery === "string" && tabQuery) {
      if (tabQuery === "mcq_viva") {
        setActiveTab("mcq_generation");
        setMcqSubTab("viva_report");
      } else if (tabQuery === "cia_analytics") {
        setActiveTab("cia");
      } else if (tabQuery === "mcq_generation") {
        setActiveTab("mcq_generation");
        setMcqSubTab("generator");
      } else {
        setActiveTab(tabQuery as any);
      }
    }
  }, [router.isReady, router.query.tab]);

  const handleTabChange = useCallback(
    (newTab: typeof activeTab) => {
      setActiveTab(newTab);
      if (courseIdParam && router.isReady) {
        router.replace(
          {
            pathname: router.pathname,
            query: { ...router.query, tab: newTab },
          },
          undefined,
          { shallow: true },
        );
      }
    },
    [router, courseIdParam],
  );

  const [sectionData, setSectionData] = useState<{
    syllabus?: any;
    copo?: any;
    pedagogy?: any;
    lesson_plan?: any;
  }>({});

  const [sectionVersions, setSectionVersions] = useState<{
    syllabi: any[];
    extractions: any[];
    copo: any[];
    pedagogies: any[];
    lesson_plans: any[];
  }>({
    syllabi: [],
    extractions: [],
    copo: [],
    pedagogies: [],
    lesson_plans: [],
  });

  const [sectionLoading, setSectionLoading] = useState<{
    syllabus: boolean;
    copo: boolean;
    pedagogy: boolean;
    lesson_plan: boolean;
  }>({
    syllabus: false,
    copo: false,
    pedagogy: false,
    lesson_plan: false,
  });

  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);

  const [jobNotice, setJobNotice] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    dispatch(setPageTitle("Course Artifacts Portfolio"));
  }, [dispatch]);

  const course = useMemo(() => portfolio?.course ?? {}, [portfolio]);
  const perms = useMemo(
    () =>
      portfolio?.permissions ?? {
        is_coordinator: false,
        can_edit: false,
        can_upload_syllabus: false,
        can_approve: false,
        can_activate: false,
        can_generate_copo: false,
        can_generate_pedagogy: false,
        can_generate_lesson_plan: false,
      },
    [portfolio],
  );

  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    try {
      const userStr =
        typeof window !== "undefined" ? localStorage.getItem("user") : null;
      if (userStr) {
        setCurrentUser(JSON.parse(userStr));
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const userRole = useMemo(() => {
    if (typeof window !== "undefined") {
      if (currentUser?.role) return String(currentUser.role).toLowerCase();
      const localRole = localStorage.getItem("role");
      if (localRole) return localRole.toLowerCase();
      const localGroup = localStorage.getItem("group");
      if (localGroup) return localGroup.toLowerCase();
    }
    return "";
  }, [currentUser]);

  const isCoord = useMemo(() => {
    if (perms.is_coordinator) return true;
    if (perms.can_edit) return true;
    if (userRole.includes("coordinator")) return true;
    if (userRole === "admin") return true;
    if (userRole === "super_admin") return true;
    if (currentUser?.id && course?.coordinator_id === currentUser.id)
      return true;
    return false;
  }, [perms, userRole, currentUser, course]);

  const [selectedVersionData, setSelectedVersionData] = useState<{
    syllabus?: any;
    copo?: any;
    pedagogy?: any;
    lesson_plan?: any;
  }>({});
  const [loadingVersionDetail, setLoadingVersionDetail] =
    useState<boolean>(false);
  const [expandedVersionHistory, setExpandedVersionHistory] = useState<
    Record<string, boolean>
  >({});
  const [collapsedUnits, setCollapsedUnits] = useState<
    Record<string | number, boolean>
  >({});

  const toggleUnitCollapse = (key: string | number) => {
    setCollapsedUnits((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const getShortKnowledgeCode = (level?: string) => {
    if (!level) return "";
    const match = level.match(/K\d+/i);
    return match ? match[0].toUpperCase() : level;
  };

  const getBloomBadgeClass = (level?: string) => {
    const val = (level || "").toLowerCase();
    if (val.includes("understand")) return "bloom-understand";
    if (val.includes("apply")) return "bloom-apply";
    if (val.includes("analy")) return "bloom-analyze";
    if (val.includes("evaluat")) return "bloom-evaluate";
    if (val.includes("creat")) return "bloom-create";
    return "bloom-remember";
  };

  // Normalized, sorted, and indexed version lists
  const versionsExtractions = useMemo(() => {
    const source =
      sectionVersions.extractions.length > 0
        ? sectionVersions.extractions
        : portfolio?.versions?.extractions ?? [];
    return sortAndNumberVersions(source, { idKey: "extractions_id" });
  }, [sectionVersions.extractions, portfolio?.versions?.extractions]);

  const versionsCopo = useMemo(() => {
    const source =
      sectionVersions.copo.length > 0
        ? sectionVersions.copo
        : portfolio?.versions?.copo ?? [];
    return sortAndNumberVersions(source, { idKey: "copo_id" });
  }, [sectionVersions.copo, portfolio?.versions?.copo]);

  const versionsPedagogies = useMemo(() => {
    const source =
      sectionVersions.pedagogies.length > 0
        ? sectionVersions.pedagogies
        : portfolio?.versions?.pedagogies ?? [];
    return sortAndNumberVersions(source, { idKey: "pedagogy_id" });
  }, [sectionVersions.pedagogies, portfolio?.versions?.pedagogies]);

  const versionsLessonPlans = useMemo(() => {
    const source =
      sectionVersions.lesson_plans.length > 0
        ? sectionVersions.lesson_plans
        : portfolio?.versions?.lesson_plans ?? [];
    return sortAndNumberVersions(source, { idKey: "lesson_plan_id" });
  }, [sectionVersions.lesson_plans, portfolio?.versions?.lesson_plans]);

  const versionsSyllabi = useMemo(() => {
    const source =
      sectionVersions.syllabi.length > 0
        ? sectionVersions.syllabi
        : portfolio?.versions?.syllabi ?? [];
    return sortAndNumberVersions(source, { idKey: "course_syllabus_id" });
  }, [sectionVersions.syllabi, portfolio?.versions?.syllabi]);

  const activeExt =
    sectionData.syllabus ?? portfolio?.active_extraction ?? null;
  const activeCopo = sectionData.copo ?? portfolio?.active_copo ?? null;
  const activePedagogy =
    sectionData.pedagogy ?? portfolio?.active_pedagogy ?? null;
  const activeLessonPlan =
    sectionData.lesson_plan ?? portfolio?.active_lesson_plan ?? null;

  const currentExt = selectedVersionData.syllabus ?? activeExt;
  const currentCopo = selectedVersionData.copo ?? activeCopo;
  const currentPedagogy = selectedVersionData.pedagogy ?? activePedagogy;
  const currentLessonPlan = selectedVersionData.lesson_plan ?? activeLessonPlan;

  const prioritizedExt = useMemo(
    () => pickPrioritizedVersion(versionsExtractions),
    [versionsExtractions],
  );
  const prioritizedCopo = useMemo(
    () => pickPrioritizedVersion(versionsCopo),
    [versionsCopo],
  );
  const prioritizedPedagogy = useMemo(
    () => pickPrioritizedVersion(versionsPedagogies),
    [versionsPedagogies],
  );
  const prioritizedLessonPlan = useMemo(
    () => pickPrioritizedVersion(versionsLessonPlans),
    [versionsLessonPlans],
  );

  useEffect(() => {
    if (!courseIdParam) return;
    if (
      activeTab === "copo" &&
      !currentCopo &&
      prioritizedCopo?.copo_id &&
      !sectionLoading.copo
    ) {
      Models.copo
        .get(prioritizedCopo.copo_id)
        .then((full: any) => {
          setSectionData((prev) => ({ ...prev, copo: full }));
        })
        .catch(console.error);
    } else if (
      activeTab === "syllabus" &&
      !currentExt &&
      prioritizedExt?.extractions_id &&
      !sectionLoading.syllabus
    ) {
      Models.syllabus
        .get_extraction(prioritizedExt.extractions_id)
        .then((full: any) => {
          setSectionData((prev) => ({ ...prev, syllabus: full }));
        })
        .catch(console.error);
    } else if (
      activeTab === "pedagogy" &&
      !currentPedagogy &&
      prioritizedPedagogy?.pedagogy_id &&
      !sectionLoading.pedagogy
    ) {
      Models.pedagogy
        .get(prioritizedPedagogy.pedagogy_id)
        .then((full: any) => {
          setSectionData((prev) => ({ ...prev, pedagogy: full }));
          if (
            full?.extractions_id &&
            (!currentExt || currentExt.extractions_id !== full.extractions_id)
          ) {
            Models.syllabus
              .get_extraction(full.extractions_id)
              .then((extFull: any) => {
                setSectionData((p) => ({ ...p, syllabus: extFull }));
              })
              .catch(console.error);
          }
        })
        .catch(console.error);
    } else if (
      activeTab === "lesson_plan" &&
      !currentLessonPlan &&
      prioritizedLessonPlan?.lesson_plan_id &&
      !sectionLoading.lesson_plan
    ) {
      Models.lession_plan
        .get(prioritizedLessonPlan.lesson_plan_id)
        .then((full: any) => {
          setSectionData((prev) => ({ ...prev, lesson_plan: full }));
        })
        .catch(console.error);
    }

    if (
      activeTab === "pedagogy" &&
      currentPedagogy?.extractions_id &&
      !currentExt?.units &&
      !sectionLoading.syllabus
    ) {
      Models.syllabus
        .get_extraction(currentPedagogy.extractions_id)
        .then((extFull: any) => {
          setSectionData((p) => ({ ...p, syllabus: extFull }));
        })
        .catch(console.error);
    }
  }, [
    activeTab,
    courseIdParam,
    currentCopo,
    prioritizedCopo,
    currentExt,
    prioritizedExt,
    currentPedagogy,
    prioritizedPedagogy,
    currentLessonPlan,
    prioritizedLessonPlan,
    sectionLoading,
  ]);

  const activeSyllabus = useMemo(() => {
    const activeMatch = versionsSyllabi.find((s: any) => Boolean(s.is_active));
    if (activeMatch) return activeMatch;
    if (currentExt?.course_syllabus_id) {
      const match = versionsSyllabi.find(
        (s: any) => s.course_syllabus_id === currentExt.course_syllabus_id,
      );
      if (match) return match;
    }
    if (portfolio?.active_syllabus) return portfolio.active_syllabus;
    if (versionsSyllabi.length > 0) return versionsSyllabi[0];
    return null;
  }, [versionsSyllabi, currentExt, portfolio]);

  const refreshCurrentVersion = async (
    tab: "syllabus" | "copo" | "pedagogy" | "lesson_plan",
    id?: number,
  ) => {
    try {
      if (tab === "syllabus") {
        const extId =
          id ??
          selectedVersionData.syllabus?.extractions_id ??
          currentExt?.extractions_id;
        if (extId) {
          const full = await Models.syllabus.get_extraction(extId);
          if (selectedVersionData.syllabus || isCoord) {
            setSelectedVersionData((prev) => ({ ...prev, syllabus: full }));
          }
          setSectionData((prev) => ({ ...prev, syllabus: full }));
        }
      } else if (tab === "copo") {
        const copoId =
          id ?? selectedVersionData.copo?.copo_id ?? currentCopo?.copo_id;
        if (copoId) {
          const full = await Models.copo.get(copoId);
          if (selectedVersionData.copo || isCoord) {
            setSelectedVersionData((prev) => ({ ...prev, copo: full }));
          }
          setSectionData((prev) => ({ ...prev, copo: full }));
        }
      } else if (tab === "pedagogy") {
        const pedId =
          id ??
          selectedVersionData.pedagogy?.pedagogy_id ??
          currentPedagogy?.pedagogy_id;
        if (pedId) {
          const full = await Models.pedagogy.get(pedId);
          if (selectedVersionData.pedagogy || isCoord) {
            setSelectedVersionData((prev) => ({ ...prev, pedagogy: full }));
          }
          setSectionData((prev) => ({ ...prev, pedagogy: full }));
        }
      } else if (tab === "lesson_plan") {
        const lpId =
          id ??
          selectedVersionData.lesson_plan?.lesson_plan_id ??
          currentLessonPlan?.lesson_plan_id;
        if (lpId) {
          const full = await Models.lession_plan.get(lpId);
          if (selectedVersionData.lesson_plan || isCoord) {
            setSelectedVersionData((prev) => ({ ...prev, lesson_plan: full }));
          }
          setSectionData((prev) => ({ ...prev, lesson_plan: full }));
        }
      }
    } catch (err) {
      console.error(`Failed to refresh version data for ${tab}:`, err);
    }
  };

  const loadSectionData = async (
    tab:
      | "dashboard"
      | "syllabus"
      | "copo"
      | "copso"
      | "pedagogy"
      | "lesson_plan"
      | "mcq_generation"
      | "co-attainment"
      | "report"
      | "cia"
      | "cia_analytics"
      | "mcq_viva",
    forceRefresh = false,
    coordOverride?: boolean,
    ignoreSelectedVersion = false,
  ) => {
    if (!courseIdParam) return;
    if (tab === "dashboard") return;
    if (
      tab === "copso" ||
      tab === "co-attainment" ||
      tab === "report" ||
      tab === "cia" ||
      tab === "cia_analytics" ||
      tab === "mcq_viva" ||
      tab === "mcq_generation"
    )
      return;

    const userIsCoord = coordOverride !== undefined ? coordOverride : isCoord;
    setSectionLoading((prev) => ({ ...prev, [tab]: true }));

    try {
      if (userIsCoord) {
        if (tab === "syllabus") {
          const [extractionsRes, syllabiRes]: [any, any] = await Promise.all([
            Models.syllabus.list_extractions({ course_id: courseIdParam }),
            Models.syllabus.list_syllabi({ course_id: courseIdParam }),
          ]);
          const rawExts = Array.isArray(extractionsRes) ? extractionsRes : [];
          const sortedExts = sortAndNumberVersions(rawExts, {
            idKey: "extractions_id",
          });
          setSectionVersions((prev) => ({
            ...prev,
            extractions: rawExts,
            syllabi: Array.isArray(syllabiRes) ? syllabiRes : [],
          }));

          const targetVer = !ignoreSelectedVersion && selectedVersionData.syllabus?.extractions_id
            ? sortedExts.find(
              (e: any) =>
                e.extractions_id ===
                selectedVersionData.syllabus.extractions_id,
            )
            : pickPrioritizedVersion(sortedExts);

          if (targetVer?.extractions_id) {
            try {
              const full = await Models.syllabus.get_extraction(
                targetVer.extractions_id,
              );
              if (!ignoreSelectedVersion && selectedVersionData.syllabus) {
                setSelectedVersionData((prev) => ({ ...prev, syllabus: full }));
              }
              setSectionData((prev) => ({ ...prev, syllabus: full }));
            } catch { }
          }
        } else if (tab === "copo") {
          const copoRes: any = await Models.copo.list({
            course_id: courseIdParam,
          });
          const rawCopos = Array.isArray(copoRes) ? copoRes : [];
          const sortedCopos = sortAndNumberVersions(rawCopos, {
            idKey: "copo_id",
          });
          setSectionVersions((prev) => ({
            ...prev,
            copo: rawCopos,
          }));

          const targetVer = !ignoreSelectedVersion && selectedVersionData.copo?.copo_id
            ? sortedCopos.find(
              (c: any) => c.copo_id === selectedVersionData.copo.copo_id,
            )
            : pickPrioritizedVersion(sortedCopos);

          if (targetVer?.copo_id) {
            try {
              const full = await Models.copo.get(targetVer.copo_id);
              if (!ignoreSelectedVersion && selectedVersionData.copo) {
                setSelectedVersionData((prev) => ({ ...prev, copo: full }));
              }
              setSectionData((prev) => ({ ...prev, copo: full }));
            } catch { }
          }
        } else if (tab === "pedagogy") {
          const [pedRes, extractionsRes]: [any, any] = await Promise.all([
            Models.pedagogy.list({ course_id: courseIdParam }),
            sectionVersions.extractions.length > 0
              ? Promise.resolve(sectionVersions.extractions)
              : Models.syllabus.list_extractions({ course_id: courseIdParam }),
          ]);
          const rawPeds = Array.isArray(pedRes) ? pedRes : [];
          const sortedPeds = sortAndNumberVersions(rawPeds, {
            idKey: "pedagogy_id",
          });
          setSectionVersions((prev) => ({
            ...prev,
            pedagogies: rawPeds,
            extractions: Array.isArray(extractionsRes) ? extractionsRes : [],
          }));

          const targetVer = !ignoreSelectedVersion && selectedVersionData.pedagogy?.pedagogy_id
            ? sortedPeds.find(
              (p: any) =>
                p.pedagogy_id === selectedVersionData.pedagogy.pedagogy_id,
            )
            : pickPrioritizedVersion(sortedPeds);

          if (targetVer?.pedagogy_id) {
            try {
              const full: any = await Models.pedagogy.get(
                targetVer.pedagogy_id,
              );
              if (!ignoreSelectedVersion && selectedVersionData.pedagogy) {
                setSelectedVersionData((prev) => ({ ...prev, pedagogy: full }));
              }
              setSectionData((prev) => ({ ...prev, pedagogy: full }));
              if (full?.extractions_id) {
                try {
                  const ext = await Models.syllabus.get_extraction(
                    full.extractions_id,
                  );
                  setSectionData((prev) => ({ ...prev, syllabus: ext }));
                } catch { }
              }
            } catch { }
          }
        } else if (tab === "lesson_plan") {
          const [lpRes, extractionsRes, pedRes]: [any, any, any] =
            await Promise.all([
              Models.lession_plan.list({ course_id: courseIdParam }),
              sectionVersions.extractions.length > 0
                ? Promise.resolve(sectionVersions.extractions)
                : Models.syllabus.list_extractions({
                  course_id: courseIdParam,
                }),
              sectionVersions.pedagogies.length > 0
                ? Promise.resolve(sectionVersions.pedagogies)
                : Models.pedagogy.list({ course_id: courseIdParam }),
            ]);
          const rawLps = Array.isArray(lpRes) ? lpRes : [];
          const sortedLps = sortAndNumberVersions(rawLps, {
            idKey: "lesson_plan_id",
          });
          setSectionVersions((prev) => ({
            ...prev,
            lesson_plans: rawLps,
            extractions: Array.isArray(extractionsRes) ? extractionsRes : [],
            pedagogies: Array.isArray(pedRes) ? pedRes : [],
          }));

          const targetVer = !ignoreSelectedVersion && selectedVersionData.lesson_plan?.lesson_plan_id
            ? sortedLps.find(
              (l: any) =>
                l.lesson_plan_id ===
                selectedVersionData.lesson_plan.lesson_plan_id,
            )
            : pickPrioritizedVersion(sortedLps);

          if (targetVer?.lesson_plan_id) {
            try {
              const full = await Models.lession_plan.get(
                targetVer.lesson_plan_id,
              );
              if (!ignoreSelectedVersion && selectedVersionData.lesson_plan) {
                setSelectedVersionData((prev) => ({
                  ...prev,
                  lesson_plan: full,
                }));
              }
              setSectionData((prev) => ({ ...prev, lesson_plan: full }));
              if (full?.extractions_id) {
                try {
                  const ext = await Models.syllabus.get_extraction(full.extractions_id);
                  setSectionData((prev) => ({ ...prev, syllabus: ext }));
                } catch { }
              }
            } catch { }
          }
        }
      } else {
        if (tab === "syllabus") {
          let act = null;
          try {
            act = await Models.syllabus.get_active_extraction(courseIdParam);
          } catch { }
          if (!act) {
            try {
              const extractionsRes: any =
                await Models.syllabus.list_extractions({
                  course_id: courseIdParam,
                });
              const sorted = sortAndNumberVersions(
                Array.isArray(extractionsRes) ? extractionsRes : [],
                { idKey: "extractions_id" },
              );
              const best = pickPrioritizedVersion(sorted);
              if (best?.extractions_id) {
                act = await Models.syllabus.get_extraction(best.extractions_id);
              }
            } catch { }
          }
          setSectionData((prev) => ({ ...prev, syllabus: act }));
        } else if (tab === "copo") {
          let act = null;
          try {
            act = await Models.copo.get_active(courseIdParam);
          } catch { }
          if (!act) {
            try {
              const copoRes: any = await Models.copo.list({
                course_id: courseIdParam,
              });
              const sorted = sortAndNumberVersions(
                Array.isArray(copoRes) ? copoRes : [],
                { idKey: "copo_id" },
              );
              const best = pickPrioritizedVersion(sorted);
              if (best?.copo_id) {
                act = await Models.copo.get(best.copo_id);
              }
            } catch { }
          }
          setSectionData((prev) => ({ ...prev, copo: act }));
        } else if (tab === "pedagogy") {
          let act = null;
          try {
            act = await Models.pedagogy.get_active(courseIdParam);
          } catch { }
          if (!act) {
            try {
              const pedRes: any = await Models.pedagogy.list({
                course_id: courseIdParam,
              });
              const sorted = sortAndNumberVersions(
                Array.isArray(pedRes) ? pedRes : [],
                { idKey: "pedagogy_id" },
              );
              const best = pickPrioritizedVersion(sorted);
              if (best?.pedagogy_id) {
                act = await Models.pedagogy.get(best.pedagogy_id);
              }
            } catch { }
          }
          setSectionData((prev) => ({ ...prev, pedagogy: act }));
          if (act?.extractions_id) {
            try {
              const ext = await Models.syllabus.get_extraction(
                act.extractions_id,
              );
              setSectionData((prev) => ({ ...prev, syllabus: ext }));
            } catch { }
          }
        } else if (tab === "lesson_plan") {
          let act = null;
          try {
            act = await Models.lession_plan.get_active(courseIdParam);
          } catch { }
          if (!act) {
            try {
              const lpRes: any = await Models.lession_plan.list({
                course_id: courseIdParam,
              });
              const sorted = sortAndNumberVersions(
                Array.isArray(lpRes) ? lpRes : [],
                { idKey: "lesson_plan_id" },
              );
              const best = pickPrioritizedVersion(sorted);
              if (best?.lesson_plan_id) {
                act = await Models.lession_plan.get(best.lesson_plan_id);
              }
            } catch { }
          }
          setSectionData((prev) => ({ ...prev, lesson_plan: act }));
        }
      }
    } catch (err: any) {
      console.error(`Failed to load section data for ${tab}:`, err);
    } finally {
      setSectionLoading((prev) => ({ ...prev, [tab]: false }));
    }
  };

  const fetchPortfolio = async (isManualRefresh = false) => {
    if (!courseIdParam) return;
    try {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const res: any = await Models.course.course_portfolio(courseIdParam);
      setPortfolio(res);

      let role = "";
      let uid: any = null;
      try {
        const uStr =
          typeof window !== "undefined" ? localStorage.getItem("user") : null;
        if (uStr) {
          const u = JSON.parse(uStr);
          role = String(u.role).toLowerCase();
          uid = u.id;
        }
        if (!role && typeof window !== "undefined") {
          const r = localStorage.getItem("role");
          if (r) role = r.toLowerCase();
          else {
            const g = localStorage.getItem("group");
            if (g) role = g.toLowerCase();
          }
        }
      } catch { }

      const userIsCoord = Boolean(
        res?.permissions?.is_coordinator ||
        res?.permissions?.can_edit ||
        role.includes("coordinator") ||
        role === "admin" ||
        role === "super_admin" ||
        (uid && res?.course && res.course.coordinator_id === uid),
      );
      loadSectionData(activeTab, true, userIsCoord);
    } catch (err: any) {
      console.error("Failed to load course portfolio:", err);
      setError(getErrorMessage(err, "Failed to load course portfolio"));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPortfolio();
  }, [courseIdParam]);

  useEffect(() => {
    if (courseIdParam && portfolio) {
      loadSectionData(activeTab);
    }
  }, [activeTab]);

  const isBusyState = (state?: string) =>
    state === "redis_queued" ||
    state === "sent_to_llm" ||
    state === "processing";

  const isExtractionBusy = Boolean(
    versionsExtractions.some((e: any) => isBusyState(e.current_state)),
  );
  const isCopoBusy = Boolean(
    versionsCopo.some((c: any) => isBusyState(c.current_state)),
  );
  const isPedagogyBusy = Boolean(
    versionsPedagogies.some((p: any) => isBusyState(p.current_state)),
  );
  const isLessonPlanBusy = Boolean(
    versionsLessonPlans.some((l: any) => isBusyState(l.current_state)),
  );

  const [showGenerateCopoModal, setShowGenerateCopoModal] =
    useState<boolean>(false);
  const [selectedExtractionForCopo, setSelectedExtractionForCopo] = useState<
    number | null
  >(null);

  const [showGeneratePedagogyModal, setShowGeneratePedagogyModal] =
    useState<boolean>(false);
  const [selectedExtractionForPedagogy, setSelectedExtractionForPedagogy] =
    useState<number | null>(null);

  const [showGenerateLessonPlanModal, setShowGenerateLessonPlanModal] =
    useState<boolean>(false);
  const [selectedExtractionForLp, setSelectedExtractionForLp] = useState<
    number | null
  >(null);
  const [selectedPedagogyForLp, setSelectedPedagogyForLp] = useState<
    number | null
  >(null);
  const [lpTargetHours, setLpTargetHours] = useState<number>(45);

  const [copoEditingCell, setCopoEditingCell] = useState<any | null>(null);
  const [copoDirtyCells, setCopoDirtyCells] = useState<
    Record<number, { matrix_value: number; justification?: string }>
  >({});
  const [savingCopoDelta, setSavingCopoDelta] = useState<boolean>(false);

  const [editingPedagogyTopicId, setEditingPedagogyTopicId] = useState<
    number | null
  >(null);
  const [pedagogyDraft, setPedagogyDraft] = useState<{
    bloom_level_1?: string;
    pedagogy_suggested_1?: string;
    description_1?: string;
    methodology_1?: string;
    bloom_level_2?: string;
    pedagogy_suggested_2?: string;
    description_2?: string;
    methodology_2?: string;
    bloom_level_3?: string;
    pedagogy_suggested_3?: string;
    description_3?: string;
    methodology_3?: string;
  }>({});
  const [savingPedagogyTopic, setSavingPedagogyTopic] =
    useState<boolean>(false);

  const [editingLpSlotId, setEditingLpSlotId] = useState<number | null>(null);
  const [lpSlotDraft, setLpSlotDraft] = useState<{
    time_allocated?: number;
    bloom_level?: string;
    suggested_activity?: string;
  }>({});
  const [savingLpSlot, setSavingLpSlot] = useState<boolean>(false);

  const [editingLpSubtopicSlotId, setEditingLpSubtopicSlotId] = useState<
    number | null
  >(null);
  const [lpSubtopicSlotDraft, setLpSubtopicSlotDraft] = useState<{
    time_allocated?: number;
    bloom_level?: string;
    suggested_activity?: string;
  }>({});
  const [savingLpSubtopicSlot, setSavingLpSubtopicSlot] =
    useState<boolean>(false);

  const [splitScreenView, setSplitScreenView] = useState<boolean>(false);
  const isSplitViewAllowed =
    activeTab !== "dashboard" && activeTab !== "cia" && activeTab !== "cia_analytics";
  const [documentBlobUrl, setDocumentBlobUrl] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(false);

  useEffect(() => {
    if (!isSplitViewAllowed && splitScreenView) {
      setSplitScreenView(false);
    }
  }, [isSplitViewAllowed, splitScreenView]);

  useEffect(() => {
    if (!splitScreenView || !isSplitViewAllowed) return;
    const sylId = activeSyllabus?.course_syllabus_id;
    if (!sylId) {
      setDocumentBlobUrl(null);
      return;
    }

    let isMounted = true;
    setLoadingDoc(true);

    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : "";
    const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
    const directFileUrl = `${BACKEND_URL}course/syllabi/${sylId}/file${tokenParam}`;

    Models.syllabus
      .getFileBlob(sylId)
      .then((blob: any) => {
        if (!isMounted) return;
        if (blob instanceof Blob && blob.size > 0) {
          const pdfBlob =
            blob.type === "application/pdf"
              ? blob
              : new Blob([blob], { type: "application/pdf" });
          const url = URL.createObjectURL(pdfBlob);
          setDocumentBlobUrl(url);
        } else {
          setDocumentBlobUrl(directFileUrl);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setDocumentBlobUrl(directFileUrl);
      })
      .finally(() => {
        if (isMounted) setLoadingDoc(false);
      });

    return () => {
      isMounted = false;
    };
  }, [splitScreenView, activeSyllabus?.course_syllabus_id]);

  const handleDownloadSyllabus = async () => {
    const sylId = activeSyllabus?.course_syllabus_id;
    if (!sylId) {
      Failure("No syllabus file available to download.");
      return;
    }
    const filename =
      activeSyllabus?.original_filename ?? `syllabus_${sylId}.pdf`;
    try {
      const blob: any = await Models.syllabus.getFileBlob(sylId);
      if (blob instanceof Blob && blob.size > 0) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        return;
      }
    } catch { }
    const token =
      typeof window !== "undefined" ? localStorage.getItem("token") : "";
    const tokenParam = token ? `?token=${encodeURIComponent(token)}` : "";
    window.open(
      `${BACKEND_URL}course/syllabi/${sylId}/file${tokenParam}`,
      "_blank",
    );
  };

  const handleUploadSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isExtractionBusy) {
      Failure(
        "An extraction job is already in progress for this course. Please wait for it to complete.",
      );
      return;
    }
    if (!uploadFile || !courseIdParam) return;
    try {
      setUploading(true);
      const formData = new FormData();
      formData.append("course_id", String(courseIdParam));
      formData.append("file", uploadFile);

      const res: any = await Models.syllabus.upload(formData);
      Success("Syllabus document uploaded! AI Extraction has been queued.");
      setShowUploadModal(false);
      setUploadFile(null);
      setJobNotice(
        "A syllabus extraction job has been queued. When processing completes, please click the Refresh button above to load the extracted curriculum.",
      );
      if (res?.extractions_id) {
        setSelectedVersionData((prev) => ({ ...prev, syllabus: res }));
      }
      fetchPortfolio(true);
      loadSectionData("syllabus", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to upload syllabus document"));
    } finally {
      setUploading(false);
    }
  };

  const handleApproveExtraction = async (specificId?: number) => {
    const targetId = specificId ?? currentExt?.extractions_id;
    if (!targetId) return;
    try {
      setActionLoading(`approve_syllabus_${targetId}`);
      await Models.syllabus.extraction_approve(targetId);
      Success("Curriculum extraction approved successfully!");
      fetchPortfolio(true);
      loadSectionData("syllabus", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to approve extraction"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivateExtraction = async (specificId?: number) => {
    const targetId = specificId ?? currentExt?.extractions_id;
    if (!targetId) return;
    try {
      setActionLoading(`activate_syllabus_${targetId}`);
      await Models.syllabus.extraction_activate(targetId);
      Success("Extraction activated as current version!");
      setSelectedVersionData((prev) => ({ ...prev, syllabus: undefined }));
      fetchPortfolio(true);
      loadSectionData("syllabus", true, undefined, targetId);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to activate extraction"));
    } finally {
      setActionLoading(null);
    }
  };

  const openGenerateCopoModal = () => {
    if (isCopoBusy) {
      Failure("A CO-PO generation job is already in progress for this course.");
      return;
    }
    const approvedExts = versionsExtractions.filter((e: any) =>
      Boolean(e.is_approved),
    );
    if (approvedExts.length === 0) {
      Failure(
        "No approved extraction found. Please approve an extraction version first.",
      );
      return;
    }
    setSelectedExtractionForCopo(approvedExts[0].extractions_id);
    setShowGenerateCopoModal(true);
  };

  const handleConfirmGenerateCopo = async () => {
    if (isCopoBusy) {
      Failure("A CO-PO generation job is already in progress for this course.");
      return;
    }
    if (!selectedExtractionForCopo) return;
    try {
      setActionLoading("generate_copo");
      const res: any = await Models.copo.generate({
        extractions_id: selectedExtractionForCopo,
      });
      Success("CO-PO mapping generation queued!");
      setShowGenerateCopoModal(false);
      setJobNotice(
        "CO-PO mapping generation is queued. When completed, click the Refresh button to load the generated matrix.",
      );
      if (res?.copo_id) {
        setSelectedVersionData((prev) => ({ ...prev, copo: res }));
      }
      fetchPortfolio(true);
      loadSectionData("copo", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to trigger CO-PO generation"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleApproveCopo = async (specificId?: number) => {
    const targetId = specificId ?? currentCopo?.copo_id;
    if (!targetId) return;
    try {
      setActionLoading(`approve_copo_${targetId}`);
      await Models.copo.approve(targetId);
      Success("CO-PO mapping approved!");
      fetchPortfolio(true);
      loadSectionData("copo", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to approve CO-PO mapping"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivateCopo = async (specificId?: number) => {
    const targetId = specificId ?? currentCopo?.copo_id;
    if (!targetId) return;
    try {
      setActionLoading(`activate_copo_${targetId}`);
      await Models.copo.activate(targetId);
      Success("CO-PO mapping activated as current version!");
      setSelectedVersionData((prev) => ({ ...prev, copo: undefined }));
      fetchPortfolio(true);
      loadSectionData("copo", true, undefined, targetId);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to activate CO-PO mapping"));
    } finally {
      setActionLoading(null);
    }
  };

  const openGeneratePedagogyModal = () => {
    if (isPedagogyBusy) {
      Failure(
        "A pedagogy suggestion generation job is already in progress for this course.",
      );
      return;
    }
    const approvedExts = versionsExtractions.filter((e: any) =>
      Boolean(e.is_approved),
    );
    if (approvedExts.length === 0) {
      Failure(
        "No approved extraction found. Please approve an extraction version first.",
      );
      return;
    }
    setSelectedExtractionForPedagogy(approvedExts[0].extractions_id);
    setShowGeneratePedagogyModal(true);
  };

  const handleConfirmGeneratePedagogy = async () => {
    if (isPedagogyBusy) {
      Failure(
        "A pedagogy suggestion generation job is already in progress for this course.",
      );
      return;
    }
    if (!selectedExtractionForPedagogy) return;
    try {
      setActionLoading("generate_pedagogy");
      const res: any = await Models.pedagogy.generate({
        extractions_id: selectedExtractionForPedagogy,
      });
      Success("Pedagogy suggestions generation queued!");
      setShowGeneratePedagogyModal(false);
      setJobNotice(
        "Pedagogy generation is queued. When completed, click the Refresh button to load the new teaching strategies.",
      );
      if (res?.pedagogy_id) {
        setSelectedVersionData((prev) => ({ ...prev, pedagogy: res }));
      }
      fetchPortfolio(true);
      loadSectionData("pedagogy", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to trigger pedagogy generation"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleApprovePedagogy = async (specificId?: number) => {
    const targetId = specificId ?? currentPedagogy?.pedagogy_id;
    if (!targetId) return;
    try {
      setActionLoading(`approve_pedagogy_${targetId}`);
      await Models.pedagogy.approve(targetId);
      Success("Pedagogy suggestions approved!");
      fetchPortfolio(true);
      loadSectionData("pedagogy", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to approve pedagogy"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivatePedagogy = async (specificId?: number) => {
    const targetId = specificId ?? currentPedagogy?.pedagogy_id;
    if (!targetId) return;
    try {
      setActionLoading(`activate_pedagogy_${targetId}`);
      await Models.pedagogy.activate(targetId);
      Success("Pedagogy suggestions activated as current version!");
      setSelectedVersionData((prev) => ({ ...prev, pedagogy: undefined }));
      fetchPortfolio(true);
      loadSectionData("pedagogy", true, undefined, targetId);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to activate pedagogy"));
    } finally {
      setActionLoading(null);
    }
  };

  const openGenerateLessonPlanModal = () => {
    if (isLessonPlanBusy) {
      Failure(
        "A lesson plan generation job is already in progress for this course.",
      );
      return;
    }
    const approvedExts = versionsExtractions.filter((e: any) =>
      Boolean(e.is_approved),
    );
    if (approvedExts.length === 0) {
      Failure(
        "No approved extraction found. Please approve an extraction version first.",
      );
      return;
    }
    setSelectedExtractionForLp(approvedExts[0].extractions_id);
    const approvedPeds = versionsPedagogies.filter((p: any) =>
      Boolean(p.is_approved),
    );
    setSelectedPedagogyForLp(
      approvedPeds.length > 0 ? approvedPeds[0].pedagogy_id : null,
    );
    setLpTargetHours(currentExt?.total_theory_hours ?? 45);
    setShowGenerateLessonPlanModal(true);
  };

  const handleConfirmGenerateLessonPlan = async () => {
    if (isLessonPlanBusy) {
      Failure(
        "A lesson plan generation job is already in progress for this course.",
      );
      return;
    }
    if (!selectedExtractionForLp) return;
    try {
      setActionLoading("generate_lp");
      const res: any = await Models.lession_plan.generate({
        extractions_id: selectedExtractionForLp,
        pedagogy_id: selectedPedagogyForLp ?? undefined,
        target_total_hours: Number(lpTargetHours) || 45,
      });
      Success("Lesson plan generation queued!");
      setShowGenerateLessonPlanModal(false);
      setJobNotice(
        "Lesson plan schedule generation is queued. When completed, click the Refresh button to load the hourly timeline.",
      );
      if (res?.lesson_plan_id) {
        setSelectedVersionData((prev) => ({ ...prev, lesson_plan: res }));
      }
      fetchPortfolio(true);
      loadSectionData("lesson_plan", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to trigger lesson plan generation"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleApproveLessonPlan = async (specificId?: number) => {
    const targetId = specificId ?? currentLessonPlan?.lesson_plan_id;
    if (!targetId) return;
    try {
      setActionLoading(`approve_lesson_plan_${targetId}`);
      await Models.lession_plan.approve(targetId);
      Success("Lesson plan approved!");
      fetchPortfolio(true);
      loadSectionData("lesson_plan", true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to approve lesson plan"));
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivateLessonPlan = async (specificId?: number) => {
    const targetId = specificId ?? currentLessonPlan?.lesson_plan_id;
    if (!targetId) return;
    try {
      setActionLoading(`activate_lesson_plan_${targetId}`);
      await Models.lession_plan.activate(targetId);
      Success("Lesson plan activated as current version!");
      setSelectedVersionData((prev) => ({ ...prev, lesson_plan: undefined }));
      fetchPortfolio(true);
      loadSectionData("lesson_plan", true, undefined, targetId);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to activate lesson plan"));
    } finally {
      setActionLoading(null);
    }
  };

  const [isGeneratingMCQ, setIsGeneratingMCQ] = useState<boolean>(false);
  const [mcqGenByUserCourse, setMcqGenByUserCourse] = useState<
    Record<
      string,
      {
        status: "idle" | "generating" | "completed" | "failed";
        jobId?: string;
        error?: string | null;
        totalQuestions?: number;
      }
    >
  >({});
  const mcqUserCourseKey = `${currentUser?.id || "anon"}:${String(course?.course_id ?? courseIdParam ?? "none")}`;
  const currentMcqGen = mcqGenByUserCourse[mcqUserCourseKey] || {
    status: "idle" as const,
    error: null,
  };
  const mcqPollRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const formatMcqUserError = (err: any, fallback = "an unexpected error during MCQ generation"): string => {
    const raw = getErrorMessage(err, "");
    const msg = String(raw || "").trim();
    if (!msg) return `Failed due to ${fallback}`;
    if (isLimitExhaustion(err) || isLimitExhaustion(msg) || /limit|quota|429|402/i.test(msg)) {
      return msg.toLowerCase().includes("limit") ? msg : `Generation limit reached: ${msg}`;
    }
    if (/already in progress/i.test(msg)) {
      return msg;
    }
    if (/^failed due to/i.test(msg) || /^generation limit/i.test(msg)) {
      return msg;
    }
    return `Failed due to ${msg}`;
  };

  const startMcqJobPolling = (
    jobId: string,
    userCourseKey: string,
    totalQuestions?: number,
  ) => {
    if (mcqPollRef.current) {
      clearInterval(mcqPollRef.current);
      mcqPollRef.current = null;
    }
    let attempts = 0;
    const maxAttempts = 80;
    mcqPollRef.current = setInterval(async () => {
      attempts++;
      try {
        const statusRes: any = await Models.mcq.get_job_status(jobId);
        const st = String(statusRes?.status || "").toLowerCase();
        if (st === "completed" || st === "complete" || st === "success") {
          if (mcqPollRef.current) {
            clearInterval(mcqPollRef.current);
            mcqPollRef.current = null;
          }
          setIsGeneratingMCQ(false);
          const count =
            statusRes?.data?.questions?.length ||
            totalQuestions ||
            0;
          setMcqGenByUserCourse((prev) => ({
            ...prev,
            [userCourseKey]: {
              status: "completed",
              jobId,
              error: null,
              totalQuestions: count || undefined,
            },
          }));
          Success(
            count > 0
              ? `AI Generated ${count} questions successfully!`
              : "MCQ generation completed successfully!",
          );
        } else if (st === "failed" || st === "failure" || st === "error") {
          if (mcqPollRef.current) {
            clearInterval(mcqPollRef.current);
            mcqPollRef.current = null;
          }
          setIsGeneratingMCQ(false);
          const rawDetail =
            statusRes?.error ||
            statusRes?.detail ||
            statusRes?.message ||
            "the AI worker could not complete the request";
          const friendlyErr = formatMcqUserError(rawDetail);
          setMcqGenByUserCourse((prev) => ({
            ...prev,
            [userCourseKey]: {
              status: "failed",
              jobId,
              error: friendlyErr,
              totalQuestions,
            },
          }));
          if (isLimitExhaustion(statusRes) || isLimitExhaustion(rawDetail)) {
            showLimitExhaustedModal(friendlyErr);
            Failure(friendlyErr);
          } else {
            Failure(friendlyErr);
          }
        } else if (attempts >= maxAttempts) {
          if (mcqPollRef.current) {
            clearInterval(mcqPollRef.current);
            mcqPollRef.current = null;
          }
          setIsGeneratingMCQ(false);
          const timeoutErr = "Failed due to generation taking longer than expected. Please check back shortly.";
          setMcqGenByUserCourse((prev) => ({
            ...prev,
            [userCourseKey]: {
              status: "failed",
              jobId,
              error: timeoutErr,
              totalQuestions,
            },
          }));
          Failure(timeoutErr);
        }
      } catch (pollErr: any) {
        if (attempts >= maxAttempts) {
          if (mcqPollRef.current) {
            clearInterval(mcqPollRef.current);
            mcqPollRef.current = null;
          }
          setIsGeneratingMCQ(false);
          const errText = formatMcqUserError(pollErr, "unable to verify generation status");
          setMcqGenByUserCourse((prev) => ({
            ...prev,
            [userCourseKey]: {
              status: "failed",
              jobId,
              error: errText,
              totalQuestions,
            },
          }));
          Failure(errText);
        }
      }
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (mcqPollRef.current) {
        clearInterval(mcqPollRef.current);
        mcqPollRef.current = null;
      }
    };
  }, []);
  const [mcqHierarchyUnits, setMcqHierarchyUnits] = useState<
    HierarchyUnitItem[]
  >([]);
  const [loadingHierarchyUnits, setLoadingHierarchyUnits] =
    useState<boolean>(false);

  const fetchTopicHierarchyUnits = async (courseId: string | number) => {
    if (!courseId) return;
    try {
      setLoadingHierarchyUnits(true);
      const portRes: any = await Models.course
        .course_portfolio(courseId)
        .catch((err: any) => {
          console.warn("Course portfolio fetch error:", err);
          return null;
        });

      let rawUnits: any[] = [];
      if (portRes?.active_extraction?.units) {
        rawUnits = portRes.active_extraction.units;
      } else if (portRes?.active_syllabus?.units) {
        rawUnits = portRes.active_syllabus.units;
      } else if (currentExt?.units) {
        rawUnits = currentExt.units;
      } else {
        const unitsRes: any = await Models.syllabus
          .get_units(courseId, { topic_status: "approved" })
          .catch(() => null);
        rawUnits = Array.isArray(unitsRes) ? unitsRes : [];
      }

      if (Array.isArray(rawUnits) && rawUnits.length > 0) {
        const mapped: HierarchyUnitItem[] = rawUnits.map(
          (u: any, uIdx: number) => ({
            unit_number: Number(u.unit_number) || uIdx + 1,
            unit_title: u.unit_title || `Unit ${uIdx + 1}`,
            topics: (u.topics || []).map((t: any, tIdx: number) => {
              const topicTitle =
                typeof t === "string" ? t : t.topic_name || `Topic ${tIdx + 1}`;
              const topicCode =
                typeof t === "object" && t.topic_code
                  ? String(t.topic_code)
                  : `${uIdx + 1}.${tIdx + 1}`;
              const rawSub =
                typeof t === "object" && Array.isArray(t.subtopics)
                  ? t.subtopics
                  : [];
              return {
                id: topicCode,
                code: topicCode,
                title: topicTitle,
                subtopics: rawSub.map((st: any, sIdx: number) => ({
                  id:
                    typeof st === "object" && st.subtopic_code
                      ? String(st.subtopic_code)
                      : `${topicCode}.${sIdx + 1}`,
                  code:
                    typeof st === "object" && st.subtopic_code
                      ? String(st.subtopic_code)
                      : `${topicCode}.${sIdx + 1}`,
                  title:
                    typeof st === "string"
                      ? st
                      : st.subtopic_name || `Subtopic ${sIdx + 1}`,
                })),
              };
            }),
          }),
        );
        setMcqHierarchyUnits(mapped);
      } else {
        setMcqHierarchyUnits([]);
      }
    } catch (err) {
      console.error("Failed to load topic hierarchy units:", err);
      setMcqHierarchyUnits([]);
    } finally {
      setLoadingHierarchyUnits(false);
    }
  };

  useEffect(() => {
    if (activeTab === "mcq_generation" && courseIdParam) {
      fetchTopicHierarchyUnits(courseIdParam);
      Models.mcq
        .get_active_job(courseIdParam)
        .then((res: any) => {
          const st = String(res?.status || "idle").toLowerCase();
          if (st === "generating" && res?.job_id) {
            setIsGeneratingMCQ(true);
            setMcqGenByUserCourse((prev) => ({
              ...prev,
              [mcqUserCourseKey]: {
                status: "generating",
                jobId: res.job_id,
                error: null,
                totalQuestions: res.question_count,
              },
            }));
            startMcqJobPolling(res.job_id, mcqUserCourseKey, res.question_count);
          } else if (st === "completed") {
            setMcqGenByUserCourse((prev) => ({
              ...prev,
              [mcqUserCourseKey]: {
                status: "completed",
                jobId: res.job_id,
                error: null,
                totalQuestions: res.question_count,
              },
            }));
          } else if (st === "failed") {
            setMcqGenByUserCourse((prev) => ({
              ...prev,
              [mcqUserCourseKey]: {
                status: "failed",
                jobId: res.job_id,
                error: formatMcqUserError(res.error || res.detail),
                totalQuestions: res.question_count,
              },
            }));
          }
        })
        .catch(() => {});
    }
  }, [activeTab, courseIdParam, mcqUserCourseKey]);

  const handleSimplifiedMCQGenerate = async (genData: {
    selectedUnits: HierarchyUnitItem[];
    bloomCounts: Record<string, number>;
    totalQuestions: number;
    activePresetId: string | null;
    activePresetDescription: string;
    includeExplanation: boolean;
    shuffleOptions: boolean;
    enableBreakdown?: boolean;
    difficultyBreakdown?: Record<
      string,
      { easy: number; medium: number; hard: number }
    >;
  }) => {
    if (!isCoord) {
      Failure(
        "Permission Denied: Only Course Coordinators can generate new MCQ questions.",
      );
      return;
    }
    if (isGeneratingMCQ || currentMcqGen.status === "generating") {
      Failure(
        "An MCQ generation is already in progress for this course. Please wait until it finishes.",
      );
      return;
    }
    try {
      setIsGeneratingMCQ(true);
      setMcqGenByUserCourse((prev) => ({
        ...prev,
        [mcqUserCourseKey]: {
          status: "generating",
          error: null,
          totalQuestions: genData.totalQuestions,
        },
      }));
      const unitsPayload = genData.selectedUnits.map((u) => ({
        unit_number: u.unit_number,
        unit_title: u.unit_title,
        topics: u.topics.map((t) => ({
          topic_id: t.code,
          topic_name: t.title,
          subtopics: (t.subtopics || []).map((st) => ({
            subtopic_id: st.code,
            subtopic_name: st.title,
          })),
        })),
      }));

      const courseIdForPayload = String(course?.course_id ?? courseIdParam);

      const payload: any = {
        syllabus: {
          course_id: courseIdForPayload,
          units: unitsPayload,
        },
        question_count: genData.totalQuestions,
        type: "mcq",
        language: "en",
        include_explanation: genData.includeExplanation,
        shuffle_options: genData.shuffleOptions,
      };

      if (genData.enableBreakdown && genData.difficultyBreakdown) {
        payload.distribution_mode = "knowledge_and_difficulty";
        const diffBreakdown: any = {};
        ["K1", "K2", "K3", "K4", "K5", "K6"].forEach((k) => {
          const bd = genData.difficultyBreakdown?.[k] ?? {
            easy: 0,
            medium: 0,
            hard: 0,
          };
          diffBreakdown[k] = {
            easy: Number(bd.easy) || 0,
            medium: Number(bd.medium) || 0,
            hard: Number(bd.hard) || 0,
          };
        });
        payload.knowledge_difficulty_breakdown = diffBreakdown;
        payload.knowledge_level_breakdown = null;
      } else {
        payload.distribution_mode = "knowledge_level";
        payload.knowledge_level_breakdown = genData.bloomCounts;
        payload.knowledge_difficulty_breakdown = null;
      }

      if (genData.activePresetDescription) {
        payload.description = genData.activePresetDescription;
      }

      let apiError: any = null;
      const res: any = await Models.mcq.generate(payload).catch((err: any) => {
        console.error("MCQ Generate API Error:", err);
        apiError = err;
        return null;
      });

      if (apiError) {
        setIsGeneratingMCQ(false);
        const friendlyErr = formatMcqUserError(apiError, "unable to start MCQ generation");
        setMcqGenByUserCourse((prev) => ({
          ...prev,
          [mcqUserCourseKey]: {
            status: "failed",
            error: friendlyErr,
            totalQuestions: genData.totalQuestions,
          },
        }));
        if (isLimitExhaustion(apiError)) {
          showLimitExhaustedModal(friendlyErr);
        }
        Failure(friendlyErr);
        return;
      }

      const jobId = res?.job_id;
      if (jobId) {
        setMcqGenByUserCourse((prev) => ({
          ...prev,
          [mcqUserCourseKey]: {
            status: "generating",
            jobId,
            error: null,
            totalQuestions: genData.totalQuestions,
          },
        }));
        Success(
          "MCQ generation started! Questions are being generated in the background.",
        );
        startMcqJobPolling(jobId, mcqUserCourseKey, genData.totalQuestions);
      } else {
        setIsGeneratingMCQ(false);
        const queueErr = "Failed due to server not returning a valid generation job ID.";
        setMcqGenByUserCourse((prev) => ({
          ...prev,
          [mcqUserCourseKey]: {
            status: "failed",
            error: queueErr,
            totalQuestions: genData.totalQuestions,
          },
        }));
        Failure(queueErr);
      }
    } catch (err: any) {
      console.error("MCQ Generate error:", err);
      setIsGeneratingMCQ(false);
      const friendlyErr = formatMcqUserError(err, "an unexpected error during generation");
      setMcqGenByUserCourse((prev) => ({
        ...prev,
        [mcqUserCourseKey]: {
          status: "failed",
          error: friendlyErr,
          totalQuestions: genData.totalQuestions,
        },
      }));
      Failure(friendlyErr);
    }
  };

  const handleSelectVersionCard = async (
    tabType: "syllabus" | "copo" | "pedagogy" | "lesson_plan",
    versionItem: any,
    idKey: string,
  ) => {
    const itemId = versionItem[idKey];
    if (!itemId) return;
    try {
      setLoadingVersionDetail(true);
      if (tabType === "syllabus") {
        const full = await Models.syllabus.get_extraction(itemId);
        setSelectedVersionData((prev) => ({ ...prev, syllabus: full }));
        setSectionData((prev) => ({ ...prev, syllabus: full }));
      } else if (tabType === "copo") {
        const full = await Models.copo.get(itemId);
        setSelectedVersionData((prev) => ({ ...prev, copo: full }));
        setSectionData((prev) => ({ ...prev, copo: full }));
      } else if (tabType === "pedagogy") {
        const full: any = await Models.pedagogy.get(itemId);
        setSelectedVersionData((prev) => ({ ...prev, pedagogy: full }));
        setSectionData((prev) => ({ ...prev, pedagogy: full }));
        if (full?.extractions_id) {
          try {
            const ext = await Models.syllabus.get_extraction(full.extractions_id);
            setSectionData((prev) => ({ ...prev, syllabus: ext }));
          } catch { }
        }
      } else if (tabType === "lesson_plan") {
        const full: any = await Models.lession_plan.get(itemId);
        setSelectedVersionData((prev) => ({ ...prev, lesson_plan: full }));
        setSectionData((prev) => ({ ...prev, lesson_plan: full }));
        if (full?.extractions_id) {
          try {
            const ext = await Models.syllabus.get_extraction(full.extractions_id);
            setSectionData((prev) => ({ ...prev, syllabus: ext }));
          } catch { }
        }
      }
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to load version details"));
    } finally {
      setLoadingVersionDetail(false);
    }
  };

  const renderGenerationLoadingScreen = (
    stageName: string,
    state: string,
    versionNumber?: number | string,
  ) => {
    const isProcessing = state === "sent_to_llm" || state === "processing";

    return (
      <div className="my-2 flex flex-col items-center justify-center rounded-2xl border border-indigo-200/80 bg-gradient-to-b from-indigo-50/70 via-white to-indigo-50/30 p-5 text-center shadow-sm dark:border-indigo-900/50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-indigo-950/20">
        <div className="relative mb-3 flex h-11 w-11 items-center justify-center">
          <div className="absolute inset-0 animate-ping rounded-full bg-indigo-400/20 dark:bg-indigo-500/20" />
          <div className="btn-bg relative flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-md shadow-indigo-500/25">
            {isProcessing ? (
              <Sparkles className="h-5 w-5 animate-pulse text-amber-300" />
            ) : (
              <Clock className="h-5 w-5 text-white" />
            )}
          </div>
        </div>

        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-[11px] font-semibold dark:border-slate-800 dark:bg-slate-800">
          {isProcessing ? (
            <span className="inline-flex items-center gap-1 text-purple-700 dark:text-purple-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-purple-400 opacity-75"></span>
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-purple-500"></span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wide">
                Processing (Sent to LLM)
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-500"></span>
              <span className="text-[10px] font-bold uppercase tracking-wide">
                Queued
              </span>
            </span>
          )}
        </div>

        <h3 className="section-ti">
          {stageName} {versionNumber ? `(v${versionNumber})` : ""} Generation in
          Progress
        </h3>

        <div className="mt-2 max-w-md space-y-1.5">
          <p className="section-mini-cap">
            {isProcessing
              ? "The AI worker has picked up this job and is actively querying the LLM to synthesize curriculum data."
              : "This generation job is currently waiting in the processing queue."}
          </p>

          <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-2 text-center text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-200">
              <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>Please check back in ~2 minutes</span>
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              fetchPortfolio(true);
              loadSectionData(activeTab, true);
            }}
            disabled={refreshing}
            className="ui-btn-primary-sm"
          >
            <RefreshCw
              className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>{refreshing ? "Checking..." : "Refresh to Load Data"}</span>
          </button>
        </div>
      </div>
    );
  };

  const renderVersionCards = (
    tabType: "syllabus" | "copo" | "pedagogy" | "lesson_plan",
    options?: { hideBar?: boolean },
  ) => {
    if (!isCoord) return null;

    let versionsList: any[] = [];
    let idKey = "";
    let approveFn: ((id: any) => Promise<void>) | null = null;
    let activateFn: ((id: any) => Promise<void>) | null = null;
    let approveLoadingPrefix = "";
    let activateLoadingPrefix = "";

    if (tabType === "syllabus") {
      versionsList = versionsExtractions;
      idKey = "extractions_id";
      approveFn = handleApproveExtraction;
      activateFn = handleActivateExtraction;
      approveLoadingPrefix = "approve_syllabus_";
      activateLoadingPrefix = "activate_syllabus_";
    } else if (tabType === "copo") {
      versionsList = versionsCopo;
      idKey = "copo_id";
      approveFn = handleApproveCopo;
      activateFn = handleActivateCopo;
      approveLoadingPrefix = "approve_copo_";
      activateLoadingPrefix = "activate_copo_";
    } else if (tabType === "pedagogy") {
      versionsList = versionsPedagogies;
      idKey = "pedagogy_id";
      approveFn = handleApprovePedagogy;
      activateFn = handleActivatePedagogy;
      approveLoadingPrefix = "approve_pedagogy_";
      activateLoadingPrefix = "activate_pedagogy_";
    } else if (tabType === "lesson_plan") {
      versionsList = versionsLessonPlans;
      idKey = "lesson_plan_id";
      approveFn = handleApproveLessonPlan;
      activateFn = handleActivateLessonPlan;
      approveLoadingPrefix = "approve_lesson_plan_";
      activateLoadingPrefix = "activate_lesson_plan_";
    }

    if (versionsList.length === 0) return null;

    const selectedVer = selectedVersionData[tabType];
    const isExpanded = Boolean(expandedVersionHistory[tabType]);
    const activeVer = versionsList.find((v: any) => Boolean(v.is_active));
    const prioritizedVer = pickPrioritizedVersion(versionsList);
    const currentItemId = selectedVer
      ? selectedVer[idKey]
      : activeVer
        ? activeVer[idKey]
        : prioritizedVer?.[idKey] || versionsList[0]?.[idKey];
    const currentItem =
      versionsList.find((v: any) => v[idKey] === currentItemId) ||
      activeVer ||
      prioritizedVer ||
      versionsList[0];
    const isCurrentActive = Boolean(currentItem?.is_active);
    const isCurrentApproved = Boolean(currentItem?.is_approved);
    const isCurrentBusy = isBusyState(currentItem?.current_state);
    const isViewingHistorical = Boolean(selectedVer && !selectedVer.is_active);

    return (
      <div className="space-y-2.5">
        {!options?.hideBar && (
          <div className="ui-card-compact flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <StyledSelect
                value={currentItemId ?? ""}
                onChange={(e) => {
                  const targetId = Number(e.target.value) || e.target.value;
                  const targetVer = versionsList.find(
                    (v: any) => v[idKey] == targetId,
                  );
                  if (!targetVer) return;
                  if (targetVer.is_active) {
                    setSelectedVersionData((prev) => ({
                      ...prev,
                      [tabType]: undefined,
                    }));
                    loadSectionData(tabType, true, undefined, true);
                  } else {
                    handleSelectVersionCard(tabType, targetVer, idKey);
                  }
                }}
                disabled={loadingVersionDetail}
                className="ui-select cursor-pointer !pr-3.5"
              >
                {versionsList.map((ver: any) => {
                  const itemId = ver[idKey];
                  const tag = ver.is_active
                    ? "Active"
                    : ver.is_approved
                      ? "Approved"
                      : "Draft";
                  return (
                    <option key={itemId} value={itemId}>
                      v{ver.version_number} - {tag}
                    </option>
                  );
                })}
              </StyledSelect>

              <div className="flex shrink-0 items-center gap-1.5">
                {isCurrentActive ? (
                  <span className="ui-badge-success">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                    Live Active
                  </span>
                ) : isCurrentApproved ? (
                  <span className="ui-badge-info">
                    <Check className="h-3 w-3" />
                    Approved
                  </span>
                ) : (
                  <span className="ui-badge-warning">
                    <Edit2 className="h-2.5 w-2.5" />
                    Draft v{currentItem?.version_number}
                  </span>
                )}

                {isViewingHistorical && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVersionData((prev) => ({
                        ...prev,
                        [tabType]: undefined,
                      }));
                      loadSectionData(tabType, true, undefined, true);
                    }}
                    className="ui-btn-secondary-sm"
                    title="Return to the active live version"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Back to Live</span>
                  </button>
                )}

                {isCurrentBusy && (
                  <span className="ui-badge-purple">
                    <Sparkles className="h-3 w-3 animate-spin" />
                    <span>Processing</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {currentItem && !isCurrentApproved && approveFn && (
                <button
                  type="button"
                  onClick={() => approveFn?.(currentItemId)}
                  disabled={
                    isCurrentBusy ||
                    actionLoading === `${approveLoadingPrefix}${currentItemId}`
                  }
                  className="ui-btn-success-sm"
                  title={`Approve v${currentItem.version_number}`}
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {actionLoading === `${approveLoadingPrefix}${currentItemId}`
                      ? "Approving..."
                      : `Approve v${currentItem.version_number}`}
                  </span>
                </button>
              )}

              {currentItem &&
                isCurrentApproved &&
                !isCurrentActive &&
                activateFn && (
                  <button
                    type="button"
                    onClick={() => activateFn?.(currentItemId)}
                    disabled={
                      isCurrentBusy ||
                      actionLoading ===
                      `${activateLoadingPrefix}${currentItemId}`
                    }
                    className="ui-btn-primary-sm"
                    title={`Set v${currentItem.version_number} as active live version`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {actionLoading ===
                        `${activateLoadingPrefix}${currentItemId}`
                        ? "Activating..."
                        : `Set v${currentItem.version_number} Active`}
                    </span>
                  </button>
                )}

              <button
                type="button"
                onClick={() =>
                  setExpandedVersionHistory((prev) => ({
                    ...prev,
                    [tabType]: !prev[tabType],
                  }))
                }
                className={`ui-btn-secondary-sm ${isExpanded
                  ? "!border-indigo-400 !bg-indigo-50/70 !text-indigo-700 dark:!bg-indigo-950/60 dark:!text-indigo-300"
                  : ""
                  }`}
                title="Toggle version history card drawer"
              >
                <span>All Versions ({versionsList.length})</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""
                    }`}
                />
              </button>
            </div>
          </div>
        )}

        {isExpanded && (
          <div className="ui-card">
            <div className="ui-card-header mb-3">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <History />
                </div>
                <span className="section-ti">
                  Version Timeline & Approvals
                </span>
                <span className="ui-badge-code">{versionsList.length}</span>
              </div>
              <span className="section-mini-cap">
                Sorted chronologically (v1 = initial extraction)
              </span>
            </div>

            <div className="scrollbar-thin flex items-stretch gap-3 overflow-x-auto pb-1.5">
              {versionsList.map((ver: any) => {
                const itemId = ver[idKey];
                const isItemActive = Boolean(ver.is_active);
                const isItemApproved = Boolean(ver.is_approved);
                const isSelected = Boolean(
                  selectedVer
                    ? selectedVer[idKey] === itemId
                    : currentItemId === itemId,
                );
                const isBusy = isBusyState(ver.current_state);

                return (
                  <div
                    key={itemId}
                    className={`flex min-w-[230px] max-w-[260px] shrink-0 flex-col justify-between gap-3 rounded-xl border p-3.5 transition ${isSelected
                      ? "border-indigo-500 bg-indigo-50/60 shadow-sm ring-1 ring-indigo-500/20 dark:border-indigo-500 dark:bg-indigo-950/40"
                      : "border-slate-200 bg-[#F8FAFC] hover:border-indigo-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/50"
                      }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="section-ti-sec">
                          Version {ver.version_number}
                        </span>
                        <div className="flex items-center gap-1">
                          {isItemActive && (
                            <span className="ui-badge-success">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                              Active
                            </span>
                          )}
                          {isItemApproved && !isItemActive && (
                            <span className="ui-badge-info">
                              <Check className="h-3 w-3 stroke-[2.5]" />
                              Approved
                            </span>
                          )}
                          {!isItemApproved && (
                            <span className="ui-badge-warning">
                              <Edit2 className="h-2.5 w-2.5" />
                              Draft
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <Clock className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                        <span>
                          {ver.created_at
                            ? new Date(ver.created_at).toLocaleDateString(
                              undefined,
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )
                            : "—"}
                        </span>
                      </div>

                      {isBusy && (
                        <div
                          className={
                            ver.current_state === "sent_to_llm" ||
                              ver.current_state === "processing"
                              ? "ui-badge-purple"
                              : "ui-badge-warning"
                          }
                        >
                          <Sparkles className="h-3 w-3 animate-spin" />
                          <span>
                            {ver.current_state === "sent_to_llm" ||
                              ver.current_state === "processing"
                              ? "Processing LLM..."
                              : "Queued..."}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/80">
                      {isSelected ? (
                        <span className="ui-badge-info">
                          <CheckCircle2 className="h-4 w-4" />
                          Viewing
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (isItemActive) {
                              setSelectedVersionData((prev) => ({
                                ...prev,
                                [tabType]: undefined,
                              }));
                              loadSectionData(tabType, true, undefined, true);
                            } else {
                              handleSelectVersionCard(tabType, ver, idKey);
                            }
                          }}
                          disabled={loadingVersionDetail}
                          className="ui-btn-secondary-sm"
                        >
                          View
                        </button>
                      )}

                      <div className="flex items-center gap-1.5">
                        {!isItemApproved && approveFn && (
                          <button
                            type="button"
                            onClick={() => approveFn?.(itemId)}
                            disabled={
                              isBusy ||
                              actionLoading ===
                              `${approveLoadingPrefix}${itemId}`
                            }
                            className="ui-btn-success-sm"
                          >
                            <Check className="h-3 w-3 stroke-[2.5]" />
                            <span>
                              {actionLoading ===
                                `${approveLoadingPrefix}${itemId}`
                                ? "..."
                                : "Approve"}
                            </span>
                          </button>
                        )}

                        {isItemApproved && !isItemActive && activateFn && (
                          <button
                            type="button"
                            onClick={() => activateFn?.(itemId)}
                            disabled={
                              isBusy ||
                              actionLoading ===
                              `${activateLoadingPrefix}${itemId}`
                            }
                            className="ui-btn-primary-sm"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>
                              {actionLoading ===
                                `${activateLoadingPrefix}${itemId}`
                                ? "..."
                                : "Activate"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const saveCopoDeltaChanges = async () => {
    if (!currentCopo?.copo_id) return;
    try {
      setSavingCopoDelta(true);
      for (const [cellIdStr, delta] of Object.entries(copoDirtyCells)) {
        await Models.copo.update_matrix_cell(
          currentCopo.copo_id,
          cellIdStr,
          delta,
        );
      }
      Success("CO-PO matrix delta changes saved successfully!");
      setCopoDirtyCells({});
      await refreshCurrentVersion("copo", currentCopo.copo_id);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to save CO-PO matrix changes"));
    } finally {
      setSavingCopoDelta(false);
    }
  };

  const startEditPedagogyTopic = (sug: any) => {
    setEditingPedagogyTopicId(sug.id);
    setPedagogyDraft({
      bloom_level_1: sug.bloom_level_1 ?? "K2 - Understand",
      pedagogy_suggested_1: sug.pedagogy_suggested_1 ?? "",
      description_1: sug.description_1 ?? "",
      methodology_1: sug.methodology_1 ?? "",
      bloom_level_2: sug.bloom_level_2 ?? "K3 - Apply",
      pedagogy_suggested_2: sug.pedagogy_suggested_2 ?? "",
      description_2: sug.description_2 ?? "",
      methodology_2: sug.methodology_2 ?? "",
      bloom_level_3: sug.bloom_level_3 ?? "K4 - Analyze",
      pedagogy_suggested_3: sug.pedagogy_suggested_3 ?? "",
      description_3: sug.description_3 ?? "",
      methodology_3: sug.methodology_3 ?? "",
    });
  };

  const savePedagogyTopic = async (sugId: number) => {
    if (!currentPedagogy?.pedagogy_id) return;
    try {
      setSavingPedagogyTopic(true);
      await Models.pedagogy.update_topic_suggestion(
        currentPedagogy.pedagogy_id,
        sugId,
        {
          bloom_level_1: pedagogyDraft.bloom_level_1,
          pedagogy_suggested_1: pedagogyDraft.pedagogy_suggested_1?.trim(),
          description_1: pedagogyDraft.description_1?.trim() ?? undefined,
          methodology_1: pedagogyDraft.methodology_1?.trim() ?? undefined,
          bloom_level_2: pedagogyDraft.bloom_level_2,
          pedagogy_suggested_2: pedagogyDraft.pedagogy_suggested_2?.trim(),
          description_2: pedagogyDraft.description_2?.trim() ?? undefined,
          methodology_2: pedagogyDraft.methodology_2?.trim() ?? undefined,
          bloom_level_3: pedagogyDraft.bloom_level_3,
          pedagogy_suggested_3: pedagogyDraft.pedagogy_suggested_3?.trim(),
          description_3: pedagogyDraft.description_3?.trim() ?? undefined,
          methodology_3: pedagogyDraft.methodology_3?.trim() ?? undefined,
        },
      );
      Success("Topic pedagogy strategies updated successfully!");
      setEditingPedagogyTopicId(null);
      await refreshCurrentVersion("pedagogy", currentPedagogy.pedagogy_id);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to update pedagogy topic"));
    } finally {
      setSavingPedagogyTopic(false);
    }
  };

  const formatMinutes = (hours: number | string | undefined | null) => {
    if (hours === undefined || hours === null || hours === "")
      return "0 minutes";
    const h = Number(hours);
    if (isNaN(h)) return `${hours}`;
    const mins = Math.round(h * 60);
    return `${mins} ${mins === 1 ? "minute" : "minutes"}`;
  };

  const startEditLpSlot = (slot: any) => {
    setEditingLpSlotId(slot.id);
    setLpSlotDraft({
      time_allocated: Number(slot.time_allocated) || 1,
      bloom_level: slot.bloom_level ?? "Understand",
      suggested_activity: slot.suggested_activity ?? "",
    });
  };

  const saveLpSlot = async (slotId: number) => {
    if (!currentLessonPlan?.lesson_plan_id) return;
    try {
      setSavingLpSlot(true);
      await Models.lession_plan.update_topic_slot(
        currentLessonPlan.lesson_plan_id,
        slotId,
        {
          time_allocated: Number(lpSlotDraft.time_allocated) || 1,
          bloom_level: lpSlotDraft.bloom_level,
          suggested_activity:
            lpSlotDraft.suggested_activity?.trim() ?? undefined,
        },
      );
      Success("Topic slot schedule updated successfully!");
      setEditingLpSlotId(null);
      await refreshCurrentVersion(
        "lesson_plan",
        currentLessonPlan.lesson_plan_id,
      );
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to update lesson plan slot"));
    } finally {
      setSavingLpSlot(false);
    }
  };

  const startEditLpSubtopicSlot = (subSlot: any) => {
    setEditingLpSubtopicSlotId(subSlot.id);
    setLpSubtopicSlotDraft({
      time_allocated: Number(subSlot.time_allocated) || 0.5,
      bloom_level: subSlot.bloom_level ?? "Understand",
      suggested_activity: subSlot.suggested_activity ?? "",
    });
  };

  const saveLpSubtopicSlot = async (subSlotId: number) => {
    if (!currentLessonPlan?.lesson_plan_id) return;
    try {
      setSavingLpSubtopicSlot(true);
      await Models.lession_plan.update_subtopic_slot(
        currentLessonPlan.lesson_plan_id,
        subSlotId,
        {
          time_allocated: Number(lpSubtopicSlotDraft.time_allocated) || 0.5,
          bloom_level: lpSubtopicSlotDraft.bloom_level,
          suggested_activity:
            lpSubtopicSlotDraft.suggested_activity?.trim() ?? undefined,
        },
      );
      Success("Subtopic slot schedule updated successfully!");
      setEditingLpSubtopicSlotId(null);
      await refreshCurrentVersion(
        "lesson_plan",
        currentLessonPlan.lesson_plan_id,
      );
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to update subtopic slot"));
    } finally {
      setSavingLpSubtopicSlot(false);
    }
  };

  const units = currentExt?.units ?? [];
  const canEdit = Boolean((isCoord || perms.can_edit) && currentExt);

  const KNOWLEDGE_LEVELS = [
    "K1 - Remember",
    "K2 - Understand",
    "K3 - Apply",
    "K4 - Analyze",
    "K5 - Evaluate",
    "K6 - Create",
  ];

  const normalizeKnowledgeLevelOption = (kLevel?: string | null, bloom?: string | null) => {
    const raw = (kLevel || bloom || "").trim();
    if (!raw) return "K2 - Understand";
    const lower = raw.toLowerCase();
    const matched = KNOWLEDGE_LEVELS.find(
      (lvl) =>
        lvl.toLowerCase() === lower ||
        lvl.toLowerCase().startsWith(lower + " ") ||
        lvl.toLowerCase().includes(lower),
    );
    return matched ?? raw;
  };

  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [savingSection, setSavingSection] = useState<boolean>(false);

  const [hoursDraft, setHoursDraft] = useState({
    credits: 0,
    lecture_hours: 0,
    tutorial_hours: 0,
    practical_hours: 0,
    total_theory_hours: 0,
    total_lab_hours: 0,
  });
  const [objectivesDraft, setObjectivesDraft] = useState<any[]>([]);
  const [outcomesDraft, setOutcomesDraft] = useState<any[]>([]);
  const [textbooksDraft, setTextbooksDraft] = useState<any[]>([]);
  const [referenceBooksDraft, setReferenceBooksDraft] = useState<any[]>([]);

  const [hierarchyModal, setHierarchyModal] = useState<{
    type: "unit" | "topic" | "subtopic";
    mode: "add" | "edit";
    data?: any;
    unitId?: number;
    topicId?: number;
    subtopicId?: number;
  } | null>(null);
  const [modalForm, setModalForm] = useState<any>({});
  const [submittingModal, setSubmittingModal] = useState<boolean>(false);

  const startEditHours = () => {
    setHoursDraft({
      credits: currentExt?.credits ?? course?.credits ?? 0,
      lecture_hours: currentExt?.lecture_hours ?? 0,
      tutorial_hours: currentExt?.tutorial_hours ?? 0,
      practical_hours: currentExt?.practical_hours ?? 0,
      total_theory_hours:
        currentExt?.total_theory_hours ?? course?.total_theory_hours ?? 0,
      total_lab_hours:
        currentExt?.total_lab_hours ?? course?.total_lab_hours ?? 0,
    });
    setEditingSection("hours");
  };

  const saveHours = async () => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    try {
      setSavingSection(true);
      await Models.syllabus.update_hours(extId, {
        credits: Number(hoursDraft.credits),
        lecture_hours: Number(hoursDraft.lecture_hours),
        tutorial_hours: Number(hoursDraft.tutorial_hours),
        practical_hours: Number(hoursDraft.practical_hours),
        total_theory_hours: Number(hoursDraft.total_theory_hours),
        total_lab_hours: Number(hoursDraft.total_lab_hours),
      });
      Success("Curriculum hours and credits updated successfully!");
      setEditingSection(null);
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to update hours"));
    } finally {
      setSavingSection(false);
    }
  };

  const startEditObjectives = () => {
    setObjectivesDraft(
      (currentExt?.objectives ?? []).map((o: any) => ({ ...o })),
    );
    setEditingSection("objectives");
  };

  const handleAddObjectiveRow = () => {
    setObjectivesDraft((prev) => [
      ...prev,
      {
        id: `temp_${Date.now()}`,
        objective_number: prev.length + 1,
        description: "",
        isNew: true,
      },
    ]);
  };

  const handleDeleteObjectiveRow = (id: any) => {
    setObjectivesDraft((prev) => prev.filter((o) => o.id !== id));
  };

  const saveObjectives = async () => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    try {
      setSavingSection(true);
      const original = currentExt?.objectives ?? [];
      const currentIds = new Set(
        objectivesDraft.filter((o) => !o.isNew).map((o) => o.id),
      );

      for (const orig of original) {
        if (!currentIds.has(orig.id)) {
          await Models.syllabus.deleteObjective(extId, orig.id);
        }
      }

      for (const obj of objectivesDraft) {
        if (obj.isNew) {
          if (obj.description?.trim()) {
            await Models.syllabus.addObjective(extId, {
              objective_number: Number(obj.objective_number) || 1,
              description: obj.description.trim(),
            });
          }
        } else {
          await Models.syllabus.updateObjective(extId, obj.id, {
            objective_number: Number(obj.objective_number) || 1,
            description: obj.description?.trim() ?? "",
          });
        }
      }

      Success("Course objectives saved successfully!");
      setEditingSection(null);
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to save objectives"));
    } finally {
      setSavingSection(false);
    }
  };

  const startEditOutcomes = () => {
    setOutcomesDraft(
      (currentExt?.outcomes ?? []).map((co: any) => ({
        ...co,
        knowledge_level: normalizeKnowledgeLevelOption(co.knowledge_level, co.bloom_level),
      })),
    );
    setEditingSection("outcomes");
  };

  const handleAddOutcomeRow = () => {
    setOutcomesDraft((prev) => [
      ...prev,
      {
        id: `temp_${Date.now()}`,
        co_code: `CO${prev.length + 1}`,
        description: "",
        knowledge_level: "K2 - Understand",
        bloom_level: "Understand",
        isNew: true,
      },
    ]);
  };

  const handleDeleteOutcomeRow = (id: any) => {
    setOutcomesDraft((prev) => prev.filter((co) => co.id !== id));
  };

  const saveOutcomes = async () => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    try {
      setSavingSection(true);
      const original = currentExt?.outcomes ?? [];
      const currentIds = new Set(
        outcomesDraft.filter((co) => !co.isNew).map((co) => co.id),
      );

      for (const orig of original) {
        if (!currentIds.has(orig.id)) {
          await Models.syllabus.deleteOutcome(extId, orig.id);
        }
      }

      for (const co of outcomesDraft) {
        const kLevel = co.knowledge_level ?? "K2 - Understand";
        const bloomPart = kLevel.includes("-")
          ? kLevel.split("-")[1].trim()
          : kLevel;

        if (co.isNew) {
          if (co.description?.trim()) {
            await Models.syllabus.addOutcome(extId, {
              co_code: normalizeCoCode(co.co_code) ?? "CO1",
              description: co.description.trim(),
              knowledge_level: kLevel,
              bloom_level: bloomPart,
            });
          }
        } else {
          await Models.syllabus.updateOutcome(extId, co.id, {
            co_code: normalizeCoCode(co.co_code) ?? "CO1",
            description: co.description?.trim() ?? "",
            knowledge_level: kLevel,
            bloom_level: bloomPart,
          });
        }
      }

      Success("Course outcomes saved successfully!");
      setEditingSection(null);
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to save outcomes"));
    } finally {
      setSavingSection(false);
    }
  };

  const startEditTextbooks = () => {
    setTextbooksDraft(
      (currentExt?.textbooks ?? []).map((t: any) => ({
        ...t,
        authorsStr: Array.isArray(t.authors)
          ? t.authors.join(", ")
          : t.authors ?? "",
      })),
    );
    setEditingSection("textbooks");
  };

  const handleAddTextbookRow = () => {
    setTextbooksDraft((prev) => [
      ...prev,
      {
        id: `temp_${Date.now()}`,
        title: "",
        authorsStr: "",
        publisher: "",
        edition: "",
        publication_year: new Date().getFullYear(),
        isNew: true,
      },
    ]);
  };

  const handleDeleteTextbookRow = (id: any) => {
    setTextbooksDraft((prev) => prev.filter((t) => t.id !== id));
  };

  const saveTextbooks = async () => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    try {
      setSavingSection(true);
      const original = currentExt?.textbooks ?? [];
      const currentIds = new Set(
        textbooksDraft.filter((t) => !t.isNew).map((t) => t.id),
      );

      for (const orig of original) {
        if (!currentIds.has(orig.id)) {
          await Models.syllabus.deleteTextbook(extId, orig.id);
        }
      }

      for (const t of textbooksDraft) {
        const authorsArr = (t.authorsStr ?? "")
          .split(",")
          .map((a: string) => a.trim())
          .filter(Boolean);

        if (t.isNew) {
          if (t.title?.trim()) {
            await Models.syllabus.addTextbook(extId, {
              title: t.title.trim(),
              authors: authorsArr,
              publisher: t.publisher?.trim() ?? undefined,
              edition: t.edition?.trim() ?? undefined,
              publication_year: t.publication_year
                ? Number(t.publication_year)
                : undefined,
            });
          }
        } else {
          await Models.syllabus.updateTextbook(extId, t.id, {
            title: t.title?.trim() ?? "",
            authors: authorsArr,
            publisher: t.publisher?.trim() ?? undefined,
            edition: t.edition?.trim() ?? undefined,
            publication_year: t.publication_year
              ? Number(t.publication_year)
              : undefined,
          });
        }
      }

      Success("Textbooks saved successfully!");
      setEditingSection(null);
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to save textbooks"));
    } finally {
      setSavingSection(false);
    }
  };

  const startEditReferenceBooks = () => {
    setReferenceBooksDraft(
      (currentExt?.reference_books ?? []).map((t: any) => ({
        ...t,
        authorsStr: Array.isArray(t.authors)
          ? t.authors.join(", ")
          : t.authors ?? "",
      })),
    );
    setEditingSection("reference_books");
  };

  const handleAddReferenceBookRow = () => {
    setReferenceBooksDraft((prev) => [
      ...prev,
      {
        id: `temp_${Date.now()}`,
        title: "",
        authorsStr: "",
        publisher: "",
        edition: "",
        publication_year: new Date().getFullYear(),
        isNew: true,
      },
    ]);
  };

  const handleDeleteReferenceBookRow = (id: any) => {
    setReferenceBooksDraft((prev) => prev.filter((t) => t.id !== id));
  };

  const saveReferenceBooks = async () => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    try {
      setSavingSection(true);
      const original = currentExt?.reference_books ?? [];
      const currentIds = new Set(
        referenceBooksDraft.filter((t) => !t.isNew).map((t) => t.id),
      );

      for (const orig of original) {
        if (!currentIds.has(orig.id)) {
          await Models.syllabus.deleteReferenceBook(extId, orig.id);
        }
      }

      for (const t of referenceBooksDraft) {
        const authorsArr = (t.authorsStr ?? "")
          .split(",")
          .map((a: string) => a.trim())
          .filter(Boolean);

        if (t.isNew) {
          if (t.title?.trim()) {
            await Models.syllabus.addReferenceBook(extId, {
              title: t.title.trim(),
              authors: authorsArr,
              publisher: t.publisher?.trim() ?? undefined,
              edition: t.edition?.trim() ?? undefined,
              publication_year: t.publication_year
                ? Number(t.publication_year)
                : undefined,
            });
          }
        } else {
          await Models.syllabus.updateReferenceBook(extId, t.id, {
            title: t.title?.trim() ?? "",
            authors: authorsArr,
            publisher: t.publisher?.trim() ?? undefined,
            edition: t.edition?.trim() ?? undefined,
            publication_year: t.publication_year
              ? Number(t.publication_year)
              : undefined,
          });
        }
      }

      Success("Reference books saved successfully!");
      setEditingSection(null);
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to save reference books"));
    } finally {
      setSavingSection(false);
    }
  };

  const openUnitModal = (mode: "add" | "edit", unit?: any) => {
    setHierarchyModal({
      type: "unit",
      mode,
      unitId: unit?.id,
      data: unit,
    });
    setModalForm(
      mode === "edit"
        ? {
          unit_number: unit.unit_number ?? 1,
          unit_title: unit.unit_title ?? "",
          unit_overview: unit.unit_overview ?? "",
          theory_hours: unit.theory_hours ?? 0,
          lab_hours: unit.lab_hours ?? 0,
          tutorial_hours: unit.tutorial_hours ?? 0,
        }
        : {
          unit_number: units.length + 1,
          unit_title: "",
          unit_overview: "",
          theory_hours: 0,
          lab_hours: 0,
          tutorial_hours: 0,
        },
    );
  };

  const openTopicModal = (
    mode: "add" | "edit",
    unitId: number,
    topic?: any,
  ) => {
    setHierarchyModal({
      type: "topic",
      mode,
      unitId,
      topicId: topic?.id,
      data: topic,
    });
    setModalForm(
      mode === "edit"
        ? {
          topic_code: topic.topic_code ?? "",
          topic_name: topic.topic_name ?? "",
          topic_description: topic.topic_description ?? "",
          knowledge_level: normalizeKnowledgeLevelOption(topic.knowledge_level),
          learning_sequence: topic.learning_sequence ?? 1,
        }
        : {
          topic_code: "",
          topic_name: "",
          topic_description: "",
          knowledge_level: "K2 - Understand",
          learning_sequence: 1,
        },
    );
  };

  const openSubtopicModal = (
    mode: "add" | "edit",
    topicId: number,
    subtopic?: any,
  ) => {
    setHierarchyModal({
      type: "subtopic",
      mode,
      topicId,
      subtopicId: subtopic?.id,
      data: subtopic,
    });
    setModalForm(
      mode === "edit"
        ? {
          subtopic_code: subtopic.subtopic_code ?? "",
          subtopic_name: subtopic.subtopic_name ?? "",
          subtopic_description: subtopic.subtopic_description ?? "",
        }
        : {
          subtopic_code: "",
          subtopic_name: "",
          subtopic_description: "",
        },
    );
  };

  const handleHierarchySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const extId = currentExt?.extractions_id;
    if (!hierarchyModal || !extId) return;
    try {
      setSubmittingModal(true);
      const { type, mode, unitId, topicId, subtopicId } = hierarchyModal;

      if (type === "unit") {
        if (mode === "add") {
          await Models.syllabus.addUnit(extId, {
            unit_number: Number(modalForm.unit_number) || 1,
            unit_title: modalForm.unit_title.trim(),
            unit_overview: modalForm.unit_overview?.trim() ?? undefined,
            theory_hours: Number(modalForm.theory_hours) || 0,
            lab_hours: Number(modalForm.lab_hours) || 0,
            tutorial_hours: Number(modalForm.tutorial_hours) || 0,
          });
          Success("Unit created successfully!");
        } else {
          await Models.syllabus.updateUnit(extId, unitId as number, {
            unit_number: Number(modalForm.unit_number) || undefined,
            unit_title: modalForm.unit_title?.trim() ?? undefined,
            unit_overview: modalForm.unit_overview?.trim() ?? undefined,
            theory_hours: Number(modalForm.theory_hours) ?? undefined,
            lab_hours: Number(modalForm.lab_hours) ?? undefined,
            tutorial_hours: Number(modalForm.tutorial_hours) ?? undefined,
          });
          Success("Unit updated successfully!");
        }
      } else if (type === "topic") {
        if (mode === "add") {
          await Models.syllabus.addTopic(extId, unitId as number, {
            topic_code: modalForm.topic_code?.trim() ?? "",
            topic_name: modalForm.topic_name.trim(),
            topic_description: modalForm.topic_description?.trim() ?? undefined,
            knowledge_level: modalForm.knowledge_level ?? undefined,
            learning_sequence: Number(modalForm.learning_sequence) || 1,
          });
          Success("Topic created successfully!");
        } else {
          await Models.syllabus.updateTopic(extId, topicId as number, {
            topic_code: modalForm.topic_code?.trim() ?? undefined,
            topic_name: modalForm.topic_name?.trim() ?? undefined,
            topic_description: modalForm.topic_description?.trim() ?? undefined,
            knowledge_level: modalForm.knowledge_level ?? undefined,
            learning_sequence: Number(modalForm.learning_sequence) ?? undefined,
          });
          Success("Topic updated successfully!");
        }
      } else if (type === "subtopic") {
        if (mode === "add") {
          await Models.syllabus.addSubtopic(extId, topicId as number, {
            subtopic_code: modalForm.subtopic_code?.trim() ?? "",
            subtopic_name: modalForm.subtopic_name.trim(),
            subtopic_description:
              modalForm.subtopic_description?.trim() ?? undefined,
          });
          Success("Subtopic created successfully!");
        } else {
          await Models.syllabus.updateSubtopic(extId, subtopicId as number, {
            subtopic_code: modalForm.subtopic_code?.trim() ?? undefined,
            subtopic_name: modalForm.subtopic_name?.trim() ?? undefined,
            subtopic_description:
              modalForm.subtopic_description?.trim() ?? undefined,
          });
          Success("Subtopic updated successfully!");
        }
      }

      setHierarchyModal(null);
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to save changes"));
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleDeleteUnit = async (unitId: number) => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    if (
      !confirm(
        "Are you sure you want to delete this Unit and all its topics and subtopics?",
      )
    )
      return;
    try {
      await Models.syllabus.deleteUnit(extId, unitId);
      Success("Unit deleted successfully!");
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to delete unit"));
    }
  };

  const handleDeleteTopic = async (topicId: number) => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    if (
      !confirm("Are you sure you want to delete this Topic and its subtopics?")
    )
      return;
    try {
      await Models.syllabus.deleteTopic(extId, topicId);
      Success("Topic deleted successfully!");
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to delete topic"));
    }
  };

  const handleDeleteSubtopic = async (subtopicId: number) => {
    const extId = currentExt?.extractions_id;
    if (!extId) return;
    if (!confirm("Are you sure you want to delete this Subtopic?")) return;
    try {
      await Models.syllabus.deleteSubtopic(extId, subtopicId);
      Success("Subtopic deleted successfully!");
      await refreshCurrentVersion("syllabus", extId);
      fetchPortfolio(true);
    } catch (err: any) {
      Failure(getErrorMessage(err, "Failed to delete subtopic"));
    }
  };
  return (
    <div className="min-h-screen space-y-3 pb-8">
      {/* Compact 10% Course Header & Navigation Panel (Shared Across All Sections) */}
      <div className="ui-card !py-2 !px-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Back + Title + Badges */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/neurobe/my-assigned-courses")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              title="Back to My Courses"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <GraduationCap className="h-5 w-5 text-[#2E24F6] shrink-0" />
            <h1 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
              {course.course_title ?? "Course Artifacts"}
            </h1>
            <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 shrink-0">
              {course.course_code ?? "Course"}
            </span>
            {isCoord ? (
              <span className="ui-badge-success !text-[10px] !py-0.5 !px-1.5 shrink-0">
                <ShieldCheck className="h-3 w-3" />
                Coordinator
              </span>
            ) : (
              <span className="ui-badge-info !text-[10px] !py-0.5 !px-1.5 shrink-0">
                <UserCheck className="h-3 w-3" />
                Instructor
              </span>
            )}
          </div>

          {/* Right: Compact Action Buttons */}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {activeSyllabus && isSplitViewAllowed && (
              <button
                type="button"
                onClick={() => setSplitScreenView(!splitScreenView)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold cursor-pointer transition ${splitScreenView
                  ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                title={splitScreenView ? "Close split screen view" : "View source document in split screen"}
              >
                <Columns className="h-3.5 w-3.5" />
                <span>{splitScreenView ? "Close Split" : "Split View"}</span>
              </button>
            )}

            {isCoord && (
              <button
                type="button"
                onClick={() => {
                  if (isExtractionBusy) {
                    Failure("An extraction job is already in progress for this course.");
                    return;
                  }
                  setShowUploadModal(true);
                }}
                disabled={isExtractionBusy}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2E24F6] hover:bg-[#2319d4] disabled:opacity-60 text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer transition"
              >
                {isExtractionBusy ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    <span>Extracting...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Syllabus</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => fetchPortfolio(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-color2" : ""}`} />
              <span>{refreshing ? "Refreshing..." : "Refresh"}</span>
            </button>

            {isCoord &&
              (activeTab === "syllabus" ||
                activeTab === "copo" ||
                activeTab === "pedagogy" ||
                activeTab === "lesson_plan") && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedVersionHistory((prev) => ({
                      ...prev,
                      [activeTab]: !prev[activeTab],
                    }))
                  }
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-1 text-gray-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Toggle version history"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              )}
          </div>
        </div>

        {/* Compact Pill Navigation Bar */}
        <nav className="flex items-center gap-1 overflow-x-auto pt-1 border-t border-slate-100 dark:border-slate-800">
          {[
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, active: activeTab === "dashboard" },
            { id: "syllabus", label: "1. Syllabus", icon: BookOpen, active: activeTab === "syllabus" },
            { id: "copo", label: "2. CO-PO", icon: GraduationCap, active: activeTab === "copo" },
            { id: "copso", label: "2b. CO-PSO", icon: Users, active: activeTab === "copso" },
            { id: "pedagogy", label: "3. Pedagogy", icon: Presentation, active: activeTab === "pedagogy" },
            { id: "lesson_plan", label: "4. Lesson Plan", icon: Calendar, active: activeTab === "lesson_plan" },
            { id: "mcq_generation", label: "5. MCQ & Viva", icon: ClipboardList, active: activeTab === "mcq_generation" || activeTab === "mcq_viva" },
            { id: "cia", label: isCoord ? "6. CIA Assessment" : "5. CIA Assessment", icon: BarChart2, active: activeTab === "cia" || activeTab === "cia_analytics" },
            { id: "report", label: isCoord ? "7. Report" : "6. Report", icon: FileBarChart2, active: activeTab === "report" },
          ].map((tabItem) => {
            const TabIcon = tabItem.icon;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => handleTabChange(tabItem.id as any)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${tabItem.active
                  ? "bg-[#2E24F6] text-white"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
              >
                <TabIcon className="h-3.5 w-3.5" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </nav>

        {jobNotice && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/80 px-3 py-1.5 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
            <div className="flex min-w-0 items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span className="truncate">{jobNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setJobNotice(null)}
              className="shrink-0 px-1 text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {(() => {
        const tabContent = (
          <>
            {activeTab === "dashboard" && (
              <CourseCoordinatorDashboard
                courseId={Number(courseIdParam) || 1}
                courseMetadata={course}
                onNavigateToTab={(t) => handleTabChange(t as any)}
              />
            )}

            {activeTab === "syllabus" && (
              <div className="space-y-4">
                {/* Syllabus Version & Active File Strip */}
                <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2.5">
                        <Layers className="ui-icon-badge !text-[#2C49FF] !w-6 !h-6" />
                        <span className="section-ti">Syllabus</span>
                      </div>

                      {isCoord && versionsExtractions.length > 0 && (
                        <StyledSelect
                          value={
                            selectedVersionData.syllabus?.extractions_id ??
                            currentExt?.extractions_id ??
                            ""
                          }
                          onChange={(e) => {
                            const targetId =
                              Number(e.target.value) || e.target.value;
                            const targetVer = versionsExtractions.find(
                              (v: any) => v.extractions_id == targetId,
                            );
                            if (!targetVer) return;
                            if (targetVer.is_active) {
                              setSelectedVersionData((prev) => ({
                                ...prev,
                                syllabus: undefined,
                              }));
                              loadSectionData("syllabus", true, undefined, true);
                            } else {
                              handleSelectVersionCard(
                                "syllabus",
                                targetVer,
                                "extractions_id",
                              );
                            }
                          }}
                          disabled={loadingVersionDetail}
                          className="ui-select cursor-pointer !pr-3.5"
                        >
                          {versionsExtractions.map((ver: any) => (
                            <option
                              key={ver.extractions_id}
                              value={ver.extractions_id}
                            >
                              v{ver.version_number} -{" "}
                              {ver.is_active
                                ? "Active"
                                : ver.is_approved
                                  ? "Approved"
                                  : "Draft"}
                            </option>
                          ))}
                        </StyledSelect>
                      )}

                      {selectedVersionData.syllabus &&
                        !selectedVersionData.syllabus.is_active && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedVersionData((prev) => ({
                                ...prev,
                                syllabus: undefined,
                              }));
                              loadSectionData("syllabus", true, undefined, true);
                            }}
                            className="ui-btn-secondary-sm"
                            title="Return to the active live version"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Back to Live</span>
                          </button>
                        )}

                    </div>

                    <div className="hidden h-8 w-0.5 bg-slate-200 dark:bg-slate-700 sm:block" />

                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-rose-500 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-400">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="section-ti-sec max-w-[240px] truncate sm:max-w-xs">
                            {activeSyllabus?.original_filename ??
                              "No syllabus uploaded"}
                          </h4>
                          {(currentExt?.is_approved ||
                            currentExt?.is_active) && (
                              <CheckCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                            )}
                        </div>
                        <p className="section-mini-cap">
                          {activeSyllabus
                            ? `PDF${activeSyllabus.created_at
                              ? ` • Updated on ${new Date(
                                activeSyllabus.created_at,
                              ).toLocaleDateString(undefined, {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}`
                              : ""
                            }`
                            : selectedVersionData.syllabus
                              ? "Viewing Version File"
                              : "Active Curriculum File"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {isCoord && currentExt && !currentExt.is_approved && (
                      <button
                        type="button"
                        onClick={() =>
                          handleApproveExtraction(currentExt.extractions_id)
                        }
                        disabled={
                          actionLoading ===
                          `approve_syllabus_${currentExt.extractions_id}`
                        }
                        className="ui-btn-success-sm"
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {actionLoading ===
                            `approve_syllabus_${currentExt.extractions_id}`
                            ? "Approving..."
                            : "Approve Extraction"}
                        </span>
                      </button>
                    )}

                    {isCoord &&
                      currentExt &&
                      currentExt.is_approved &&
                      !currentExt.is_active && (
                        <button
                          type="button"
                          onClick={() =>
                            handleActivateExtraction(currentExt.extractions_id)
                          }
                          disabled={
                            actionLoading ===
                            `activate_syllabus_${currentExt.extractions_id}`
                          }
                          className="ui-btn-primary-sm"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          <span>
                            {actionLoading ===
                              `activate_syllabus_${currentExt.extractions_id}`
                              ? "Activating..."
                              : "Set as Active"}
                          </span>
                        </button>
                      )}

                    {activeSyllabus && isSplitViewAllowed && (
                      <>
                        <button
                          type="button"
                          onClick={handleDownloadSyllabus}
                          className="ui-btn-icon"
                          title="Download Syllabus File"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSplitScreenView(!splitScreenView)}
                          className="ui-btn-secondary-sm"
                          title={
                            splitScreenView
                              ? "Close Document View"
                              : "View Syllabus Document"
                          }
                        >
                          <Eye className="h-4 w-4" />
                          <span>{splitScreenView ? "Close" : "View"}</span>
                        </button>
                      </>
                    )}

                    {canEdit && editingSection !== "hours" && (
                      <button
                        type="button"
                        onClick={startEditHours}
                        className="ui-btn-primary-sm"
                      >
                        <Edit2 className="h-4 w-4" />
                        <span>Edit Hours</span>
                      </button>
                    )}

                    {isCoord && versionsExtractions.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedVersionHistory((prev) => ({
                            ...prev,
                            syllabus: !prev.syllabus,
                          }))
                        }
                        className={`ui-btn-secondary-sm ${expandedVersionHistory.syllabus
                          ? "!border-indigo-400 !bg-indigo-50/70 !text-indigo-700 dark:!bg-indigo-950/60 dark:!text-indigo-300"
                          : ""
                          }`}
                        title="Toggle version history card drawer"
                      >
                        <span>All Versions ({versionsExtractions.length})</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${expandedVersionHistory.syllabus ? "rotate-180" : ""
                            }`}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {renderVersionCards("syllabus", { hideBar: true })}

                {(sectionLoading.syllabus || loadingVersionDetail) &&
                  !currentExt && (
                    <div className="ui-card flex flex-col items-center justify-center py-8 text-center">
                      <RefreshCw className="mb-2 h-6 w-6 animate-spin text-color2" />
                      <p className="section-ti-sec">
                        Loading syllabus data...
                      </p>
                      <p className="ui-muted-text mt-1">
                        Fetching latest extraction details
                      </p>
                    </div>
                  )}

                {!sectionLoading.syllabus &&
                  !loadingVersionDetail &&
                  (() => {
                    const isCurrentBusy = isBusyState(
                      currentExt?.current_state,
                    );
                    const inProgressExt = versionsExtractions.find((e: any) =>
                      isBusyState(e.current_state),
                    );

                    if (isCurrentBusy) {
                      return renderGenerationLoadingScreen(
                        "Syllabus Curriculum",
                        currentExt.current_state,
                        currentExt.version_number,
                      );
                    }
                    if (!currentExt && inProgressExt) {
                      return renderGenerationLoadingScreen(
                        "Syllabus Curriculum",
                        inProgressExt.current_state,
                        inProgressExt.version_number,
                      );
                    }
                    return null;
                  })()}

                {!sectionLoading.syllabus &&
                  !loadingVersionDetail &&
                  !currentExt &&
                  !versionsExtractions.some((e: any) =>
                    isBusyState(e.current_state),
                  ) && (
                    <div className="ui-empty-state">
                      <FileText className="h-8 w-8 text-slate-400" />
                      <h3 className="section-ti mt-2.5">
                        {isCoord
                          ? versionsExtractions.length > 0
                            ? "Select a Version to View"
                            : "No Syllabus Extracted Yet"
                          : "No Active Curriculum Available"}
                      </h3>
                      <p className="section-mini-cap mt-1 max-w-sm">
                        {isCoord
                          ? versionsExtractions.length > 0
                            ? "Select a version from the dropdown above or open All Versions to inspect curriculum details."
                            : "Upload a PDF or DOCX syllabus document above to initiate AI extraction of objectives, outcomes, and curriculum hierarchy."
                          : "The course coordinator has not yet activated a syllabus extraction for this course."}
                      </p>
                      {isCoord && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isExtractionBusy) {
                              Failure(
                                "An extraction job is already in progress for this course. Please wait for it to complete.",
                              );
                              return;
                            }
                            setShowUploadModal(true);
                          }}
                          disabled={isExtractionBusy}
                          className="ui-btn-primary-sm mt-3"
                        >
                          <Upload className="h-4 w-4" />
                          <span>Upload Syllabus Document</span>
                        </button>
                      )}
                    </div>
                  )}

                {currentExt && !isBusyState(currentExt.current_state) && (
                  <div className="space-y-4">
                    {/* Overview & Credits */}
                    <div className="space-y-5">
                      <div className="flex items-center gap-2">
                        <BarChart2 className="ui-icon-badge-2" />
                        <h3 className="section-ti">Overview & Credits</h3>
                      </div>

                      {editingSection === "hours" ? (
                        <div className="ui-card space-y-3">
                          <div
                            className={`grid gap-3 ${splitScreenView
                              ? "grid-cols-2 sm:grid-cols-3"
                              : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
                              }`}
                          >
                            <div>
                              <label className="ui-label">
                                Total Theory Hrs
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={hoursDraft.total_theory_hours}
                                onChange={(e) =>
                                  setHoursDraft({
                                    ...hoursDraft,
                                    total_theory_hours: Number(e.target.value),
                                  })
                                }
                                className="ui-input"
                              />
                            </div>
                            <div>
                              <label className="ui-label">Total Lab Hrs</label>
                              <input
                                type="number"
                                min={0}
                                value={hoursDraft.total_lab_hours}
                                onChange={(e) =>
                                  setHoursDraft({
                                    ...hoursDraft,
                                    total_lab_hours: Number(e.target.value),
                                  })
                                }
                                className="ui-input"
                              />
                            </div>
                            <div>
                              <label className="ui-label">Lecture Hrs</label>
                              <input
                                type="number"
                                min={0}
                                value={hoursDraft.lecture_hours}
                                onChange={(e) =>
                                  setHoursDraft({
                                    ...hoursDraft,
                                    lecture_hours: Number(e.target.value),
                                  })
                                }
                                className="ui-input"
                              />
                            </div>
                            <div>
                              <label className="ui-label">Tutorial Hrs</label>
                              <input
                                type="number"
                                min={0}
                                value={hoursDraft.tutorial_hours}
                                onChange={(e) =>
                                  setHoursDraft({
                                    ...hoursDraft,
                                    tutorial_hours: Number(e.target.value),
                                  })
                                }
                                className="ui-input"
                              />
                            </div>
                            <div>
                              <label className="ui-label">Practical Hrs</label>
                              <input
                                type="number"
                                min={0}
                                value={hoursDraft.practical_hours}
                                onChange={(e) =>
                                  setHoursDraft({
                                    ...hoursDraft,
                                    practical_hours: Number(e.target.value),
                                  })
                                }
                                className="ui-input"
                              />
                            </div>
                            <div>
                              <label className="ui-label">Credits</label>
                              <input
                                type="number"
                                min={0}
                                value={hoursDraft.credits}
                                onChange={(e) =>
                                  setHoursDraft({
                                    ...hoursDraft,
                                    credits: Number(e.target.value),
                                  })
                                }
                                className="ui-input"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingSection(null)}
                              disabled={savingSection}
                              className="ui-btn-secondary-sm"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={saveHours}
                              disabled={savingSection}
                              className="ui-btn-primary-sm"
                            >
                              <Save className="h-4 w-4" />
                              <span>
                                {savingSection ? "Saving..." : "Save Hours"}
                              </span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`grid gap-3 ${splitScreenView
                            ? "grid-cols-2 sm:grid-cols-3"
                            : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6"
                            }`}
                        >
                          <div className="stat-card stat-card-indigo">
                            <BookOpen
                              aria-hidden="true"
                              className="h-8 w-8 shrink-0 text-color2 dark:text-indigo-400"
                            />
                            <div>
                              <p className="stat-value">
                                {currentExt?.total_theory_hours ??
                                  course?.total_theory_hours ??
                                  0}
                              </p>
                              <p className="stat-label">Theory Hours</p>
                            </div>
                          </div>
                          <div className="stat-card stat-card-cyan">
                            <Beaker
                              aria-hidden="true"
                              className="h-8 w-8 shrink-0 text-teal-600 dark:text-teal-400"
                            />
                            <div>
                              <p className="stat-value">
                                {currentExt?.total_lab_hours ??
                                  course?.total_lab_hours ??
                                  0}
                              </p>
                              <p className="stat-label">Lab Hours</p>
                            </div>
                          </div>
                          <div className="stat-card stat-card-amber">
                            <Monitor
                              aria-hidden="true"
                              className="h-8 w-8 shrink-0 text-amber-500 dark:text-amber-400"
                            />
                            <div>
                              <p className="stat-value">
                                {currentExt?.lecture_hours ?? 0}
                              </p>
                              <p className="stat-label">Lecture (L)</p>
                            </div>
                          </div>
                          <div className="stat-card stat-card-purple">
                            <Users
                              aria-hidden="true"
                              className="h-8 w-8 shrink-0 text-purple-600 dark:text-purple-400"
                            />
                            <div>
                              <p className="stat-value">
                                {currentExt?.tutorial_hours ?? 0}
                              </p>
                              <p className="stat-label">Tutorial (T)</p>
                            </div>
                          </div>
                          <div className="stat-card stat-card-emerald">
                            <Settings
                              aria-hidden="true"
                              className="h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400"
                            />
                            <div>
                              <p className="stat-value">
                                {currentExt?.practical_hours ?? 0}
                              </p>
                              <p className="stat-label">Practical (P)</p>
                            </div>
                          </div>
                          <div className="stat-card stat-card-rose">
                            <Layers
                              aria-hidden="true"
                              className="h-8 w-8 shrink-0 text-color2 dark:text-indigo-400"
                            />
                            <div>
                              <p className="stat-value">
                                {currentExt?.credits ?? course?.credits ?? 0}
                              </p>
                              <p className="stat-label">Credits</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Two-Column Syllabus Grid */}
                    <div
                      className={`grid grid-cols-1 items-start gap-4 ${splitScreenView ? "" : "lg:grid-cols-12"
                        }`}
                    >
                      {/* Left Column: Objectives, COs, Books */}
                      <div
                        className={`space-y-4 ${splitScreenView
                          ? ""
                          : "lg:col-span-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1.5 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700"
                          }`}
                      >
                        {/* Course Objectives */}
                        <div className="ui-card">
                          <div className="ui-card-header">
                            <div className="flex items-center gap-2.5">
                              <div className="ui-icon-badge">
                                <Target />
                              </div>
                              <h3 className="section-ti">Course Objectives</h3>
                            </div>

                            {canEdit && (
                              <div>
                                {editingSection === "objectives" ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleAddObjectiveRow}
                                      className="ui-btn-secondary-sm"
                                      title="Add Objective"
                                    >
                                      <Plus className="h-4 w-4" />
                                      <span>Add</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={saveObjectives}
                                      disabled={savingSection}
                                      className="ui-btn-success-sm"
                                    >
                                      <Save className="h-4 w-4" />
                                      <span>Save</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSection(null)}
                                      className="ui-btn-secondary-sm !px-2"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={startEditObjectives}
                                    className="ui-btn-secondary-sm"
                                  >
                                    <Edit2 className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {editingSection === "objectives" ? (
                            <div className="mt-3 space-y-2.5">
                              {objectivesDraft.map((obj) => (
                                <div
                                  key={obj.id}
                                  className="ui-subcard flex items-start gap-2"
                                >
                                  <input
                                    type="number"
                                    min={1}
                                    value={obj.objective_number}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      setObjectivesDraft(
                                        objectivesDraft.map((o) =>
                                          o.id === obj.id
                                            ? { ...o, objective_number: val }
                                            : o,
                                        ),
                                      );
                                    }}
                                    className="ui-input-sm !w-12 shrink-0 font-bold text-color2"
                                    placeholder="#"
                                  />
                                  <textarea
                                    rows={2}
                                    value={obj.description}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setObjectivesDraft(
                                        objectivesDraft.map((o) =>
                                          o.id === obj.id
                                            ? { ...o, description: val }
                                            : o,
                                        ),
                                      );
                                    }}
                                    className="ui-input-sm flex-1"
                                    placeholder="Objective description..."
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteObjectiveRow(obj.id)
                                    }
                                    className="ui-btn-icon-danger mt-0.5"
                                    title="Delete Objective"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              ))}
                              {objectivesDraft.length === 0 && (
                                <p className="py-3 text-center text-xs italic text-slate-400">
                                  No objectives. Click &apos;Add&apos; to create
                                  one.
                                </p>
                              )}
                            </div>
                          ) : (
                            <ul className="mt-3.5 space-y-2.5">
                              {(currentExt?.objectives ?? []).map(
                                (obj: any, idx: number) => (
                                  <li
                                    key={idx}
                                    className="ui-body-text flex items-start gap-2.5"
                                  >
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500 dark:text-indigo-400" />
                                    <span className="ui-body-text">{obj.description}</span>
                                  </li>
                                ),
                              )}
                              {(!currentExt?.objectives ||
                                currentExt.objectives.length === 0) && (
                                  <li className="no-content-text">
                                    No specific objectives defined.
                                  </li>
                                )}
                            </ul>
                          )}
                        </div>

                        {/* Course Outcomes (COs) */}
                        <div className="ui-card">
                          <div className="ui-card-header">
                            <div className="flex items-center gap-2.5">
                              <div className="ui-icon-badge">
                                <Layers />
                              </div>
                              <h3 className="section-ti">
                                Course Outcomes (COs)
                              </h3>
                            </div>

                            {canEdit && (
                              <div>
                                {editingSection === "outcomes" ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleAddOutcomeRow}
                                      className="ui-btn-secondary-sm"
                                      title="Add Course Outcome"
                                    >
                                      <Plus className="h-4 w-4" />
                                      <span>Add</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={saveOutcomes}
                                      disabled={savingSection}
                                      className="ui-btn-success-sm"
                                    >
                                      <Save className="h-4 w-4" />
                                      <span>Save</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSection(null)}
                                      className="ui-btn-secondary-sm !px-2"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={startEditOutcomes}
                                    className="ui-btn-secondary-sm"
                                  >
                                    <Edit2 className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {editingSection === "outcomes" ? (
                            <div className="mt-3 space-y-3">
                              {outcomesDraft.map((co) => (
                                <div key={co.id} className="ui-subcard space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <input
                                      type="text"
                                      value={co.co_code}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setOutcomesDraft(
                                          outcomesDraft.map((item) =>
                                            item.id === co.id
                                              ? { ...item, co_code: val }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-input-sm !w-20 font-bold text-color2"
                                      placeholder="CO#"
                                    />
                                    <StyledSelect
                                      value={
                                        co.knowledge_level ?? "K2 - Understand"
                                      }
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setOutcomesDraft(
                                          outcomesDraft.map((item) =>
                                            item.id === co.id
                                              ? {
                                                ...item,
                                                knowledge_level: val,
                                              }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-select flex-1 py-1"
                                    >
                                      {KNOWLEDGE_LEVELS.map((lvl) => (
                                        <option key={lvl} value={lvl}>
                                          {lvl}
                                        </option>
                                      ))}
                                    </StyledSelect>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteOutcomeRow(co.id)
                                      }
                                      className="ui-btn-icon-danger"
                                      title="Delete Outcome"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                  <textarea
                                    rows={2}
                                    value={co.description}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setOutcomesDraft(
                                        outcomesDraft.map((item) =>
                                          item.id === co.id
                                            ? { ...item, description: val }
                                            : item,
                                        ),
                                      );
                                    }}
                                    className="ui-input-sm"
                                    placeholder="Course outcome description..."
                                  />
                                </div>
                              ))}
                              {outcomesDraft.length === 0 && (
                                <p className="py-3 text-center text-xs italic text-slate-400">
                                  No course outcomes. Click &apos;Add&apos; to
                                  create one.
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                              {(currentExt?.outcomes ?? []).map(
                                (co: any, idx: number) => {
                                  const bloomLower = (
                                    co.bloom_level || ""
                                  ).toLowerCase();
                                  const bloomColor = bloomLower.includes(
                                    "understand",
                                  )
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : bloomLower.includes("apply")
                                      ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                                      : bloomLower.includes("analy")
                                        ? "bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                                        : bloomLower.includes("evaluat")
                                          ? "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
                                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";

                                  return (
                                    <div
                                      key={idx}
                                      className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-0"
                                    >
                                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                        <span className="ui-badge-code shrink-0 py-1">
                                          {co.co_code}
                                        </span>
                                        <p className="ui-body-text">
                                          {co.description}
                                        </p>
                                      </div>

                                      <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                                        {co.knowledge_level && (
                                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                            {getShortKnowledgeCode(
                                              co.knowledge_level,
                                            )}
                                          </span>
                                        )}
                                        {co.bloom_level && (
                                          <span
                                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${bloomColor}`}
                                          >
                                            {co.bloom_level}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                },
                              )}
                              {(!currentExt?.outcomes ||
                                currentExt.outcomes.length === 0) && (
                                  <p className="no-content-text py-2">
                                    No course outcomes extracted.
                                  </p>
                                )}
                            </div>
                          )}
                        </div>

                        {/* Prescribed Textbooks */}
                        <div className="ui-card">
                          <div className="ui-card-header">
                            <div className="flex items-center gap-2.5">
                              <div className="ui-icon-badge">
                                <BookOpen />
                              </div>
                              <h3 className="section-ti">
                                Prescribed Textbooks
                              </h3>
                            </div>

                            {canEdit && (
                              <div>
                                {editingSection === "textbooks" ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleAddTextbookRow}
                                      className="ui-btn-secondary-sm"
                                      title="Add Textbook"
                                    >
                                      <Plus className="h-4 w-4" />
                                      <span>Add</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={saveTextbooks}
                                      disabled={savingSection}
                                      className="ui-btn-success-sm"
                                    >
                                      <Save className="h-4 w-4" />
                                      <span>Save</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSection(null)}
                                      className="ui-btn-secondary-sm !px-2"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={startEditTextbooks}
                                    className="ui-btn-secondary-sm"
                                  >
                                    <Edit2 className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {editingSection === "textbooks" ? (
                            <div className="mt-3 space-y-3">
                              {textbooksDraft.map((t) => (
                                <div key={t.id} className="ui-subcard space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <input
                                      type="text"
                                      value={t.title}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setTextbooksDraft(
                                          textbooksDraft.map((item) =>
                                            item.id === t.id
                                              ? { ...item, title: val }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-input-sm flex-1 font-semibold"
                                      placeholder="Book Title"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteTextbookRow(t.id)
                                      }
                                      className="ui-btn-icon-danger"
                                      title="Delete Textbook"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    value={t.authorsStr}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setTextbooksDraft(
                                        textbooksDraft.map((item) =>
                                          item.id === t.id
                                            ? { ...item, authorsStr: val }
                                            : item,
                                        ),
                                      );
                                    }}
                                    className="ui-input-sm"
                                    placeholder="Authors (comma-separated)"
                                  />
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={t.publisher ?? ""}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setTextbooksDraft(
                                          textbooksDraft.map((item) =>
                                            item.id === t.id
                                              ? { ...item, publisher: val }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-input-sm"
                                      placeholder="Publisher"
                                    />
                                    <input
                                      type="number"
                                      value={t.publication_year ?? ""}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setTextbooksDraft(
                                          textbooksDraft.map((item) =>
                                            item.id === t.id
                                              ? {
                                                ...item,
                                                publication_year: val,
                                              }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-input-sm"
                                      placeholder="Year"
                                    />
                                  </div>
                                </div>
                              ))}
                              {textbooksDraft.length === 0 && (
                                <p className="py-3 text-center text-xs italic text-slate-400">
                                  No textbooks. Click &apos;Add&apos; to record
                                  one.
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="mt-3 space-y-2.5">
                              {(currentExt?.textbooks ?? []).map(
                                (b: any, idx: number) => (
                                  <div key={idx} className="ui-subcard">
                                    <p className="section-ti-sec">
                                      {b.title}
                                    </p>
                                    <p className="section-mini-cap mt-1">
                                      {Array.isArray(b.authors)
                                        ? b.authors.join(", ")
                                        : b.authors}{" "}
                                      {b.publisher ? `— ${b.publisher}` : ""}{" "}
                                      {b.publication_year
                                        ? `(${b.publication_year})`
                                        : ""}
                                    </p>
                                  </div>
                                ),
                              )}
                              {(!currentExt?.textbooks ||
                                currentExt.textbooks.length === 0) && (
                                  <p className="no-content-text">
                                    No textbooks recorded.
                                  </p>
                                )}
                            </div>
                          )}
                        </div>

                        {/* Reference Books */}
                        <div className="ui-card">
                          <div className="ui-card-header">
                            <div className="flex items-center gap-2.5">
                              <div className="ui-icon-badge">
                                <BookOpen />
                              </div>
                              <h3 className="section-ti">Reference Books</h3>
                            </div>

                            {canEdit && (
                              <div>
                                {editingSection === "reference_books" ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleAddReferenceBookRow}
                                      className="ui-btn-secondary-sm"
                                      title="Add Reference Book"
                                    >
                                      <Plus className="h-4 w-4" />
                                      <span>Add</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={saveReferenceBooks}
                                      disabled={savingSection}
                                      className="ui-btn-success-sm"
                                    >
                                      <Save className="h-4 w-4" />
                                      <span>Save</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSection(null)}
                                      className="ui-btn-secondary-sm !px-2"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={startEditReferenceBooks}
                                    className="ui-btn-secondary-sm"
                                  >
                                    <Edit2 className="h-4 w-4 text-slate-600 dark:text-slate-300" />
                                    <span>Edit</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          {editingSection === "reference_books" ? (
                            <div className="mt-3 space-y-3">
                              {referenceBooksDraft.map((t) => (
                                <div key={t.id} className="ui-subcard space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <input
                                      type="text"
                                      value={t.title}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setReferenceBooksDraft(
                                          referenceBooksDraft.map((item) =>
                                            item.id === t.id
                                              ? { ...item, title: val }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-input-sm flex-1 font-semibold"
                                      placeholder="Reference Book Title"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteReferenceBookRow(t.id)
                                      }
                                      className="ui-btn-icon-danger"
                                      title="Delete Reference Book"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    value={t.authorsStr}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setReferenceBooksDraft(
                                        referenceBooksDraft.map((item) =>
                                          item.id === t.id
                                            ? { ...item, authorsStr: val }
                                            : item,
                                        ),
                                      );
                                    }}
                                    className="ui-input-sm"
                                    placeholder="Authors (comma-separated)"
                                  />
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={t.publisher ?? ""}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setReferenceBooksDraft(
                                          referenceBooksDraft.map((item) =>
                                            item.id === t.id
                                              ? { ...item, publisher: val }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-input-sm"
                                      placeholder="Publisher"
                                    />
                                    <input
                                      type="number"
                                      value={t.publication_year ?? ""}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setReferenceBooksDraft(
                                          referenceBooksDraft.map((item) =>
                                            item.id === t.id
                                              ? {
                                                ...item,
                                                publication_year: val,
                                              }
                                              : item,
                                          ),
                                        );
                                      }}
                                      className="ui-input-sm"
                                      placeholder="Year"
                                    />
                                  </div>
                                </div>
                              ))}
                              {referenceBooksDraft.length === 0 && (
                                <p className="py-3 text-center text-xs italic text-slate-400">
                                  No reference books. Click &apos;Add&apos; to
                                  record one.
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="mt-3 space-y-2.5">
                              {(currentExt?.reference_books ?? []).map(
                                (b: any, idx: number) => (
                                  <div key={idx} className="ui-subcard">
                                    <p className="section-ti-sec">
                                      {b.title}
                                    </p>
                                    <p className="section-mini-cap mt-1">
                                      {Array.isArray(b.authors)
                                        ? b.authors.join(", ")
                                        : b.authors}{" "}
                                      {b.publisher ? `— ${b.publisher}` : ""}{" "}
                                      {b.publication_year
                                        ? `(${b.publication_year})`
                                        : ""}
                                    </p>
                                  </div>
                                ),
                              )}
                              {(!currentExt?.reference_books ||
                                currentExt.reference_books.length === 0) && (
                                  <p className="no-content-text">
                                    No reference books recorded.
                                  </p>
                                )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Column: Curriculum Hierarchy */}
                      <div
                        className={`space-y-4 ${splitScreenView
                          ? ""
                          : "lg:col-span-7 lg:sticky lg:top-4 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pr-1.5 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300/80 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700"
                          }`}
                      >
                        <div className="ui-card">
                          <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <div className="flex items-center gap-3">
                              <BookOpen className="h-5 w-5 shrink-0 text-color2 dark:text-indigo-400" />
                              <div>
                                <h3 className="section-ti">
                                  Curriculum Hierarchy (Units, Topics &
                                  Subtopics)
                                </h3>
                                <p className="section-mini-cap">
                                  {units.length} Units &bull; Structured
                                  hierarchical teaching units
                                </p>
                              </div>
                            </div>

                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openUnitModal("add")}
                                className="ui-btn-primary-sm"
                              >
                                <Plus className="h-4 w-4" />
                                <span>Add Unit</span>
                              </button>
                            )}
                          </div>

                          <div className="mt-4 space-y-4">
                            {units.map((u: any, uIdx: number) => {
                              const unitKey = u.id ?? uIdx;
                              const isCollapsed = Boolean(
                                collapsedUnits[unitKey],
                              );
                              return (
                                <div key={unitKey} className="bg-white p-2 space-y-3">
                                  <div className="unit-header-bar">
                                    <div className="flex min-w-[200px] flex-1 items-center gap-3">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleUnitCollapse(unitKey)
                                        }
                                        className="ui-bar-icon-btn"
                                        title={
                                          isCollapsed
                                            ? "Expand Unit"
                                            : "Collapse Unit"
                                        }
                                      >
                                        {isCollapsed ? (
                                          <ChevronDown className="h-4 w-4" />
                                        ) : (
                                          <ChevronUp className="h-4 w-4" />
                                        )}
                                      </button>
                                      <span className="pill-style ">
                                        Unit {u.unit_number}
                                      </span>
                                      <h4 className="truncate text-xs font-bold uppercase tracking-wide !text-white sm:text-[13px]">
                                        {u.unit_title}
                                      </h4>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2">
                                      <span className="pill-style">
                                        {u.theory_hours ?? 0} Th /{" "}
                                        {u.lab_hours ?? 0} Lab
                                      </span>
                                      {canEdit && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openTopicModal("add", u.id)
                                            }
                                            className="ui-bar-btn"
                                            title="Add Topic to this Unit"
                                          >
                                            <Plus className="h-3 w-3" />
                                            <span>Add Topic</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openUnitModal("edit", u)
                                            }
                                            className="ui-bar-icon-btn"
                                            title="Edit Unit"
                                          >
                                            <Edit2 className="h-4 w-4" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleDeleteUnit(u.id)
                                            }
                                            className="ui-bar-icon-btn-danger"
                                            title="Delete Unit"
                                          >
                                            <Trash2 className="h-4 w-4" />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  {!isCollapsed && (
                                    <div className="space-y-2.5">
                                      {u.unit_overview && (
                                        <div className="rounded-xl border border-indigo-100/80 bg-indigo-50/40 px-4 py-2 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                                          {u.unit_overview}
                                        </div>
                                      )}

                                      {(u.topics ?? []).map(
                                        (t: any, tIdx: number) => {
                                          const topicHours =
                                            t.hours ??
                                            t.estimated_hours ??
                                            t.theory_hours;
                                          return (
                                            <div
                                              key={t.id ?? tIdx}
                                              className="ui-card"
                                            >
                                              <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div className="flex min-w-0 flex-1 items-start gap-3">
                                                  <Network className="mt-0.5 h-5 w-5 shrink-0 text-color2 dark:text-blue-400" />
                                                  <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                      <span className="section-ti-sec">
                                                        {t.topic_code
                                                          ? `${t.topic_code}  `
                                                          : ""}
                                                        {t.topic_name}
                                                      </span>
                                                      {t.knowledge_level && (
                                                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold !text-indigo-700 dark:bg-indigo-950/60 dark:!text-indigo-300">
                                                          {t.knowledge_level}
                                                        </span>
                                                      )}
                                                    </div>

                                                    {t.topic_description && (
                                                      <p className="section-mini-cap mt-1">
                                                        {t.topic_description}
                                                      </p>
                                                    )}

                                                    {(t.subtopics?.length ??
                                                      0) > 0 && (
                                                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                                          {(
                                                            t.subtopics ?? []
                                                          ).map(
                                                            (
                                                              st: any,
                                                              stIdx: number,
                                                            ) => (
                                                              <div
                                                                key={
                                                                  st.id ?? stIdx
                                                                }
                                                                title={
                                                                  st.subtopic_description ||
                                                                  st.subtopic_name
                                                                }
                                                                className="ui-chip"
                                                              >
                                                                <span className="ui-chip-label">
                                                                  {st.subtopic_code
                                                                    ? `${st.subtopic_code}  `
                                                                    : ""}
                                                                  {
                                                                    st.subtopic_name
                                                                  }
                                                                </span>
                                                                {canEdit && (
                                                                  <span className="ui-chip-actions">
                                                                    <button
                                                                      type="button"
                                                                      onClick={() =>
                                                                        openSubtopicModal(
                                                                          "edit",
                                                                          t.id,
                                                                          st,
                                                                        )
                                                                      }
                                                                      className="ui-chip-btn"
                                                                      title="Edit Subtopic"
                                                                    >
                                                                      <Edit2 className="h-3 w-3" />
                                                                    </button>
                                                                    <button
                                                                      type="button"
                                                                      onClick={() =>
                                                                        handleDeleteSubtopic(
                                                                          st.id,
                                                                        )
                                                                      }
                                                                      className="ui-chip-btn-danger"
                                                                      title="Delete Subtopic"
                                                                    >
                                                                      <Trash2 className="h-3 w-3" />
                                                                    </button>
                                                                  </span>
                                                                )}
                                                              </div>
                                                            ),
                                                          )}
                                                        </div>
                                                      )}
                                                  </div>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-2">
                                                  {topicHours !== undefined &&
                                                    topicHours !== null &&
                                                    topicHours !== "" && (
                                                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold !text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/50 dark:!text-indigo-300">
                                                        <Clock className="h-3 w-3" />
                                                        <span className="text-[11px] font-semibold !text-indigo-700 dark:!text-indigo-300">
                                                          {topicHours} Hours
                                                        </span>
                                                      </span>
                                                    )}
                                                  {canEdit && (
                                                    <>
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          openSubtopicModal(
                                                            "add",
                                                            t.id,
                                                          )
                                                        }
                                                        className="ui-btn-pill-soft"
                                                        title="Add Subtopic under this Topic"
                                                      >
                                                        <Plus className="h-4 w-4" />
                                                        <span>
                                                          Add Subtopic
                                                        </span>
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          openTopicModal(
                                                            "edit",
                                                            u.id,
                                                            t,
                                                          )
                                                        }
                                                        className="ui-btn-icon-edit"
                                                        title="Edit Topic"
                                                      >
                                                        <Edit2 className="h-4 w-4" />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          handleDeleteTopic(
                                                            t.id,
                                                          )
                                                        }
                                                        className="ui-btn-icon-danger"
                                                        title="Delete Topic"
                                                      >
                                                        <Trash2 className="h-4 w-4" />
                                                      </button>
                                                    </>
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        },
                                      )}

                                      {(!u.topics || u.topics.length === 0) && (
                                        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-3.5 text-center text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800">
                                          <span>
                                            No topics in this unit yet.
                                          </span>
                                          {canEdit && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                openTopicModal("add", u.id)
                                              }
                                              className="ui-btn-ghost ml-2"
                                            >
                                              + Add Topic
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            {units.length === 0 && (
                              <div className="ui-empty-state">
                                <p className="section-ti-sec">
                                  No curriculum units recorded
                                </p>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => openUnitModal("add")}
                                    className="ui-btn-primary-sm mt-3"
                                  >
                                    <Plus className="h-4 w-4" />
                                    <span>Create First Unit</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "copo" && (
              <div className="space-y-4">
                {renderVersionCards("copo")}

                {!currentCopo && (
                  <div className="ui-card-compact flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3">
                      <div className="ui-icon-badge">
                        <GraduationCap />
                      </div>
                      <div>
                        <h3 className="section-ti">
                          Course Outcome to Program Outcome (CO-PO) Correlation
                          Matrix
                        </h3>
                        <p className="section-mini-cap">
                          Accreditation correlation matrix (1 = Low, 2 = Medium,
                          3 = High, 0 = None)
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isCoord && (
                        <button
                          type="button"
                          onClick={openGenerateCopoModal}
                          disabled={
                            isCopoBusy || actionLoading === "generate_copo"
                          }
                          className="ui-btn-primary-sm"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {isCopoBusy
                              ? "Generating..."
                              : "Generate CO-PO Mapping"}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {Object.keys(copoDirtyCells).length > 0 && (
                  <div className="flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/80 p-3.5 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-color2 dark:text-indigo-400" />
                      <span className="ui-body-text">
                        You have{" "}
                        <strong>{Object.keys(copoDirtyCells).length}</strong>{" "}
                        unsaved matrix cell change(s).
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCopoDirtyCells({})}
                        className="ui-btn-secondary-sm"
                      >
                        Discard
                      </button>
                      <button
                        type="button"
                        onClick={saveCopoDeltaChanges}
                        disabled={savingCopoDelta}
                        className="ui-btn-success-sm"
                      >
                        <Save className="h-4 w-4" />
                        <span>
                          {savingCopoDelta ? "Saving..." : "Save Changes"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {(sectionLoading.copo || loadingVersionDetail) &&
                  !currentCopo && (
                    <div className="ui-card flex flex-col items-center justify-center py-8 text-center">
                      <RefreshCw className="mb-2 h-6 w-6 animate-spin text-color2" />
                      <p className="section-ti-sec">Loading CO-PO matrix data...</p>
                      <p className="ui-muted-text mt-1">
                        Fetching latest correlation matrix
                      </p>
                    </div>
                  )}

                {!sectionLoading.copo &&
                  !loadingVersionDetail &&
                  (() => {
                    const isCurrentBusy = isBusyState(
                      currentCopo?.current_state,
                    );
                    const inProgressCopo = versionsCopo.find((c: any) =>
                      isBusyState(c.current_state),
                    );

                    if (isCurrentBusy) {
                      return renderGenerationLoadingScreen(
                        "CO-PO Correlation Matrix",
                        currentCopo.current_state,
                        currentCopo.version_number,
                      );
                    }
                    if (!currentCopo && inProgressCopo) {
                      return renderGenerationLoadingScreen(
                        "CO-PO Correlation Matrix",
                        inProgressCopo.current_state,
                        inProgressCopo.version_number,
                      );
                    }
                    return null;
                  })()}

                {!sectionLoading.copo &&
                  !loadingVersionDetail &&
                  !currentCopo &&
                  !versionsCopo.some((c: any) =>
                    isBusyState(c.current_state),
                  ) && (
                    <div className="ui-empty-state">
                      <Layers className="h-8 w-8 text-slate-400" />
                      <h3 className="section-ti mt-2.5">
                        {isCoord
                          ? versionsCopo.length > 0
                            ? "Select a Version to View"
                            : "No CO-PO Mapping Generated"
                          : "No Active CO-PO Mapping Available"}
                      </h3>
                      <p className="section-mini-cap mt-1 max-w-sm">
                        {isCoord
                          ? versionsCopo.length > 0
                            ? "Click 'View' on any version card above to load and inspect its correlation matrix."
                            : "Click 'Generate CO-PO Mapping' to trigger AI matrix generation based on an approved curriculum extraction."
                          : "There is no approved active CO-PO mapping version for this course yet."}
                      </p>
                      {isCoord && versionsCopo.length === 0 && (
                        <button
                          type="button"
                          onClick={openGenerateCopoModal}
                          disabled={isCopoBusy}
                          className="ui-btn-primary-sm mt-3"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>Generate CO-PO Mapping</span>
                        </button>
                      )}
                    </div>
                  )}

                {currentCopo &&
                  !isBusyState(currentCopo.current_state) &&
                  (() => {
                    const entries = currentCopo.matrix_entries ?? [];
                    const posMap = new Map<
                      number,
                      { po_id: number; po_code: string }
                    >();
                    const cosMap = new Map<
                      number,
                      {
                        course_outcome_id: number;
                        co_code: string;
                        description?: string;
                      }
                    >();
                    const cellMap = new Map<string, any>();
                    const extOutcomesMap = new Map<number, any>();
                    (currentExt?.outcomes ?? []).forEach((o: any) =>
                      extOutcomesMap.set(o.id, o),
                    );

                    entries.forEach((e: any) => {
                      if (!posMap.has(e.po_id)) {
                        posMap.set(e.po_id, {
                          po_id: e.po_id,
                          po_code: e.po_code ?? `PO${e.po_id}`,
                        });
                      }
                      if (!cosMap.has(e.course_outcome_id)) {
                        const extCo = extOutcomesMap.get(e.course_outcome_id);
                        cosMap.set(e.course_outcome_id, {
                          course_outcome_id: e.course_outcome_id,
                          co_code:
                            e.co_code ??
                            extCo?.co_code ??
                            `CO${e.course_outcome_id}`,
                          description: e.co_description ?? extCo?.description,
                        });
                      }
                      cellMap.set(`${e.course_outcome_id}_${e.po_id}`, e);
                    });

                    const posList = Array.from(posMap.values()).sort((a, b) => {
                      const numA =
                        parseInt(a.po_code.replace(/\D/g, "")) || a.po_id;
                      const numB =
                        parseInt(b.po_code.replace(/\D/g, "")) || b.po_id;
                      return numA - numB;
                    });

                    const cosList = Array.from(cosMap.values()).sort((a, b) => {
                      const numA =
                        parseInt(a.co_code.replace(/\D/g, "")) ||
                        a.course_outcome_id;
                      const numB =
                        parseInt(b.co_code.replace(/\D/g, "")) ||
                        b.course_outcome_id;
                      return numA - numB;
                    });

                    const canEditMatrix = Boolean(
                      (isCoord || perms.can_edit) && currentCopo,
                    );

                    return (
                      <div className="space-y-4">
                        <div className="ui-card overflow-x-auto">
                          {/* Streamlined Header Bar */}
                          <div className="space-y-1.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <div className="ui-icon-badge">
                                  <GraduationCap />
                                </div>
                                <h3 className="section-ti">
                                  Course Outcome to Program Outcome (CO-PO)
                                  Correlation Matrix
                                </h3>
                                <span className="section-mini-cap">
                                  ({cosList.length} COs × {posList.length} POs)
                                </span>
                                {currentCopo?.is_approved ? (
                                  <span className="ui-badge-success">
                                    <CheckCircle2 className="h-4 w-4" />
                                    Approved
                                  </span>
                                ) : (
                                  <span className="ui-badge-warning">
                                    Draft Version {currentCopo?.version_number}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {isCoord && (
                                  <button
                                    type="button"
                                    onClick={openGenerateCopoModal}
                                    disabled={
                                      isCopoBusy ||
                                      actionLoading === "generate_copo"
                                    }
                                    className="ui-btn-primary-sm"
                                  >
                                    {isCopoBusy
                                      ? "Generating..."
                                      : "Generate CO-PO Mapping"}
                                  </button>
                                )}

                                {isCoord &&
                                  currentCopo &&
                                  !currentCopo.is_approved && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleApproveCopo(currentCopo.copo_id)
                                      }
                                      disabled={
                                        actionLoading ===
                                        `approve_copo_${currentCopo.copo_id}`
                                      }
                                      className="ui-btn-success-sm"
                                    >
                                      {actionLoading ===
                                        `approve_copo_${currentCopo.copo_id}`
                                        ? "Approving..."
                                        : "Approve CO-PO"}
                                    </button>
                                  )}

                                {isCoord &&
                                  currentCopo &&
                                  currentCopo.is_approved &&
                                  !currentCopo.is_active && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleActivateCopo(currentCopo.copo_id)
                                      }
                                      disabled={
                                        actionLoading ===
                                        `activate_copo_${currentCopo.copo_id}`
                                      }
                                      className="ui-btn-primary-sm"
                                    >
                                      {actionLoading ===
                                        `activate_copo_${currentCopo.copo_id}`
                                        ? "Activating..."
                                        : "Set as Active"}
                                    </button>
                                  )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-600">
                              <div>
                                {canEditMatrix ? (
                                  <span className="ui-badge-code">
                                    Click any cell to edit score & justification
                                  </span>
                                ) : (
                                  <span className="text-xs font-medium text-slate-600">
                                    Matrix is read-only
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                                <span className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-slate-200">
                                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />{" "}
                                  3 = High
                                </span>
                                <span className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-slate-200">
                                  <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />{" "}
                                  2 = Medium
                                </span>
                                <span className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-slate-200">
                                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />{" "}
                                  1 = Low
                                </span>
                                <span className="flex items-center gap-1.5 font-semibold text-gray-900 dark:text-slate-200">
                                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />{" "}
                                  0 = None
                                </span>
                              </div>
                            </div>
                          </div>

                          <table className="ui-table">
                            <thead>
                              <tr>
                                <th className="w-20">
                                  CO
                                </th>
                                <th className="min-w-[180px]">
                                  Outcome Description
                                </th>
                                {posList.map((po) => (
                                  <th
                                    key={po.po_id}
                                    className="w-14 text-center"
                                  >
                                    {po.po_code}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {cosList.map((co) => (
                                <tr key={co.course_outcome_id}>
                                  <td className="ui-table-code">
                                    {co.co_code}
                                  </td>
                                  <td className="ui-body-text max-w-sm">
                                    {co.description ?? "—"}
                                  </td>
                                  {posList.map((po) => {
                                    const entry = cellMap.get(
                                      `${co.course_outcome_id}_${po.po_id}`,
                                    );
                                    if (!entry) {
                                      return (
                                        <td
                                          key={po.po_id}
                                          className="!py-3.5 px-1 text-center text-slate-400"
                                        >
                                          —
                                        </td>
                                      );
                                    }
                                    const dirty = copoDirtyCells[entry.id];
                                    const currentVal =
                                      dirty !== undefined
                                        ? dirty.matrix_value
                                        : entry.matrix_value ?? 0;
                                    const currentJust =
                                      dirty?.justification !== undefined
                                        ? dirty.justification
                                        : entry.justification ?? "";
                                    const isDirty = dirty !== undefined;

                                    let colorClass =
                                      "bg-slate-100 text-slate-600 border-slate-300/80 font-semibold dark:bg-slate-800 dark:text-slate-400";
                                    if (currentVal === 3)
                                      colorClass =
                                        "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 font-bold";
                                    else if (currentVal === 2)
                                      colorClass =
                                        "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950 dark:text-sky-300 font-bold";
                                    else if (currentVal === 1)
                                      colorClass =
                                        "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 font-bold";

                                    return (
                                      <td
                                        key={po.po_id}
                                        className="!py-3.5 px-1 text-center"
                                      >
                                        <button
                                          type="button"
                                          disabled={!canEditMatrix}
                                          onClick={() =>
                                            setCopoEditingCell({
                                              id: entry.id,
                                              co_code: co.co_code,
                                              po_code: po.po_code,
                                              matrix_value: currentVal,
                                              justification: currentJust,
                                            })
                                          }
                                          title={
                                            currentJust
                                              ? `${co.co_code} → ${po.po_code}: ${currentJust}`
                                              : `${co.co_code} → ${po.po_code} (${currentVal})`
                                          }
                                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border text-[13px] transition ${colorClass} ${canEditMatrix
                                            ? "cursor-pointer hover:scale-110 hover:shadow-sm"
                                            : "cursor-default"
                                            } ${isDirty
                                              ? "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900"
                                              : ""
                                            }`}
                                        >
                                          {currentVal}
                                        </button>
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="ui-card">
                          <div className="ui-card-header">
                            <div className="flex items-center gap-2.5">
                              <div className="ui-icon-badge">
                                <Sparkles />
                              </div>
                              <h4 className="section-ti">
                                Matrix Correlation Justifications (
                                {
                                  entries.filter(
                                    (e: any) =>
                                      Boolean(e.justification) ||
                                      Boolean(
                                        copoDirtyCells[e.id]?.justification,
                                      ),
                                  ).length
                                }
                                )
                              </h4>
                            </div>
                          </div>
                          <div
                            className={`mt-3 grid max-h-80 gap-2.5 overflow-y-auto pr-1 ${splitScreenView
                              ? "grid-cols-1 sm:grid-cols-2"
                              : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
                              }`}
                          >
                            {entries
                              .filter(
                                (e: any) =>
                                  Boolean(
                                    copoDirtyCells[e.id]?.justification,
                                  ) || Boolean(e.justification),
                              )
                              .map((e: any) => {
                                const val =
                                  copoDirtyCells[e.id]?.matrix_value ??
                                  e.matrix_value;
                                const just =
                                  copoDirtyCells[e.id]?.justification ??
                                  e.justification;
                                return (
                                  <div key={e.id} className="ui-subcard">
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="section-ti-sec !text-indigo-700 dark:!text-indigo-400">
                                        {e.co_code ??
                                          `CO${e.course_outcome_id}`}{" "}
                                        → {e.po_code ?? `PO${e.po_id}`}
                                      </span>
                                      <span className="ui-badge-code">
                                        Level {val}
                                      </span>
                                    </div>
                                    <p className="ui-body-text mt-2.5">
                                      {just}
                                    </p>
                                  </div>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
              </div>
            )}

            {activeTab === "copso" && (
              <CoPsoMappingSection
                courseId={courseIdParam || 1}
                courseTitle={course?.course_title}
                courseCode={course?.course_code}
                isCoord={isCoord}
                approvedExtractionId={
                  prioritizedExt?.extractions_id || currentExt?.extractions_id
                }
              />
            )}

            {activeTab === "pedagogy" && (
              <div className="space-y-4">
                {renderVersionCards("pedagogy")}

                <div className="ui-card-compact flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3">
                    <div className="ui-icon-badge">
                      <Presentation />
                    </div>
                    <div>
                      <h3 className="section-ti">
                        Instructional Strategies & Topic Delivery Methods
                      </h3>
                      <p className="section-mini-cap">
                        Suggested pedagogical approaches, activity models, and
                        learning modes
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {currentPedagogy?.is_approved ? (
                      <span className="ui-badge-success">
                        <CheckCircle2 />
                        Pedagogy Approved
                      </span>
                    ) : currentPedagogy ? (
                      <span className="ui-badge-warning">
                        Draft Version {currentPedagogy.version_number}
                      </span>
                    ) : null}

                    {isCoord && (
                      <button
                        type="button"
                        onClick={openGeneratePedagogyModal}
                        disabled={
                          isPedagogyBusy ||
                          actionLoading === "generate_pedagogy"
                        }
                        className="ui-btn-primary-sm"
                      >
                        {isPedagogyBusy ? "Generating..." : "Generate Pedagogy"}
                      </button>
                    )}

                    {isCoord &&
                      currentPedagogy &&
                      !currentPedagogy.is_approved && (
                        <button
                          type="button"
                          onClick={() =>
                            handleApprovePedagogy(currentPedagogy.pedagogy_id)
                          }
                          disabled={
                            actionLoading ===
                            `approve_pedagogy_${currentPedagogy.pedagogy_id}`
                          }
                          className="ui-btn-success-sm"
                        >
                          {actionLoading ===
                            `approve_pedagogy_${currentPedagogy.pedagogy_id}`
                            ? "Approving..."
                            : "Approve Pedagogy"}
                        </button>
                      )}

                    {isCoord &&
                      currentPedagogy &&
                      currentPedagogy.is_approved &&
                      !currentPedagogy.is_active && (
                        <button
                          type="button"
                          onClick={() =>
                            handleActivatePedagogy(currentPedagogy.pedagogy_id)
                          }
                          disabled={
                            actionLoading ===
                            `activate_pedagogy_${currentPedagogy.pedagogy_id}`
                          }
                          className="ui-btn-primary-sm"
                        >
                          {actionLoading ===
                            `activate_pedagogy_${currentPedagogy.pedagogy_id}`
                            ? "Activating..."
                            : "Set as Active"}
                        </button>
                      )}
                  </div>
                </div>

                {(sectionLoading.pedagogy || loadingVersionDetail) &&
                  !currentPedagogy && (
                    <div className="ui-card flex flex-col items-center justify-center py-8 text-center">
                      <RefreshCw className="mb-2 h-6 w-6 animate-spin text-color2" />
                      <p className="section-ti-sec">
                        Loading pedagogy suggestions...
                      </p>
                      <p className="ui-muted-text mt-1">
                        Fetching latest instructional strategies
                      </p>
                    </div>
                  )}

                {!sectionLoading.pedagogy &&
                  !loadingVersionDetail &&
                  (() => {
                    const isCurrentBusy = isBusyState(
                      currentPedagogy?.current_state,
                    );
                    const inProgressPedagogy = versionsPedagogies.find(
                      (p: any) => isBusyState(p.current_state),
                    );

                    if (isCurrentBusy) {
                      return renderGenerationLoadingScreen(
                        "Instructional Pedagogy",
                        currentPedagogy.current_state,
                        currentPedagogy.version_number,
                      );
                    }
                    if (!currentPedagogy && inProgressPedagogy) {
                      return renderGenerationLoadingScreen(
                        "Instructional Pedagogy",
                        inProgressPedagogy.current_state,
                        inProgressPedagogy.version_number,
                      );
                    }
                    return null;
                  })()}

                {!sectionLoading.pedagogy &&
                  !loadingVersionDetail &&
                  !currentPedagogy &&
                  !versionsPedagogies.some((p: any) =>
                    isBusyState(p.current_state),
                  ) && (
                    <div className="ui-empty-state">
                      <Presentation className="h-8 w-8 text-slate-400" />
                      <h3 className="section-ti mt-2.5">
                        {isCoord
                          ? versionsPedagogies.length > 0
                            ? "Select a Version to View"
                            : "No Pedagogy Generated"
                          : "No Active Pedagogy Available"}
                      </h3>
                      <p className="section-mini-cap mt-1 max-w-sm">
                        {isCoord
                          ? versionsPedagogies.length > 0
                            ? "Click 'View' on any version card above to load and inspect topic-level teaching delivery methods."
                            : "Click 'Generate Pedagogy' to automatically synthesize topic-level teaching delivery methods based on an approved curriculum extraction."
                          : "There is no approved active pedagogy strategy version for this course yet."}
                      </p>
                      {isCoord && versionsPedagogies.length === 0 && (
                        <button
                          type="button"
                          onClick={openGeneratePedagogyModal}
                          disabled={isPedagogyBusy}
                          className="ui-btn-primary-sm mt-3"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>Generate Pedagogy</span>
                        </button>
                      )}
                    </div>
                  )}

                {currentPedagogy &&
                  !isBusyState(currentPedagogy.current_state) &&
                  (() => {
                    const unitsList = currentExt?.units ?? [];
                    const topicSuggestions =
                      currentPedagogy.topic_suggestions ?? [];
                    const sugByTopicId = new Map<number, any>();
                    topicSuggestions.forEach((s: any) =>
                      sugByTopicId.set(s.topic_id, s),
                    );

                    const canEditPedagogy = Boolean(
                      (isCoord || perms.can_edit) && currentPedagogy,
                    );
                    const renderedSugIds = new Set<number>();
                    const hasUnits = unitsList.length > 0;

                    const BLOOM_LEVELS = [
                      "K1 - Remember",
                      "K2 - Understand",
                      "K3 - Apply",
                      "K4 - Analyze",
                      "K5 - Evaluate",
                      "K6 - Create",
                    ];

                    const STRATEGY_DEFS = [
                      {
                        idx: 1 as const,
                        label: "1. Primary Strategy",
                        badgeClass: "ui-badge-success",
                        cardBorder:
                          "border-emerald-200/80 dark:border-emerald-900/60",
                        editBg:
                          "border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/20",
                        methodColor:
                          "section-mini-cap",
                        defaultName: "Direct Instruction & Discussion",
                        defaultBloom: "K2 - Understand",
                        namePlaceholder: "e.g. Direct Instruction & Discussion",
                        methodPlaceholder: "e.g. Chalk & Talk, Interactive Slides",
                      },
                      {
                        idx: 2 as const,
                        label: "2. Alternative Strategy 1",
                        badgeClass: "ui-badge-info",
                        cardBorder: "border-sky-200/80 dark:border-sky-900/60",
                        editBg:
                          "border-sky-200 bg-sky-50/30 dark:border-sky-900/50 dark:bg-sky-950/20",
                        methodColor: "section-mini-cap",
                        defaultName: "Collaborative Problem Solving",
                        defaultBloom: "K3 - Apply",
                        namePlaceholder: "e.g. Collaborative Problem Solving",
                        methodPlaceholder: "e.g. Think-Pair-Share, Case Study",
                      },
                      {
                        idx: 3 as const,
                        label: "3. Alternative Strategy 2",
                        badgeClass: "ui-badge-purple",
                        cardBorder:
                          "border-violet-200/80 dark:border-violet-900/60",
                        editBg:
                          "border-violet-200 bg-violet-50/30 dark:border-violet-900/50 dark:bg-violet-950/20",
                        methodColor: "section-mini-cap",
                        defaultName: "Flipped Classroom / Project Work",
                        defaultBloom: "K4 - Analyze",
                        namePlaceholder: "e.g. Flipped Classroom / Project Work",
                        methodPlaceholder: "e.g. Guided Lab / Demo",
                      },
                    ];

                    const renderStrategyCards = (sug: any) => (
                      <div
                        className={`grid gap-3 ${splitScreenView
                          ? "grid-cols-1"
                          : "grid-cols-1 md:grid-cols-3"
                          }`}
                      >
                        {STRATEGY_DEFS.map((st) => {
                          const nameKey = `pedagogy_suggested_${st.idx}`;
                          const bloomKey = `bloom_level_${st.idx}`;
                          const methodKey = `methodology_${st.idx}`;
                          const descKey = `description_${st.idx}`;
                          return (
                            <div
                              key={st.idx}
                              className={`ui-card !p-3.5 flex flex-col justify-between ${st.cardBorder}`}
                            >
                              <div>
                                <div className="mb-2 flex items-center justify-between gap-1">
                                  <span className={st.badgeClass}>
                                    {st.label}
                                  </span>
                                  {sug[bloomKey] && (
                                    <span className="ui-badge-code">
                                      {sug[bloomKey]}
                                    </span>
                                  )}
                                </div>
                                <h5 className="section-ti-sec">
                                  {sug[nameKey] ?? st.defaultName}
                                </h5>
                                {sug[methodKey] && (
                                  <p
                                    className={`section-mini-cap mt-1 ${st.methodColor}`}
                                  >
                                    {sug[methodKey]}
                                  </p>
                                )}
                                {sug[descKey] && (
                                  <p className="ui-body-text mt-1.5">
                                    {sug[descKey]}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );

                    const renderEditingForm = (sug: any) => (
                      <div className="ui-card space-y-4">
                        <div className="ui-card-header">
                          <h5 className="section-ti">
                            Edit Strategies for:{" "}
                            {sug.topic_name || `Topic #${sug.topic_id}`}
                          </h5>
                          <span className="section-mini-cap">
                            Specify 3 pedagogical delivery methods
                          </span>
                        </div>

                        <div
                          className={`grid gap-3 ${splitScreenView
                            ? "grid-cols-1"
                            : "grid-cols-1 md:grid-cols-3"
                            }`}
                        >
                          {STRATEGY_DEFS.map((st) => {
                            const nameKey = `pedagogy_suggested_${st.idx}`;
                            const bloomKey = `bloom_level_${st.idx}`;
                            const methodKey = `methodology_${st.idx}`;
                            const descKey = `description_${st.idx}`;
                            return (
                              <div
                                key={st.idx}
                                className={`space-y-2.5 rounded-xl border p-3.5 ${st.editBg}`}
                              >
                                <span className={st.badgeClass}>
                                  {st.label}
                                </span>
                                <div>
                                  <label className="ui-label">
                                    Strategy Name
                                  </label>
                                  <input
                                    type="text"
                                    value={pedagogyDraft[nameKey] ?? ""}
                                    onChange={(e) =>
                                      setPedagogyDraft({
                                        ...pedagogyDraft,
                                        [nameKey]: e.target.value,
                                      })
                                    }
                                    placeholder={st.namePlaceholder}
                                    className="ui-input"
                                  />
                                </div>
                                <div>
                                  <label className="ui-label">
                                    Bloom&apos;s Level
                                  </label>
                                  <StyledSelect
                                    value={
                                      pedagogyDraft[bloomKey] ?? st.defaultBloom
                                    }
                                    onChange={(e) =>
                                      setPedagogyDraft({
                                        ...pedagogyDraft,
                                        [bloomKey]: e.target.value,
                                      })
                                    }
                                    className="ui-select mt-1 w-full !rounded-xl"
                                  >
                                    {BLOOM_LEVELS.map((lvl) => (
                                      <option key={lvl} value={lvl}>
                                        {lvl}
                                      </option>
                                    ))}
                                  </StyledSelect>
                                </div>
                                <div>
                                  <label className="ui-label">Methodology</label>
                                  <input
                                    type="text"
                                    value={pedagogyDraft[methodKey] ?? ""}
                                    onChange={(e) =>
                                      setPedagogyDraft({
                                        ...pedagogyDraft,
                                        [methodKey]: e.target.value,
                                      })
                                    }
                                    placeholder={st.methodPlaceholder}
                                    className="ui-input"
                                  />
                                </div>
                                <div>
                                  <label className="ui-label">Description</label>
                                  <textarea
                                    rows={2}
                                    value={pedagogyDraft[descKey] ?? ""}
                                    onChange={(e) =>
                                      setPedagogyDraft({
                                        ...pedagogyDraft,
                                        [descKey]: e.target.value,
                                      })
                                    }
                                    placeholder="Brief strategy description"
                                    className="ui-input"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => savePedagogyTopic(sug.id)}
                            disabled={savingPedagogyTopic}
                            className="ui-btn-success-sm"
                          >
                            <Save className="h-3 w-3" />
                            <span>
                              {savingPedagogyTopic
                                ? "Saving..."
                                : "Save Strategies"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPedagogyTopicId(null)}
                            disabled={savingPedagogyTopic}
                            className="ui-btn-secondary-sm"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    );

                    const renderTopicItem = (
                      topicName: string,
                      seqLabel: string,
                      sug: any,
                      key: any,
                    ) => (
                      <div
                        key={key}
                        className="ui-subcard space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2  pb-2 dark:border-slate-700">
                          <div className="flex items-center gap-2">
                            <span className="ui-badge-code">
                              {seqLabel}
                            </span>
                            <span className="section-ti">
                              {topicName}
                            </span>
                          </div>
                          {canEditPedagogy &&
                            sug &&
                            editingPedagogyTopicId !== sug.id && (
                              <button
                                type="button"
                                onClick={() => startEditPedagogyTopic(sug)}
                                className="ui-btn-secondary-sm"
                              >
                                <Edit2 className="h-3 w-3 text-indigo-500" />
                                <span>Edit Strategies</span>
                              </button>
                            )}
                        </div>

                        {sug ? (
                          editingPedagogyTopicId === sug.id ? (
                            renderEditingForm(sug)
                          ) : (
                            renderStrategyCards(sug)
                          )
                        ) : (
                          <div className="no-content-text rounded-xl border border-dashed border-slate-200 p-3 text-center dark:border-slate-700">
                            No pedagogy strategies recorded for this topic.
                          </div>
                        )}
                      </div>
                    );

                    const unitsWithTopics = hasUnits
                      ? unitsList.filter(
                        (u: any) => (u.topics?.length ?? 0) > 0,
                      )
                      : [];
                    const showByUnits = unitsWithTopics.length > 0;

                    return (
                      <div className="space-y-4">
                        {showByUnits ? (
                          <>
                            {unitsWithTopics.map((unit: any, uIdx: number) => {
                              const uTopics = unit.topics ?? [];
                              return (
                                <div
                                  key={unit.id ?? uIdx}
                                  className="ui-card space-y-3"
                                >
                                  <div className="ui-card-header">
                                    <div className="flex items-center gap-2.5">
                                      <span className="ui-badge-code">
                                        Unit {unit.unit_number}
                                      </span>
                                      <h4 className="section-ti">
                                        {unit.unit_title}
                                      </h4>
                                    </div>
                                  </div>

                                  <div className="space-y-2.5">
                                    {uTopics.map((topic: any, tIdx: number) => {
                                      const sug = sugByTopicId.get(topic.id);
                                      if (sug) renderedSugIds.add(sug.id);
                                      const topicLabel = `Topic ${unit.unit_number
                                        }.${topic.learning_sequence ?? tIdx + 1}`;
                                      return renderTopicItem(
                                        topic.topic_name,
                                        topicLabel,
                                        sug,
                                        topic.id ?? tIdx,
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}

                            {/* Any unmatched topic suggestions */}
                            {(() => {
                              const unmatched = topicSuggestions.filter(
                                (s: any) => !renderedSugIds.has(s.id),
                              );
                              if (unmatched.length === 0) return null;
                              return (
                                <div className="ui-card space-y-3">
                                  <div className="ui-card-header">
                                    <h4 className="section-ti">
                                      Additional Topic Strategies
                                    </h4>
                                  </div>
                                  <div className="space-y-2.5">
                                    {unmatched.map((sug: any, sIdx: number) => {
                                      const topicName =
                                        sug.topic_name ||
                                        `Topic #${sug.topic_id}`;
                                      return renderTopicItem(
                                        topicName,
                                        `Topic ${sIdx + 1}`,
                                        sug,
                                        sug.id ?? sIdx,
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}
                          </>
                        ) : topicSuggestions.length > 0 ? (
                          /* Fallback when units are not structured or not loaded: render topic suggestions directly! */
                          <div className="ui-card space-y-3">
                            <div className="ui-card-header">
                              <h4 className="section-ti">
                                Curriculum Topic Delivery Strategies (
                                {topicSuggestions.length})
                              </h4>
                            </div>
                            <div className="space-y-2.5">
                              {topicSuggestions.map(
                                (sug: any, sIdx: number) => {
                                  const topicName =
                                    sug.topic_name || `Topic #${sug.topic_id}`;
                                  return renderTopicItem(
                                    topicName,
                                    `Topic ${sIdx + 1}`,
                                    sug,
                                    sug.id ?? sIdx,
                                  );
                                },
                              )}
                            </div>
                          </div>
                        ) : (
                          /* Empty state */
                          <div className="ui-empty-state">
                            <Presentation className="h-8 w-8 text-slate-400" />
                            <h3 className="section-ti mt-2.5">
                              No Topic Strategies Recorded
                            </h3>
                            <p className="section-mini-cap mt-1">
                              No pedagogy suggestions have been generated for
                              this version yet.
                            </p>
                            {isCoord && (
                              <button
                                type="button"
                                onClick={openGeneratePedagogyModal}
                                disabled={isPedagogyBusy}
                                className="ui-btn-primary-sm mt-3"
                              >
                                <Sparkles className="h-4 w-4" />
                                <span>Generate Pedagogy</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
              </div>
            )}

            {activeTab === "lesson_plan" && (
              <div className="space-y-4">
                {renderVersionCards("lesson_plan")}

                <div className="ui-card-compact flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3">
                    <div className="ui-icon-badge">
                      <Calendar />
                    </div>
                    <div>
                      <h3 className="section-ti">
                        Lecture Plan, Hourly Allocation & Delivery Schedule
                      </h3>
                      <p className="section-mini-cap">
                        Target hours:{" "}
                        {currentLessonPlan?.target_total_hours ?? 45} Hrs
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {currentLessonPlan?.is_approved ? (
                      <span className="ui-badge-success">
                        <CheckCircle2 className="h-4 w-4" />
                        Lesson Plan Approved
                      </span>
                    ) : currentLessonPlan ? (
                      <span className="ui-badge-warning">
                        Draft Version {currentLessonPlan.version_number}
                      </span>
                    ) : null}

                    {isCoord && (
                      <button
                        type="button"
                        onClick={openGenerateLessonPlanModal}
                        disabled={
                          isLessonPlanBusy || actionLoading === "generate_lp"
                        }
                        className="ui-btn-primary-sm"
                      >
                        {isLessonPlanBusy
                          ? "Generating..."
                          : "Generate Lesson Plan"}
                      </button>
                    )}

                    {isCoord &&
                      currentLessonPlan &&
                      !currentLessonPlan.is_approved && (
                        <button
                          type="button"
                          onClick={() =>
                            handleApproveLessonPlan(
                              currentLessonPlan.lesson_plan_id,
                            )
                          }
                          disabled={
                            actionLoading ===
                            `approve_lesson_plan_${currentLessonPlan.lesson_plan_id}`
                          }
                          className="ui-btn-success-sm"
                        >
                          {actionLoading ===
                            `approve_lesson_plan_${currentLessonPlan.lesson_plan_id}`
                            ? "Approving..."
                            : "Approve Lesson Plan"}
                        </button>
                      )}

                    {isCoord &&
                      currentLessonPlan &&
                      currentLessonPlan.is_approved &&
                      !currentLessonPlan.is_active && (
                        <button
                          type="button"
                          onClick={() =>
                            handleActivateLessonPlan(
                              currentLessonPlan.lesson_plan_id,
                            )
                          }
                          disabled={
                            actionLoading ===
                            `activate_lesson_plan_${currentLessonPlan.lesson_plan_id}`
                          }
                          className="ui-btn-primary-sm"
                        >
                          {actionLoading ===
                            `activate_lesson_plan_${currentLessonPlan.lesson_plan_id}`
                            ? "Activating..."
                            : "Set as Active"}
                        </button>
                      )}
                  </div>
                </div>

                {(sectionLoading.lesson_plan || loadingVersionDetail) &&
                  !currentLessonPlan && (
                    <div className="ui-card flex flex-col items-center justify-center py-8 text-center">
                      <RefreshCw className="mb-2 h-6 w-6 animate-spin text-color2" />
                      <p className="section-ti-sec">
                        Loading lesson plan schedule...
                      </p>
                    </div>
                  )}

                {!sectionLoading.lesson_plan &&
                  !loadingVersionDetail &&
                  (() => {
                    const isCurrentBusy = isBusyState(
                      currentLessonPlan?.current_state,
                    );
                    const inProgressLessonPlan = versionsLessonPlans.find(
                      (l: any) => isBusyState(l.current_state),
                    );

                    if (isCurrentBusy) {
                      return renderGenerationLoadingScreen(
                        "Lesson Plan Timeline",
                        currentLessonPlan.current_state,
                        currentLessonPlan.version_number,
                      );
                    }
                    if (!currentLessonPlan && inProgressLessonPlan) {
                      return renderGenerationLoadingScreen(
                        "Lesson Plan Timeline",
                        inProgressLessonPlan.current_state,
                        inProgressLessonPlan.version_number,
                      );
                    }
                    return null;
                  })()}

                {currentLessonPlan &&
                  !isBusyState(currentLessonPlan.current_state) &&
                  (() => {
                    const slots = currentLessonPlan.topic_slots ?? [];
                    const groupsMap = new Map<
                      string,
                      { unitTitle: string; slots: any[]; totalHours: number }
                    >();

                    slots.forEach((slot: any) => {
                      const uKey = slot.unit_title ?? "Curriculum Topics";
                      if (!groupsMap.has(uKey)) {
                        groupsMap.set(uKey, {
                          unitTitle: uKey,
                          slots: [],
                          totalHours: 0,
                        });
                      }
                      const g = groupsMap.get(uKey)!;
                      g.slots.push(slot);
                      g.totalHours += Number(slot.time_allocated) || 0;
                    });

                    const groupsList = Array.from(groupsMap.values());
                    const canEditLp = Boolean(
                      (isCoord || perms.can_edit) && currentLessonPlan,
                    );

                    return (
                      <div className="space-y-4">
                        {groupsList.map((group, gIdx) => (
                          <div key={gIdx} className="ui-card space-y-3">
                            <div className="ui-card-header">
                              <div className="flex items-center gap-2.5">
                                <div className="ui-icon-badge">
                                  <BookOpen />
                                </div>
                                <h4 className="section-ti">{group.unitTitle}</h4>
                              </div>
                              <span className="ui-badge-code">
                                {formatMinutes(group.totalHours)} Total
                                Allocated
                              </span>
                            </div>

                            <div
                              className={`grid gap-3 ${splitScreenView
                                ? "grid-cols-1"
                                : "grid-cols-1 md:grid-cols-2"
                                }`}
                            >
                              {group.slots.map((slot: any, sIdx: number) => {
                                const isEditingThisSlot =
                                  editingLpSlotId === slot.id;

                                return (
                                  <div
                                    key={slot.id ?? sIdx}
                                    className="ui-subcard flex flex-col justify-between space-y-2"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="ui-badge-code">
                                          Slot #{sIdx + 1}
                                        </span>
                                        <span className="section-ti-sec">
                                          {slot.topic_name}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <span className="ui-badge-code">
                                          {formatMinutes(slot.time_allocated)}
                                        </span>
                                        {canEditLp && !isEditingThisSlot && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              startEditLpSlot(slot)
                                            }
                                            className="ui-btn-secondary-sm"
                                          >
                                            <Edit2 className="h-3 w-3 text-indigo-500" />
                                            <span>Edit Slot</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {isEditingThisSlot ? (
                                      <div className="space-y-3 rounded-xl border border-indigo-200 bg-white p-3 dark:border-indigo-900 dark:bg-slate-900">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                          <div>
                                            <label className="ui-label">
                                              Allocated Time (
                                              {formatMinutes(
                                                lpSlotDraft.time_allocated,
                                              )}
                                              )
                                            </label>
                                            <input
                                              type="number"
                                              min={0.1}
                                              step={0.05}
                                              value={lpSlotDraft.time_allocated}
                                              onChange={(e) =>
                                                setLpSlotDraft({
                                                  ...lpSlotDraft,
                                                  time_allocated: Number(
                                                    e.target.value,
                                                  ),
                                                })
                                              }
                                              className="ui-input"
                                            />
                                          </div>
                                        </div>
                                        <div className="flex items-center justify-end gap-2 pt-1">
                                          <button
                                            type="button"
                                            onClick={() => saveLpSlot(slot.id)}
                                            disabled={savingLpSlot}
                                            className="ui-btn-success-sm"
                                          >
                                            <Check className="h-3 w-3" />
                                            <span>
                                              {savingLpSlot
                                                ? "Saving..."
                                                : "Save"}
                                            </span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditingLpSlotId(null)
                                            }
                                            className="ui-btn-secondary-sm"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="rounded-xl border border-slate-100 bg-white px-3 py-2 dark:border-slate-700/70 dark:bg-slate-800/60">
                                        <span className="section-ti-sec">
                                          Activity:{" "}
                                        </span>
                                        <span className="ui-body-text">
                                          {slot.suggested_activity ??
                                            "Interactive lecture with hands-on practice"}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
              </div>
            )}

            {(activeTab === "mcq_generation" || activeTab === "mcq_viva") && (
              <div className="ui-card-bg  space-y-4">
                {/* MCQ & Viva Sub-navigation Toggle */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMcqSubTab("generator")}
                    className={`ui-tab-pill-2 ${mcqSubTab === "generator"
                      ? "ui-tab-pill-2-active"
                      : "ui-tab-pill-2-idle"
                      }`}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>AI MCQ Generator</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMcqSubTab("question_sets")}
                    className={`ui-tab-pill-2 ${mcqSubTab === "question_sets"
                      ? "ui-tab-pill-2-active"
                      : "ui-tab-pill-2-idle"
                      }`}
                  >
                    <Layers className="h-4 w-4" />
                    <span>Question Sets</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMcqSubTab("all_questions")}
                    className={`ui-tab-pill-2 ${mcqSubTab === "all_questions"
                      ? "ui-tab-pill-2-active"
                      : "ui-tab-pill-2-idle"
                      }`}
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>All Questions</span>
                  </button>
                </div>

                {mcqSubTab === "generator" && (
                  <SimplifiedMCQGenerator
                    courseId={courseIdParam || undefined}
                    courseCode={course?.course_code ?? "COURSE"}
                    courseTitle={course?.course_title ?? "Academic Course"}
                    hierarchyUnits={mcqHierarchyUnits}
                    loadingHierarchy={Boolean(
                      loadingHierarchyUnits ||
                      sectionLoading.syllabus ||
                      loading,
                    )}
                    onGenerate={handleSimplifiedMCQGenerate}
                    isGeneratingAI={isGeneratingMCQ || currentMcqGen.status === "generating"}
                    generationStatus={currentMcqGen.status}
                    generationError={currentMcqGen.error}
                    generatedCount={currentMcqGen.totalQuestions}
                    onViewBank={() => setMcqSubTab("all_questions")}
                  />
                )}

                {(mcqSubTab === "question_sets" || mcqSubTab === "all_questions") && (
                  <CourseQuestionBankTab
                    courseKey={String(courseIdParam || course?.course_code || "")}
                    courseCode={course?.course_code ?? "COURSE"}
                    courseTitle={course?.course_title ?? "Academic Course"}
                    courseUnits={mcqHierarchyUnits.map((u) => ({
                      unitId: u.unit_number,
                      label: `Unit ${u.unit_number}`,
                      title: u.unit_title,
                      topics: (u.topics || []).map((t) => t.title),
                    }))}
                    controlledSubView={mcqSubTab === "question_sets" ? "sets" : "all-questions"}
                    hideViewSwitcher
                    onGenerateClick={() => setMcqSubTab("generator")}
                  />
                )}
              </div>
            )}

            {(activeTab === "cia" || activeTab === "cia_analytics") && (
              <CourseCiaAssessmentSection
                courseId={courseIdParam || 1}
                courseCode={course?.course_code ?? "COURSE"}
                courseTitle={course?.course_title ?? "Academic Course"}
                initialSubTab={
                  activeTab === "cia_analytics" ? "analytics" : "builder"
                }
              />
            )}

            {activeTab === "report" && (
              <CoursePortfolioReport
                courseId={Number(courseIdParam) || 1}
                portfolio={portfolio}
                courseMetadata={course}
                onRefresh={fetchPortfolio}
              />
            )}
          </>
        );

        if (splitScreenView && isSplitViewAllowed) {
          return (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
              <div className="sticky top-3 flex h-[calc(100vh-140px)] min-h-[600px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-900 shadow-sm dark:border-slate-800 lg:col-span-6">
                {loadingDoc ? (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950 px-4 py-3 text-xs text-slate-300">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-indigo-400" />
                        <span className="truncate font-semibold !text-slate-200">
                          {activeSyllabus?.original_filename ??
                            "Syllabus Document"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSplitScreenView(false)}
                        className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-700 hover:text-white"
                      >
                        Close ✕
                      </button>
                    </div>
                    <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
                      <RefreshCw className="mr-2 h-5 w-5 animate-spin text-indigo-400" />
                      Loading document preview...
                    </div>
                  </>
                ) : (
                  <PDFViewer
                    file={documentBlobUrl}
                    fileName={
                      activeSyllabus?.original_filename ??
                      "Syllabus_Document.pdf"
                    }
                    onClose={() => setSplitScreenView(false)}
                  />
                )}
              </div>

              <div className="scrollbar-thin min-w-0 space-y-4 lg:col-span-6 lg:h-[calc(100vh-140px)] lg:min-h-[600px] lg:overflow-y-auto lg:pr-1">
                {tabContent}
              </div>
            </div>
          );
        }

        return <div className="space-y-4">{tabContent}</div>;
      })()}

      {hierarchyModal && canEdit && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal-lg">
            <div className="ui-card-header">
              <h3 className="section-ti">
                {hierarchyModal.type === "unit"
                  ? hierarchyModal.mode === "add"
                    ? "Add Curriculum Unit"
                    : `Edit Unit ${modalForm.unit_number}`
                  : hierarchyModal.type === "topic"
                    ? hierarchyModal.mode === "add"
                      ? "Add Topic to Unit"
                      : "Edit Topic"
                    : hierarchyModal.mode === "add"
                      ? "Add Subtopic to Topic"
                      : "Edit Subtopic"}
              </h3>
              <button
                type="button"
                onClick={() => setHierarchyModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleHierarchySubmit} className="mt-4 space-y-4">
              {hierarchyModal.type === "unit" && (
                <>
                  <div className="grid grid-cols-4 gap-3">
                    <div className="col-span-1">
                      <label className="ui-label">Unit #</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={modalForm.unit_number}
                        onChange={(e) =>
                          setModalForm({
                            ...modalForm,
                            unit_number: Number(e.target.value),
                          })
                        }
                        className="ui-input font-bold"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="ui-label">Unit Title</label>
                      <input
                        type="text"
                        required
                        value={modalForm.unit_title}
                        onChange={(e) =>
                          setModalForm({
                            ...modalForm,
                            unit_title: e.target.value,
                          })
                        }
                        className="ui-input"
                        placeholder="e.g., Introduction to Neural Networks"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="ui-label">Unit Overview</label>
                    <textarea
                      rows={3}
                      value={modalForm.unit_overview}
                      onChange={(e) =>
                        setModalForm({
                          ...modalForm,
                          unit_overview: e.target.value,
                        })
                      }
                      className="ui-input p-3"
                    />
                  </div>
                </>
              )}

              {hierarchyModal.type === "topic" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="ui-label">Topic Code</label>
                      <input
                        type="text"
                        value={modalForm.topic_code}
                        onChange={(e) =>
                          setModalForm({
                            ...modalForm,
                            topic_code: e.target.value,
                          })
                        }
                        className="ui-input"
                      />
                    </div>
                    <div>
                      <label className="ui-label">Knowledge Level (K1–K6)</label>
                      <StyledSelect
                        value={modalForm.knowledge_level ?? "K2 - Understand"}
                        onChange={(e) =>
                          setModalForm({
                            ...modalForm,
                            knowledge_level: e.target.value,
                          })
                        }
                        className="ui-select w-full"
                      >
                        {KNOWLEDGE_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </StyledSelect>
                    </div>
                  </div>
                  <div>
                    <label className="ui-label">Topic Name</label>
                    <input
                      type="text"
                      required
                      value={modalForm.topic_name}
                      onChange={(e) =>
                        setModalForm({
                          ...modalForm,
                          topic_name: e.target.value,
                        })
                      }
                      className="ui-input"
                    />
                  </div>
                </>
              )}

              {hierarchyModal.type === "subtopic" && (
                <>
                  <div>
                    <label className="ui-label">Subtopic Code</label>
                    <input
                      type="text"
                      value={modalForm.subtopic_code}
                      onChange={(e) =>
                        setModalForm({
                          ...modalForm,
                          subtopic_code: e.target.value,
                        })
                      }
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label className="ui-label">Subtopic Name</label>
                    <input
                      type="text"
                      required
                      value={modalForm.subtopic_name}
                      onChange={(e) =>
                        setModalForm({
                          ...modalForm,
                          subtopic_name: e.target.value,
                        })
                      }
                      className="ui-input"
                    />
                  </div>
                </>
              )}

              <div className="ui-modal-footer">
                <button
                  type="button"
                  onClick={() => setHierarchyModal(null)}
                  disabled={submittingModal}
                  className="ui-btn-secondary-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingModal}
                  className="ui-btn-primary-sm"
                >
                  <Save className="h-4 w-4" />
                  <span>{submittingModal ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showUploadModal && isCoord && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal">
            <div className="ui-card-header">
              <h3 className="section-ti">Upload Course Syllabus</h3>
            </div>
            <form onSubmit={handleUploadSyllabus} className="mt-4 space-y-3">
              <div className="rounded-xl border-2 border-dashed border-slate-300 p-5 text-center transition hover:border-indigo-500 dark:border-slate-700">
                <input
                  type="file"
                  accept=".pdf,.docx,.doc"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                  id="syllabus-upload-input"
                />
                <label
                  htmlFor="syllabus-upload-input"
                  className="flex cursor-pointer flex-col items-center"
                >
                  <Upload className="h-6 w-6 text-slate-400" />
                  <span className="mt-1.5 text-xs font-semibold text-color2 dark:text-indigo-400">
                    {uploadFile ? uploadFile.name : "Click to browse file"}
                  </span>
                </label>
              </div>

              <div className="ui-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  disabled={uploading}
                  className="ui-btn-secondary-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!uploadFile || uploading || isExtractionBusy}
                  className="ui-btn-primary-sm"
                >
                  {uploading ? "Uploading..." : "Upload & Extract"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGenerateCopoModal && isCoord && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal">
            <div className="ui-card-header">
              <h3 className="section-ti flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-500" />
                <span>Generate CO-PO Mapping</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGenerateCopoModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <label className="ui-label">
                Select Approved Extraction Version
              </label>
              <StyledSelect
                value={selectedExtractionForCopo ?? ""}
                onChange={(e) =>
                  setSelectedExtractionForCopo(Number(e.target.value))
                }
                className="ui-select mt-1 w-full !rounded-xl font-semibold"
              >
                {versionsExtractions
                  .filter((e: any) => Boolean(e.is_approved))
                  .map((e: any) => (
                    <option key={e.extractions_id} value={e.extractions_id}>
                      Version {e.version_number} —{" "}
                      {e.is_active ? "Active" : "Approved"}
                    </option>
                  ))}
              </StyledSelect>
            </div>

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setShowGenerateCopoModal(false)}
                className="ui-btn-secondary-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGenerateCopo}
                disabled={
                  actionLoading === "generate_copo" ||
                  !selectedExtractionForCopo ||
                  isCopoBusy
                }
                className="ui-btn-primary-sm"
              >
                <Sparkles className="h-4 w-4" />
                <span>Queue Generation</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showGeneratePedagogyModal && isCoord && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal">
            <div className="ui-card-header">
              <h3 className="section-ti flex items-center gap-1.5">
                <Presentation className="h-4 w-4 text-indigo-500" />
                <span>Generate Pedagogy Strategies</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGeneratePedagogyModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-2.5">
              <label className="ui-label">
                Select Approved Extraction Version
              </label>
              <StyledSelect
                value={selectedExtractionForPedagogy ?? ""}
                onChange={(e) =>
                  setSelectedExtractionForPedagogy(Number(e.target.value))
                }
                className="ui-select mt-1 w-full !rounded-xl font-semibold"
              >
                {versionsExtractions
                  .filter((e: any) => Boolean(e.is_approved))
                  .map((e: any) => (
                    <option key={e.extractions_id} value={e.extractions_id}>
                      Version {e.version_number} —{" "}
                      {e.is_active ? "Active" : "Approved"}
                    </option>
                  ))}
              </StyledSelect>
            </div>

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setShowGeneratePedagogyModal(false)}
                className="ui-btn-secondary-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGeneratePedagogy}
                disabled={
                  actionLoading === "generate_pedagogy" ||
                  !selectedExtractionForPedagogy ||
                  isPedagogyBusy
                }
                className="ui-btn-primary-sm"
              >
                <Sparkles className="h-4 w-4" />
                <span>Queue Generation</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showGenerateLessonPlanModal && isCoord && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal-lg">
            <div className="ui-card-header">
              <h3 className="section-ti flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-indigo-500" />
                <span>Generate Lesson Plan Schedule</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGenerateLessonPlanModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <label className="ui-label">
                  Select Approved Extraction Version
                </label>
                <StyledSelect
                  value={selectedExtractionForLp ?? ""}
                  onChange={(e) =>
                    setSelectedExtractionForLp(Number(e.target.value))
                  }
                  className="ui-select mt-1 w-full !rounded-xl font-semibold"
                >
                  {versionsExtractions
                    .filter((e: any) => Boolean(e.is_approved))
                    .map((e: any) => (
                      <option key={e.extractions_id} value={e.extractions_id}>
                        Extraction v{e.version_number} —{" "}
                        {e.is_active ? "Active" : "Approved"}
                      </option>
                    ))}
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label">
                  Select Approved Pedagogy Version (Optional)
                </label>
                <StyledSelect
                  value={selectedPedagogyForLp ?? ""}
                  onChange={(e) =>
                    setSelectedPedagogyForLp(
                      e.target.value ? Number(e.target.value) : null,
                    )
                  }
                  className="ui-select mt-1 w-full !rounded-xl font-semibold"
                >
                  <option value="">
                    None (Use standard classroom delivery activities)
                  </option>
                  {versionsPedagogies
                    .filter((p: any) => Boolean(p.is_approved))
                    .map((p: any) => (
                      <option key={p.pedagogy_id} value={p.pedagogy_id}>
                        Pedagogy v{p.version_number} —{" "}
                        {p.is_active ? "Active" : "Approved"}
                      </option>
                    ))}
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label">Target Total Hours</label>
                <input
                  type="number"
                  min={1}
                  value={lpTargetHours}
                  onChange={(e) => setLpTargetHours(Number(e.target.value))}
                  className="ui-input font-semibold"
                  placeholder="e.g. 45"
                />
              </div>
            </div>

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setShowGenerateLessonPlanModal(false)}
                className="ui-btn-secondary-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGenerateLessonPlan}
                disabled={
                  actionLoading === "generate_lp" ||
                  !selectedExtractionForLp ||
                  isLessonPlanBusy
                }
                className="ui-btn-primary-sm"
              >
                <Sparkles className="h-4 w-4" />
                <span>Queue Generation</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {copoEditingCell && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal">
            <div className="ui-card-header">
              <h3 className="section-ti flex items-center gap-1.5">
                <Edit2 className="h-4 w-4 text-indigo-500" />
                <span>
                  Edit Cell: {copoEditingCell.co_code} →{" "}
                  {copoEditingCell.po_code}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setCopoEditingCell(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <label className="ui-label">Correlation Level</label>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {[
                    {
                      val: 0,
                      label: "0 - None",
                      color:
                        "hover:border-slate-400 bg-slate-50 dark:bg-slate-800",
                    },
                    {
                      val: 1,
                      label: "1 - Low",
                      color:
                        "hover:border-amber-400 bg-amber-50/70 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
                    },
                    {
                      val: 2,
                      label: "2 - Medium",
                      color:
                        "hover:border-sky-400 bg-sky-50/70 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300",
                    },
                    {
                      val: 3,
                      label: "3 - High",
                      color:
                        "hover:border-emerald-400 bg-emerald-50/70 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() =>
                        setCopoEditingCell({
                          ...copoEditingCell,
                          matrix_value: opt.val,
                        })
                      }
                      className={`rounded-xl border py-2 text-center text-xs font-bold transition ${opt.color
                        } ${copoEditingCell.matrix_value === opt.val
                          ? "border-indigo-600 ring-2 ring-indigo-500/30"
                          : "border-slate-200 dark:border-slate-700"
                        }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="ui-label">Accreditation Justification</label>
                <textarea
                  rows={2.5}
                  value={copoEditingCell.justification ?? ""}
                  onChange={(e) =>
                    setCopoEditingCell({
                      ...copoEditingCell,
                      justification: e.target.value,
                    })
                  }
                  placeholder="Explain why this CO supports this Program Outcome..."
                  className="ui-input p-2.5"
                />
              </div>
            </div>

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setCopoEditingCell(null)}
                className="ui-btn-secondary-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setCopoDirtyCells((prev) => ({
                    ...prev,
                    [copoEditingCell.id]: {
                      matrix_value: Number(copoEditingCell.matrix_value) || 0,
                      justification:
                        copoEditingCell.justification?.trim() ?? "",
                    },
                  }));
                  setCopoEditingCell(null);
                }}
                className="ui-btn-primary-sm"
              >
                <Check className="h-4 w-4" />
                <span>Apply to Cell</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrivateRouter(InsCourseArtifacts);
