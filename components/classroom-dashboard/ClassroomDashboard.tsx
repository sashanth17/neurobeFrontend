import React, { useState, useEffect, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  GraduationCap,
  CheckCircle2,
  Target,
  Award,
  HelpCircle,
  Users,
  ShieldCheck,
  TrendingUp,
  BarChart3,
  LineChart,
  Layers,
  Sparkles,
  RefreshCw,
  ChevronRight,
  Filter,
  AlertTriangle,
  Lightbulb,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  Calendar,
  Grid3X3,
  BookOpen,
  PieChart,
  Sliders,
  ExternalLink,
  Lock,
  Loader2,
  X,
} from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import { Success, Failure, getErrorMessage } from "@/utils/function.utils";
import StatTabCard from "@/components/academic-setup/StatTabCard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface ClassroomDashboardProps {
  instanceId: string | number;
  courseId?: string | number;
  currentUser?: any;
  onOpenSyllabusModal: () => void;
  isCreator: boolean;
  creatorName?: string;
}

export default function ClassroomDashboard({
  instanceId,
  courseId,
  currentUser,
  onOpenSyllabusModal,
  isCreator,
  creatorName,
}: ClassroomDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [regeneratingAi, setRegeneratingAi] = useState(false);

  // Modal / Detail state for CIA Deep Dive
  const [showCiaDetailsModal, setShowCiaDetailsModal] = useState(false);
  const [ciaChartType, setCiaChartType] = useState<"bar" | "line">("bar");
  const [selectedCiaKFilter, setSelectedCiaKFilter] = useState<string>("ALL");
  const [selectedCiaTestId, setSelectedCiaTestId] = useState<string | number>("ALL");

  // Modal / Detail state for MCQ Deep Dive
  const [showMcqDetailsModal, setShowMcqDetailsModal] = useState(false);
  const [mcqChartType, setMcqChartType] = useState<"bar" | "line">("bar");
  const [selectedMcqTierFilter, setSelectedMcqTierFilter] = useState<string>("ALL");

  // Modal state for CO-PO Articulation Matrix
  const [showCopoMatrixModal, setShowCopoMatrixModal] = useState(false);

  // Dual-Tab Analytics state (Section 5.1): Key Insights vs AI Remedies
  const [analyticsTab, setAnalyticsTab] = useState<"insights" | "remedies">("insights");

  // Enrich MCQ dashboard data from mcq-viva-service when organization-service omits cross-service stats
  const enrichMcqFallback = async (res: any) => {
    const existingMcq = res?.mcq_performance;
    if (existingMcq?.has_data && (existingMcq?.historical_tests?.length || 0) > 0) {
      return res;
    }
    const effectiveCourseId = Number(courseId || res?.classroom?.course_id);
    if (!effectiveCourseId || isNaN(effectiveCourseId)) return res;

    try {
      const testsRaw: any = await Models.mcq.list_tests({
        course_instance_id: Number(instanceId),
        course_id: effectiveCourseId,
      });
      const testsList: any[] = Array.isArray(testsRaw)
        ? testsRaw
        : testsRaw?.data ?? testsRaw?.results ?? testsRaw?.tests ?? [];
      if (!testsList.length) return res;

      const sorted = [...testsList].sort((a, b) =>
        String(b.created_at || "").localeCompare(String(a.created_at || ""))
      );
      const reports = await Promise.allSettled(
        sorted.map((t) => Models.mcq.get_test_report(t.test_id || t.id))
      );

      const historicalTests = sorted
        .map((t, idx) => {
          const repResult = reports[idx];
          const rep = repResult?.status === "fulfilled" ? repResult.value : null;
          const students: any[] = rep?.students || [];
          const submittedCount = rep?.submitted_count ?? students.length;
          const passCount = rep?.pass_count ?? students.filter((s) => (s.score_pct || 0) >= 50).length;
          const total = students.length || 1;
          const scoreTiers = students.length > 0 ? {
            high: Math.round((students.filter((s) => (s.score_pct || 0) > 80).length / total) * 100),
            good: Math.round((students.filter((s) => (s.score_pct || 0) >= 60 && (s.score_pct || 0) <= 80).length / total) * 100),
            average: Math.round((students.filter((s) => (s.score_pct || 0) >= 40 && (s.score_pct || 0) < 60).length / total) * 100),
            remedial: Math.round((students.filter((s) => (s.score_pct || 0) < 40).length / total) * 100),
          } : null;

          return {
            test_id: t.test_id || t.id,
            id: t.test_id || t.id,
            title: t.title || t.test_name || t.test_code || "Classroom MCQ Assessment",
            test_name: t.title || t.test_name,
            test_code: t.test_code,
            status: t.status,
            total_questions: (Array.isArray(t.question_ids) && t.question_ids.length) || students[0]?.total_questions || 20,
            average_score_pct: rep?.class_avg_pct !== undefined ? Math.round(rep.class_avg_pct * 10) / 10 : 0,
            pass_rate_pct: submittedCount > 0 ? Math.round((passCount / submittedCount) * 1000) / 10 : 0,
            total_attempts: submittedCount,
            score_tiers: scoreTiers,
            students: students,
          };
        })
        .filter((item) => item.total_attempts > 0 || item.status === "Completed");

      if (!historicalTests.length) return res;

      return {
        ...res,
        mcq_performance: {
          has_data: true,
          empty_message: null,
          latest_test: historicalTests[0],
          historical_tests: historicalTests,
        },
      };
    } catch {
      return res;
    }
  };

  // Fetch Dashboard analytics
  const fetchDashboardData = useCallback(async (silent = false) => {
    if (!instanceId) return;
    if (!silent) setLoading(true);
    try {
      const res = await Models.course_instance.getClassroomDashboard(instanceId);
      const enriched = await enrichMcqFallback(res);
      setData(enriched);
    } catch (err: any) {
      console.error("Failed to load classroom dashboard:", err);
      Failure(getErrorMessage(err, "Failed to load classroom analytics"));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [instanceId, courseId]);

  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  // Regenerate AI Remedies
  const handleRegenerateAiRemedies = async () => {
    if (!instanceId) return;
    setRegeneratingAi(true);
    try {
      const res = await Models.course_instance.generateAiRemedies(instanceId);
      if (res && res.remedies) {
        setData((prev: any) => ({
          ...prev,
          ai_remedial_actions: res.remedies,
        }));
        Success("AI remedial actions updated based on latest classroom metrics!");
      }
    } catch (err: any) {
      console.error("Failed to regenerate AI remedies:", err);
      Failure(getErrorMessage(err, "Failed to generate AI remedies"));
    } finally {
      setRegeneratingAi(false);
    }
  };

  // ── Metrics & Calculations ────────────────────────────────────────────────
  const syllabus = data?.syllabus_progress || {
    total_topics: 0,
    completed_topics: 0,
    completion_percentage: 0,
    total_minutes_logged: 0,
  };

  const cia = data?.cia_performance || { has_data: false };
  const mcq = data?.mcq_performance || { has_data: false };
  const kStats = data?.knowledge_level_stats || { has_data: false, dominant_k_level: null, distribution: [] };
  const kLevels = kStats.distribution || [];
  const coData = data?.co_attainment || { has_data: false, attainments: [] };
  const copoAttainment = data?.copo_attainment || { has_data: false };
  const copoGrid = copoAttainment.grid || [];
  const copoMatrix = copoAttainment.matrix || [];
  const copoPoAttainments = copoAttainment.po_attainments || [];
  const poColumns: string[] = useMemo(() => {
    if (Array.isArray(copoAttainment?.po_columns) && copoAttainment.po_columns.length > 0) {
      return copoAttainment.po_columns;
    }
    return Array.from({ length: 12 }, (_, idx) => `PO${idx + 1}`);
  }, [copoAttainment]);
  const keyInsights = data?.key_insights || [];
  const aiRemedies = data?.ai_remedial_actions || [];

  const poAttainmentsMap = useMemo(() => {
    const m: Record<string, any> = {};
    (copoPoAttainments || []).forEach((p: any) => {
      m[p.po] = p;
    });
    return m;
  }, [copoPoAttainments]);

  const displayPoList = useMemo(() => {
    return poColumns.map((poCode) => {
      if (poAttainmentsMap[poCode]) return poAttainmentsMap[poCode];
      return {
        po: poCode,
        label: poCode,
        level: null,
        percentage: null,
        is_mapped: false,
        is_attained: false,
      };
    });
  }, [poColumns, poAttainmentsMap]);

  // Average CO Attainment
  const avgCoAttainment = useMemo(() => {
    if (!coData?.attainments || coData.attainments.length === 0) return 0;
    const sum = coData.attainments.reduce((acc: number, curr: any) => acc + (curr.percentage || 0), 0);
    return Math.round(sum / coData.attainments.length);
  }, [coData]);

  // ── CIA Chart Data for Deep Dive ──────────────────────────────────────────
  const activeKLevels = useMemo(() => {
    if (!kLevels || kLevels.length === 0) return [];
    if (selectedCiaTestId === "ALL") return kLevels;
    const test = (cia?.historical_tests || []).find(
      (t: any) => String(t.test_id) === String(selectedCiaTestId)
    );
    if (!test) return kLevels;
    if (test.k_levels && Array.isArray(test.k_levels)) return test.k_levels;
    if (test.knowledge_level_stats?.distribution) return test.knowledge_level_stats.distribution;

    // Proportionately scale K-level scores based on selected test average vs overall average
    const overallAvg = cia?.latest_test?.average_score_pct || cia?.average_score_pct || 54.2;
    const testAvg = test.average_score_pct || overallAvg;
    const ratio = overallAvg > 0 ? testAvg / overallAvg : 1;
    return kLevels.map((k: any) => ({
      ...k,
      score_pct: Math.min(100, Math.max(0, Math.round((k.score_pct || 0) * ratio))),
    }));
  }, [kLevels, selectedCiaTestId, cia]);

  const ciaFilteredKLevels = useMemo(() => {
    if (!activeKLevels || activeKLevels.length === 0) return [];
    if (selectedCiaKFilter === "ALL") return activeKLevels;
    return activeKLevels.filter((k: any) => {
      const kl = String(k.level || "").toUpperCase();
      const kn = String(k.name || "").toUpperCase();
      const target = selectedCiaKFilter.toUpperCase();
      return kl === target || kl.includes(target) || kn.startsWith(target);
    });
  }, [activeKLevels, selectedCiaKFilter]);

  const ciaChartSeries = useMemo(() => {
    const dataValues = ciaFilteredKLevels.map((k: any) => k.score_pct || 0);
    const targetValues = ciaFilteredKLevels.map(() => 70);

    return [
      {
        name: "Achieved Score (%)",
        type: ciaChartType,
        data: dataValues,
      },
      {
        name: "Academic Target (70%)",
        type: ciaChartType,
        data: targetValues,
      },
    ];
  }, [ciaFilteredKLevels, ciaChartType]);

  const ciaChartOptions: any = useMemo(() => {
    return {
      chart: {
        type: ciaChartType,
        toolbar: { show: false },
        zoom: { enabled: false },
        animations: { enabled: true },
      },
      colors: ["#6366f1", "#10b981"],
      plotOptions: ciaChartType === "bar" ? {
        bar: {
          horizontal: false,
          columnWidth: "45%",
          borderRadius: 6,
        },
      } : {},
      stroke: {
        width: ciaChartType === "line" ? [3, 2] : [0, 0],
        dashArray: ciaChartType === "line" ? [0, 5] : [0, 0],
        curve: "smooth",
      },
      markers: {
        size: ciaChartType === "line" ? 5 : 0,
        hover: { size: 7 },
      },
      xaxis: {
        categories: ciaFilteredKLevels.map((k: any) => k.level || k.name),
        labels: {
          style: { colors: "#6b7280", fontSize: "11px", fontWeight: 600 },
        },
      },
      yaxis: {
        min: 0,
        max: 100,
        labels: {
          formatter: (val: number) => `${Math.round(val)}%`,
          style: { colors: "#6b7280" },
        },
      },
      legend: {
        position: "top",
        horizontalAlign: "right",
      },
      tooltip: {
        y: {
          formatter: (val: number) => `${val}%`,
        },
      },
    };
  }, [ciaChartType, ciaFilteredKLevels]);

  const displayHistoricalTests = useMemo(() => {
    const list = cia?.historical_tests || [];
    if (selectedCiaTestId === "ALL") return list;
    return list.filter((t: any) => String(t.test_id) === String(selectedCiaTestId));
  }, [cia?.historical_tests, selectedCiaTestId]);

  // ── MCQ Chart Data for Deep Dive ──────────────────────────────────────────
  const matchesScoreTier = (scorePct: number, tier: string) => {
    if (tier === "HIGH") return scorePct > 80;
    if (tier === "GOOD") return scorePct >= 60 && scorePct <= 80;
    if (tier === "AVERAGE") return scorePct >= 40 && scorePct < 60;
    if (tier === "REMEDIAL") return scorePct < 40;
    return true;
  };

  const filteredMcqHistorical = useMemo(() => {
    const list = mcq?.historical_tests || [];
    if (selectedMcqTierFilter === "ALL") return list;

    return list.reduce((acc: any[], h: any) => {
      if (Array.isArray(h.students) && h.students.length > 0) {
        const matched = h.students.filter((s: any) =>
          matchesScoreTier(Number(s.score_pct) || 0, selectedMcqTierFilter)
        );
        if (matched.length === 0) return acc;
        const tierAvg = Math.round(
          (matched.reduce((sum: number, s: any) => sum + (Number(s.score_pct) || 0), 0) / matched.length) * 10
        ) / 10;
        acc.push({
          ...h,
          average_score_pct: tierAvg,
          tier_meta: `${matched.length}/${h.students.length} students`,
        });
        return acc;
      }

      const score = Number(h.average_score_pct) || 0;
      if (matchesScoreTier(score, selectedMcqTierFilter)) {
        acc.push(h);
      }
      return acc;
    }, []);
  }, [mcq?.historical_tests, selectedMcqTierFilter]);

  const mcqChartSeries = useMemo(() => {
    if (filteredMcqHistorical.length === 0) {
      return [
        {
          name: "Average Score (%)",
          type: mcqChartType,
          data: [],
        },
      ];
    }
    return [
      {
        name: "Average Score (%)",
        type: mcqChartType,
        data: filteredMcqHistorical.map((h: any) => h.average_score_pct || 0),
      },
      {
        name: "Academic Target (70%)",
        type: mcqChartType,
        data: filteredMcqHistorical.map(() => 70),
      },
    ];
  }, [filteredMcqHistorical, mcqChartType]);

  const mcqChartOptions: any = useMemo(() => {
    const categories =
      filteredMcqHistorical.length > 0
        ? filteredMcqHistorical.map((h: any) => h.title || h.test_name || `Quiz #${h.test_id}`)
        : ["No Quizzes in this Tier"];

    return {
      chart: {
        type: mcqChartType,
        toolbar: { show: false },
        animations: { enabled: true },
      },
      colors: ["#f59e0b", "#10b981"],
      plotOptions: mcqChartType === "bar" ? {
        bar: {
          horizontal: false,
          columnWidth: "40%",
          borderRadius: 6,
        },
      } : {},
      stroke: {
        width: mcqChartType === "line" ? [3, 2] : [0, 0],
        dashArray: mcqChartType === "line" ? [0, 5] : [0, 0],
        curve: "smooth",
      },
      markers: {
        size: mcqChartType === "line" ? 5 : 0,
        hover: { size: 7 },
      },
      xaxis: {
        categories: categories,
        labels: {
          style: { colors: "#6b7280", fontSize: "11px" },
        },
      },
      yaxis: {
        min: 0,
        max: 100,
        labels: {
          formatter: (val: number) => `${Math.round(val)}%`,
        },
      },
      legend: {
        position: "top",
        horizontalAlign: "right",
      },
    };
  }, [filteredMcqHistorical, mcqChartType]);

  // ── Student K-Level Grouped Bar Chart (CIA vs MCQ & Viva) ─────────────────
  const activeKLevelChartItems = useMemo(() => {
    if (!kLevels || kLevels.length === 0) return [];
    return kLevels.filter(
      (k: any) =>
        k.level === "K1" ||
        k.level === "K2" ||
        k.level === "K3" ||
        k.level === "K4" ||
        k.cia_pct !== null ||
        k.mcq_pct !== null
    );
  }, [kLevels]);

  const kLevelBarSeries = useMemo(() => {
    return [
      {
        name: "CIA (Confirmed Marks)",
        data: activeKLevelChartItems.map((k: any) =>
          k.cia_pct !== null && k.cia_pct !== undefined ? Number(k.cia_pct) : 0
        ),
      },
      {
        name: "MCQ & Viva (Test Answers)",
        data: activeKLevelChartItems.map((k: any) =>
          k.mcq_pct !== null && k.mcq_pct !== undefined ? Number(k.mcq_pct) : 0
        ),
      },
    ];
  }, [activeKLevelChartItems]);

  const kLevelBarOptions: any = useMemo(() => {
    return {
      chart: {
        type: "bar",
        toolbar: { show: false },
        fontFamily: "inherit",
      },
      plotOptions: {
        bar: {
          horizontal: false,
          columnWidth: "56%",
          borderRadius: 5,
          dataLabels: { position: "top" },
        },
      },
      colors: ["#6366f1", "#10b981"],
      fill: { type: "solid", opacity: 1 },
      dataLabels: {
        enabled: true,
        offsetY: -16,
        formatter: (val: number) => (val > 0 ? `${Math.round(val)}%` : ""),
        style: { fontSize: "9px", fontWeight: "bold", colors: ["#111827"] },
      },
      xaxis: {
        categories: activeKLevelChartItems.map((k: any) => k.level),
        labels: { style: { colors: "#475569", fontSize: "11px", fontWeight: 700 } },
      },
      yaxis: {
        min: 0,
        max: 100,
        labels: {
          formatter: (val: number) => `${Math.round(val)}%`,
          style: { colors: "#64748b", fontSize: "11px" },
        },
      },
      annotations: {
        yaxis: [
          {
            y: 60,
            borderColor: "#ec4899",
            strokeDashArray: 3,
            label: {
              borderColor: "#ec4899",
              style: { color: "#fff", background: "#ec4899", fontSize: "10px" },
              text: "Target: 60%",
            },
          },
        ],
      },
      legend: {
        position: "bottom",
        fontSize: "11px",
      },
      tooltip: {
        y: { formatter: (val: number) => `${Number(val).toFixed(1)}%` },
      },
    };
  }, [activeKLevelChartItems]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <Loader2 className="w-10 h-10 animate-spin text-violet-600 mb-3" />
        <p className="text-sm font-medium">Loading classroom intelligence dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-16">
      {/* ── Classroom Summary Control Strip (ui-card-compact) ─────────────── */}
      <div className="ui-card-compact flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="ui-icon-badge !h-10 !w-10 rounded-xl bg-[#D9DDFF] text-[#2E24F6] shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-ti">
                {data?.classroom?.course_code} — {data?.classroom?.instance_name}
              </h2>
              <span className="ui-badge-code">
                Sem {data?.classroom?.semester || 1}
              </span>
              {isCreator && (
                <span className="ui-badge-success">
                  Creator
                </span>
              )}
            </div>
            <p className="section-mini-cap mt-0.5 flex flex-wrap items-center gap-2">
              <span>{data?.classroom?.department_name || "Department"}</span>
              <span>•</span>
              <span>
                Faculty:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  {data?.classroom?.created_by_name || creatorName || "Faculty"}
                </strong>
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSyllabusModal}
            className={isCreator ? "ui-btn-primary cursor-pointer" : "ui-btn-secondary cursor-pointer"}
          >
            {isCreator ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4 text-amber-500" />
            )}
            <span>Update Syllabus Completion</span>
          </button>
        </div>
      </div>

      {/* ── KPI Metric Cards Row (Standard Horizontal Pastel StatTabCards) ─── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatTabCard
          icon={<CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-600 dark:text-emerald-400" />}
          label="Syllabus Coverage"
          subLabel={`${syllabus.completed_topics}/${syllabus.total_topics} topics`}
          count={`${syllabus.completion_percentage}%`}
          colorTheme="emerald"
        />
        <StatTabCard
          icon={<Clock className="h-7 w-7 shrink-0 text-cyan-600 dark:text-cyan-400" />}
          label="Teaching Time"
          subLabel={`≈ ${(syllabus.total_minutes_logged / 60).toFixed(1)} hrs delivery`}
          count={`${syllabus.total_minutes_logged}m`}
          colorTheme="cyan"
        />
        <StatTabCard
          icon={<BarChart3 className="h-7 w-7 shrink-0 text-color2 dark:text-indigo-400" />}
          label="Latest CIA Avg"
          subLabel={cia.latest_test?.test_name || (cia.has_data ? "CIA Assessment" : "No assessments")}
          count={
            cia.latest_test?.average_score_pct !== undefined && cia.latest_test?.average_score_pct !== null
              ? `${cia.latest_test.average_score_pct}%`
              : "—"
          }
          colorTheme="indigo"
        />
        <StatTabCard
          icon={<HelpCircle className="h-7 w-7 shrink-0 text-amber-500 dark:text-amber-400" />}
          label="Latest MCQ & Viva Avg"
          subLabel={mcq.latest_test?.title || (mcq.has_data ? "MCQ & Viva Drill" : "No drills")}
          count={
            mcq.latest_test?.average_score_pct !== undefined && mcq.latest_test?.average_score_pct !== null
              ? `${mcq.latest_test.average_score_pct}%`
              : "—"
          }
          colorTheme="amber"
        />
        <StatTabCard
          icon={<Target className="h-7 w-7 shrink-0 text-purple-600 dark:text-purple-400" />}
          label="CO Attainment"
          subLabel={
            coData.has_data && avgCoAttainment >= 60
              ? "Above 60% Target"
              : coData.has_data
              ? "Below 60% Target"
              : "Awaiting tests"
          }
          count={coData.has_data && avgCoAttainment > 0 ? `${avgCoAttainment}%` : "—"}
          colorTheme="purple"
        />
        <StatTabCard
          icon={<Users className="h-7 w-7 shrink-0 text-rose-600 dark:text-rose-400" />}
          label="Enrolled Class"
          subLabel="Active learners"
          count={data?.classroom?.enrolled_students || 0}
          colorTheme="rose"
        />
      </div>

      {/* ── Main Performance Row: CIA & MCQ Cards ────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ── Left: Latest CIA Performance ──────────────────────────────────── */}
        <div className="ui-card flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="section-ti">
                    Continuous Internal Assessment (CIA)
                  </h3>
                  <p className="section-mini-cap">Latest test performance</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCiaDetailsModal(true)}
                className="ui-btn-ghost cursor-pointer"
              >
                <span>More Details</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {cia.has_data || cia.latest_test ? (
              <div className="space-y-4">
                <div className="ui-subcard !p-4 hover:border-indigo-300 transition">
                  <div className="flex items-center justify-between mb-2">
                    <span className="card-ti font-bold text-slate-900 dark:text-slate-100">
                      {cia.latest_test?.test_name || "Latest Assessment"}
                    </span>
                    <span className="ui-badge-code">
                      Date: {cia.latest_test?.date || "Recent"}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-lg font-extrabold text-[#1D0EFF] dark:text-indigo-400">
                        {cia.latest_test?.average_score_pct ?? 0}%
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">Class Average</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                        {cia.latest_test?.pass_rate_pct ?? 0}%
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">Pass Rate</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                        {cia.latest_test?.appeared_students ?? data?.classroom?.enrolled_students ?? 0}
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">Appeared</div>
                    </div>
                  </div>
                </div>

                {/* Mini K-Level Quick View */}
                <div>
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Cognitive (K-Level) Distribution in Latest Assessment:
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {kLevels.map((k: any) => (
                      <div
                        key={k.level}
                        className="ui-subcard !p-2 text-center hover:border-indigo-300 transition"
                      >
                        <div className="text-[10px] font-bold text-slate-500">{k.level}</div>
                        <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                          {k.score_pct}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="ui-empty-state">
                <Info className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">No data right now</p>
                <p className="section-mini-cap mt-0.5">
                  CIA assessment papers or answer sheets have not been uploaded yet
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span className="section-mini-cap">Filter by K-Level &amp; toggle Bar/Line graphs</span>
            <button
              type="button"
              onClick={() => setShowCiaDetailsModal(true)}
              className="ui-btn-secondary-sm cursor-pointer"
            >
              <span>Analyze Trends</span>
            </button>
          </div>
        </div>

        {/* ── Right: Latest MCQ Performance ─────────────────────────────────── */}
        <div className="ui-card flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="section-ti">
                    MCQ &amp; Viva Performance
                  </h3>
                  <p className="section-mini-cap">Combined evaluation from test_answers &amp; viva</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMcqDetailsModal(true)}
                className="ui-btn-ghost cursor-pointer"
              >
                <span>More Details</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {mcq.has_data || mcq.latest_test ? (
              <div className="space-y-4">
                <div className="ui-subcard !p-4 hover:border-indigo-300 transition">
                  <div className="flex items-center justify-between mb-2">
                    <span className="card-ti font-bold text-slate-900 dark:text-slate-100">
                      {mcq.latest_test?.title || "Classroom MCQ & Viva"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {mcq.latest_test?.viva_average_score_pct !== null && mcq.latest_test?.viva_average_score_pct !== undefined && (
                        <span className="ui-badge-success">
                          Viva: {mcq.latest_test.viva_average_score_pct}%
                        </span>
                      )}
                      <span className="ui-badge-purple">
                        {mcq.latest_test?.total_questions || 10} Qs
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
                        {mcq.latest_test?.average_score_pct ?? 0}%
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">MCQ &amp; Viva Avg</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                        {mcq.latest_test?.pass_rate_pct ?? 0}%
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">Pass Rate</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                        {mcq.latest_test?.total_attempts ?? data?.classroom?.enrolled_students ?? 0}
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">Attempts</div>
                    </div>
                  </div>
                </div>

                {/* Score Tiers Breakdown */}
                <div>
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    Performance Distribution across Learner Cohorts:
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="ui-subcard !p-2 !border-emerald-200 !bg-emerald-50/60 dark:!bg-emerald-950/30 dark:!border-emerald-800">
                      <div className="text-[10px] text-emerald-700 font-bold">&gt; 80%</div>
                      <div className="font-extrabold text-emerald-800 dark:text-emerald-300">{mcq.latest_test?.score_tiers?.high ?? 0}%</div>
                      <div className="text-[9px] text-slate-500">High</div>
                    </div>
                    <div className="ui-subcard !p-2 !border-blue-200 !bg-blue-50/60 dark:!bg-blue-950/30 dark:!border-blue-800">
                      <div className="text-[10px] text-blue-700 font-bold">60-80%</div>
                      <div className="font-extrabold text-blue-800 dark:text-blue-300">{mcq.latest_test?.score_tiers?.good ?? 0}%</div>
                      <div className="text-[9px] text-slate-500">Good</div>
                    </div>
                    <div className="ui-subcard !p-2 !border-amber-200 !bg-amber-50/60 dark:!bg-amber-950/30 dark:!border-amber-800">
                      <div className="text-[10px] text-amber-700 font-bold">40-60%</div>
                      <div className="font-extrabold text-amber-800 dark:text-amber-300">{mcq.latest_test?.score_tiers?.average ?? 0}%</div>
                      <div className="text-[9px] text-slate-500">Average</div>
                    </div>
                    <div className="ui-subcard !p-2 !border-rose-200 !bg-rose-50/60 dark:!bg-rose-950/30 dark:!border-rose-800">
                      <div className="text-[10px] text-rose-700 font-bold">&lt; 40%</div>
                      <div className="font-extrabold text-rose-800 dark:text-rose-300">{mcq.latest_test?.score_tiers?.remedial ?? 0}%</div>
                      <div className="text-[9px] text-slate-500">Remedial</div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="ui-empty-state">
                <Info className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">No data right now</p>
                <p className="section-mini-cap mt-0.5">
                  No MCQ test sessions executed yet for this classroom
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span className="section-mini-cap">Filter and graph toggle (Bar/Line) available</span>
            <button
              type="button"
              onClick={() => setShowMcqDetailsModal(true)}
              className="ui-btn-secondary-sm cursor-pointer"
            >
              <span>Analyze MCQ</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Middle Row: Bloom's Taxonomy & CO / CO-PO Attainment ─────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Student K-Level Stats Bar Chart (CIA vs MCQ & Viva) */}
        <div className="ui-card flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="section-ti">
                    Student K-Level Stats (CIA vs MCQ)
                  </h3>
                  <p className="section-mini-cap">From confirmed CIA marks &amp; MCQ test answers</p>
                </div>
              </div>
              {kStats?.dominant_k_level && (
                <span className="ui-badge-success">
                  At {kStats.dominant_k_level.level}
                </span>
              )}
            </div>

            <div className="ui-subcard h-64 flex items-center justify-center">
              {kStats?.has_data && activeKLevelChartItems.length > 0 ? (
                <div className="w-full">
                  <ReactApexChart
                    options={kLevelBarOptions}
                    series={kLevelBarSeries}
                    type="bar"
                    height={240}
                    width="100%"
                  />
                </div>
              ) : (
                <div className="py-8 text-center text-slate-400">
                  <Info className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">No cognitive level data right now</p>
                  <p className="section-mini-cap mt-0.5">
                    Requires confirmed CIA marks or MCQ test submissions
                  </p>
                </div>
              )}
            </div>
          </div>

          {kStats?.has_data && activeKLevelChartItems.length > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-[11px]">
              {activeKLevelChartItems.map((k: any) => (
                <div key={k.level} className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-slate-600 dark:text-slate-300 font-semibold">
                    {k.level} ({k.name}):
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">
                    {k.cia_pct ?? "—"}% / {k.mcq_pct ?? "—"}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* CO Attainment Progress Bars */}
        <div className="ui-card flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="section-ti">
                    Course Outcome (CO) Attainment
                  </h3>
                  <p className="section-mini-cap">Target threshold: ≥ 70%</p>
                </div>
              </div>
              {coData?.has_data && (
                <span className="ui-badge-success">
                  Avg: {avgCoAttainment}%
                </span>
              )}
            </div>

            {coData.has_data && coData.attainments && coData.attainments.length > 0 ? (
              <div className="ui-subcard space-y-3.5">
                {coData.attainments.map((item: any) => {
                  const isAttained = (item.percentage || 0) >= 70;
                  return (
                    <div key={item.co_code} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {item.co_code}
                          <span className="font-normal text-slate-400 ml-1.5 text-[11px]">
                            ({item.bloom_level || "Apply"})
                          </span>
                        </span>
                        <span
                          className={`font-extrabold ${
                            isAttained
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {item.percentage}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isAttained ? "bg-emerald-500" : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.min(100, item.percentage || 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ui-empty-state">
                <Info className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">No data right now</p>
                <p className="section-mini-cap mt-0.5">
                  No direct assessment or exam marks recorded yet
                </p>
              </div>
            )}
          </div>

          <p className="section-mini-cap pt-3 border-t border-slate-200/80 dark:border-slate-800">
            Outcomes meeting 70% threshold qualify for standard NBA accreditation compliance.
          </p>
        </div>

        {/* Card 3: Program Outcome (PO) Attainment */}
        <div className="ui-card flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="section-ti">
                    Program Outcome (PO) Attainment
                  </h3>
                  <p className="section-mini-cap">NBA 3-point scale • Target: ≥ 2.10 (70%)</p>
                </div>
              </div>
              {copoAttainment?.has_data && copoAttainment?.average_po_level !== undefined && copoAttainment?.average_po_level !== null && (
                <span className="ui-badge-code">
                  Avg: {copoAttainment.average_po_level} / 3.0 ({copoAttainment.average_po_percentage}%)
                </span>
              )}
            </div>

            {displayPoList.length > 0 ? (
              <div className="ui-subcard space-y-3 max-h-[270px] overflow-y-auto pr-1.5">
                {displayPoList.map((item: any) => {
                  const isMapped = item.is_mapped !== false && item.percentage !== null && item.percentage !== undefined;
                  const pct = isMapped ? Number(item.percentage) : 0;
                  const isAtt = isMapped && (item.is_attained ?? pct >= 60);
                  const lvl = isMapped && item.level !== null && item.level !== undefined ? Number(item.level).toFixed(2) : "—";
                  const cleanLabel = item.label ? item.label.split("&")[0].split("/")[0].trim() : "";

                  return (
                    <div key={item.po} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 truncate max-w-[60%]">
                          <span className="text-[#1D0EFF] dark:text-indigo-400 font-extrabold">{item.po}</span>
                          {cleanLabel && (
                            <span className="font-normal text-slate-400 text-[11px] truncate">
                              ({cleanLabel})
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                            {lvl !== "—" ? `${lvl} / 3.0` : "—"}
                          </span>
                          <span className={!isMapped ? "ui-badge-code" : isAtt ? "ui-badge-success" : "ui-badge-warning"}>
                            {isMapped ? `${pct}%` : "Unmapped"}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden relative">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            !isMapped
                              ? "bg-slate-200 dark:bg-slate-600"
                              : isAtt
                              ? "bg-gradient-to-r from-[#1D0EFF] to-[#6E33F9]"
                              : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                        {/* 60% threshold benchmark line */}
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-slate-400/80 dark:bg-slate-500 z-10"
                          style={{ left: "60%" }}
                          title="NBA 60% Benchmark"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ui-empty-state">
                <Info className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">No PO attainment data right now</p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              {displayPoList.length > 0
                ? `${displayPoList.filter((p: any) => (p.is_attained ?? (p.percentage >= 70))).length} / ${displayPoList.length} POs Meeting Target`
                : "Awaiting Assessment Calculation"}
            </span>
            <button
              type="button"
              onClick={() => setShowCopoMatrixModal(true)}
              className="ui-btn-ghost cursor-pointer"
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>View Articulation Matrix</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── CO-PO Attainment Articulation Matrix Section (Full-Width Accredited View) ── */}
      <div className="ui-card space-y-4">
        <div className="ui-card-header">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Grid3X3 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="section-ti">
                  CO-PO Attainment Articulation Matrix
                </h3>
                <span className="ui-badge-info uppercase">
                  Accredited Direct Calculation
                </span>
              </div>
              <p className="section-mini-cap mt-0.5">
                Formula: <span className="font-mono text-[#1D0EFF] dark:text-indigo-400">Cell Attainment = (CO Level × Weight) / 3.0</span> • <span className="font-mono text-[#6E33F9] dark:text-purple-400">PO Level = Σ(CO Level × W) / Σ(W)</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {copoAttainment?.has_data && copoAttainment?.average_po_level !== undefined && copoAttainment?.average_po_level !== null ? (
              <span className="ui-badge-success">
                Overall PO: {copoAttainment.average_po_level} / 3.0 ({copoAttainment.average_po_percentage}%)
              </span>
            ) : (
              <span className="ui-badge-code">
                No CIA Assessment Data
              </span>
            )}
          </div>
        </div>

        {/* Full-width Responsive Matrix Table */}
        <div className="ui-subcard !p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table !mt-0 text-center">
              <thead>
                <tr>
                  <th className="text-left min-w-[90px]">Course Outcome</th>
                  <th className="text-left min-w-[200px]">Description &amp; Competency</th>
                  <th className="text-center min-w-[90px]">Bloom&apos;s Level</th>
                  <th className="text-center min-w-[90px]">CO Attain %</th>
                  <th className="text-center min-w-[90px]">CO Level (0-3)</th>
                  {poColumns.map((po) => {
                    const pData = poAttainmentsMap[po];
                    return (
                      <th key={po} className="text-center min-w-[75px]">
                        <div>{po}</div>
                        <div className="text-[10px] font-normal text-slate-400 normal-case tracking-normal">
                          {pData?.label ? pData.label.split(" ")[0] : "Target"}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {(copoMatrix.length > 0 ? copoMatrix : copoGrid).length > 0 ? (
                  (copoMatrix.length > 0 ? copoMatrix : copoGrid).map((row: any) => {
                    const coCode = row.co;
                    const desc = row.description || "Course Outcome Competency";
                    const bloom = row.bloom_level || "Apply";
                    const coPct = row.co_percentage ?? 0;
                    const coLvl = row.co_level ?? (Math.round((coPct / 100) * 3 * 100) / 100);

                    return (
                      <tr key={coCode}>
                        <td className="text-left ui-table-code whitespace-nowrap">
                          {coCode}
                        </td>
                        <td className="text-left text-slate-600 dark:text-slate-300 text-xs leading-relaxed max-w-xs">
                          {desc}
                        </td>
                        <td className="text-center whitespace-nowrap">
                          <span className="ui-badge-info">
                            {bloom}
                          </span>
                        </td>
                        <td className="text-center">
                          <span className="font-extrabold text-slate-800 dark:text-slate-100 text-xs">
                            {coPct}%
                          </span>
                        </td>
                        <td className="text-center">
                          <span className="font-bold text-[#1D0EFF] dark:text-indigo-400 text-xs">
                            {typeof coLvl === "number" ? coLvl.toFixed(2) : coLvl}
                          </span>
                        </td>
                        {poColumns.map((po) => {
                          const w = row.weights ? (row.weights[po] || 0) : (row[po] || 0);
                          const attVal = row.attainments ? (row.attainments[po] || 0) : (w > 0 ? Math.round(((coLvl * w) / 3) * 100) / 100 : 0);

                          let cellBg = "text-slate-300 dark:text-slate-600";
                          if (attVal >= 2.0) {
                            cellBg = "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800";
                          } else if (attVal >= 1.5) {
                            cellBg = "bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold border border-indigo-200 dark:border-indigo-800";
                          } else if (attVal > 0) {
                            cellBg = "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-medium border border-amber-200 dark:border-amber-800";
                          }

                          return (
                            <td key={po} className="text-center">
                              {attVal > 0 ? (
                                <div className={`inline-block py-1 px-2 rounded-xl text-center ${cellBg}`}>
                                  <span className="text-xs font-bold block">{attVal.toFixed(2)}</span>
                                  <span className="text-[9px] opacity-70 block">W: {w}</span>
                                </div>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600 font-normal">-</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5 + poColumns.length} className="py-8 text-center text-slate-400">
                      <Info className="w-7 h-7 mx-auto mb-1.5 opacity-50" />
                      <p className="text-xs font-semibold text-slate-600">No articulation matrix data</p>
                      <p className="section-mini-cap mt-0.5">
                        No CIA test marks or student evaluation records exist for this classroom yet
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-slate-50/90 dark:bg-slate-900/90 font-bold border-t-2 border-indigo-200/80 dark:border-slate-700 text-xs">
                <tr>
                  <td colSpan={5} className="py-3 px-4 text-left font-extrabold text-slate-800 dark:text-slate-200">
                    Direct PO Attainment Level (0 - 3.0 scale)
                  </td>
                  {poColumns.map((po) => {
                    const pData = poAttainmentsMap[po];
                    const lvl = pData?.level != null ? (typeof pData.level === "number" ? pData.level.toFixed(2) : pData.level) : "—";
                    return (
                      <td key={po} className="py-3 px-2.5 text-center font-extrabold text-[#1D0EFF] dark:text-indigo-400 text-sm">
                        {lvl}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td colSpan={5} className="py-2.5 px-4 text-left font-bold text-slate-600 dark:text-slate-300">
                    PO Attainment Percentage (NBA Target: ≥ 60%)
                  </td>
                  {poColumns.map((po) => {
                    const pData = poAttainmentsMap[po];
                    const pct = pData?.percentage;
                    const isAtt = typeof pct === "number" && pct >= 60;
                    return (
                      <td key={po} className="py-2.5 px-2.5 text-center">
                        {pct != null ? (
                          <span className={isAtt ? "ui-badge-success" : "ui-badge-warning"}>
                            {pct}%
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td colSpan={5} className="py-2.5 px-4 text-left font-bold text-slate-500 dark:text-slate-400">
                    Accreditation Compliance Status
                  </td>
                  {poColumns.map((po) => {
                    const pData = poAttainmentsMap[po];
                    const pct = pData?.percentage;
                    const isAtt = typeof pct === "number" && pct >= 60;
                    return (
                      <td key={po} className="py-2.5 px-2.5 text-center">
                        {copoAttainment?.has_data && pct != null ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-extrabold ${
                              isAtt
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {isAtt ? "Attained" : "Pending"}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal text-[11px]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* ── Dual-Tab Analytics Container (Section 5.1): Key Insights vs AI Remedies ── */}
      <div className="ui-card space-y-4">
        {/* Tab Toggle Header */}
        <div className="ui-card-header">
          <div className="ui-tab-bar-in !flex-nowrap">
            <button
              type="button"
              onClick={() => setAnalyticsTab("insights")}
              className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                analyticsTab === "insights" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
              }`}
            >
              <Lightbulb className={`w-3.5 h-3.5 ${analyticsTab === "insights" ? "text-white" : "text-tabicon"}`} />
              <span>Key Insights ({keyInsights.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAnalyticsTab("remedies")}
              className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                analyticsTab === "remedies" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 ${analyticsTab === "remedies" ? "text-white" : "text-amber-500"}`} />
              <span>Suggestions &amp; Remedies ({aiRemedies.length})</span>
            </button>
          </div>

          {analyticsTab === "insights" ? (
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400 font-mono hidden md:inline">
                σ = √( (1/N) * Σ(xᵢ - μ)² )
              </span>
              <span className="ui-badge-code uppercase">
                Formula-Based Analytics
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleRegenerateAiRemedies}
              disabled={regeneratingAi}
              className="ui-btn-secondary-sm cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regeneratingAi ? "animate-spin" : ""}`} />
              <span>{regeneratingAi ? "Analyzing Classroom..." : "Regenerate AI Remedies"}</span>
            </button>
          )}
        </div>

        {/* Tab 1: Key Statistical Insights */}
        {analyticsTab === "insights" && (
          <div className="space-y-3">
            <p className="section-mini-cap">
              Deterministic, factual classroom insights derived strictly from assessment and attainment variance formulas (no AI hallucination risk).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {keyInsights.map((insight: any, idx: number) => {
                const isWarning = insight.status === "warning";
                const isSuccess = insight.status === "success";

                return (
                  <div
                    key={idx}
                    className={`ui-subcard flex flex-col justify-between transition hover:border-indigo-300 hover:shadow-md ${
                      isWarning
                        ? "!bg-amber-50/40 dark:!bg-amber-950/20 !border-amber-200 dark:!border-amber-800"
                        : isSuccess
                        ? "!bg-emerald-50/40 dark:!bg-emerald-950/20 !border-emerald-200 dark:!border-emerald-800"
                        : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="card-ti font-bold text-slate-800 dark:text-slate-200">
                          {insight.title}
                        </span>
                        {insight.std_dev !== undefined && (
                          <span className="ui-badge-code font-mono">
                            σ = {insight.std_dev}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {insight.description}
                      </p>
                      <p className="ui-muted-text mt-1 leading-relaxed">
                        {insight.detail}
                      </p>
                    </div>

                    {insight.mean !== undefined && (
                      <div className="pt-2.5 mt-3 border-t border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-[11px] font-medium text-slate-500">
                        <span>Mean (μ): {insight.mean}%</span>
                        <span>Variance (σ²): {insight.variance}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: AI-Supported Remedial Action Recommendations */}
        {analyticsTab === "remedies" && (
          <div className="space-y-3">
            <p className="section-mini-cap">
              Context-grounded pedagogical recommendations generated by AI using verified classroom telemetry (CIA, MCQ, K-levels &amp; CO standard deviations).
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {aiRemedies.map((remedy: any, idx: number) => {
                const isHigh = remedy.priority === "High";
                const isMed = remedy.priority === "Medium";

                return (
                  <div
                    key={idx}
                    className="ui-subcard flex flex-col justify-between space-y-3 hover:border-indigo-300 hover:shadow-md transition"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span
                          className={
                            isHigh
                              ? "inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                              : isMed
                              ? "ui-badge-warning"
                              : "ui-badge-info"
                          }
                        >
                          {remedy.priority} Priority
                        </span>
                        <span className="ui-muted-text">
                          {remedy.timeline || "Immediate"}
                        </span>
                      </div>

                      <h4 className="card-ti font-bold text-slate-900 dark:text-white leading-snug">
                        {remedy.title}
                      </h4>

                      <p className="ui-muted-text mt-1">
                        <strong className="text-slate-700 dark:text-slate-300">Diagnosis: </strong>
                        {remedy.diagnosis}
                      </p>

                      <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                        <strong className="text-[#1D0EFF] dark:text-indigo-400 font-semibold">
                          Intervention Plan:{" "}
                        </strong>
                        {remedy.action}
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 font-medium border-t border-slate-100 pt-2 dark:border-slate-800">
                      Category: <span className="text-slate-700 dark:text-slate-300 font-semibold">{remedy.category}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── CIA Deep Dive Details Modal ──────────────────────────────────────── */}
      {showCiaDetailsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-4xl p-6 shadow-2xl border border-gray-100 dark:border-gray-700 flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-700 mb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-violet-600" />
                  CIA Performance Deep Dive & Analytics
                </h3>
                <p className="text-xs text-gray-500">
                  Interactive K-level breakdown with interchangeable Bar and Line graph visualizations
                </p>
              </div>
              <button
                onClick={() => setShowCiaDetailsModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Controls Bar: Filters & Graph Toggle */}
            <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3 mb-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="ui-label uppercase">K-Level:</span>
                  <StyledSelect
                    value={selectedCiaKFilter}
                    onChange={(e) => setSelectedCiaKFilter(e.target.value)}
                    className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[160px]"
                  >
                    <option value="ALL">All K-Levels (K1-K6)</option>
                    <option value="K1">K1 - Remember</option>
                    <option value="K2">K2 - Understand</option>
                    <option value="K3">K3 - Apply</option>
                    <option value="K4">K4 - Analyze</option>
                    <option value="K5">K5 - Evaluate</option>
                    <option value="K6">K6 - Create</option>
                  </StyledSelect>
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <span className="ui-label uppercase">Classroom Test:</span>
                  <StyledSelect
                    value={selectedCiaTestId}
                    onChange={(e) => setSelectedCiaTestId(e.target.value)}
                    className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[190px]"
                  >
                    <option value="ALL">All Available Assessments</option>
                    {cia.historical_tests?.map((t: any) => (
                      <option key={t.test_id} value={t.test_id}>
                        {t.test_name} ({t.average_score_pct}%)
                      </option>
                    ))}
                  </StyledSelect>
                </div>
              </div>

              {/* Interchangeable Bar and Line Graph Toggle */}
              <div className="ui-tab-bar-in !flex-nowrap">
                <button
                  type="button"
                  onClick={() => setCiaChartType("bar")}
                  className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                    ciaChartType === "bar" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
                >
                  <BarChart3 className={`w-3.5 h-3.5 ${ciaChartType === "bar" ? "text-white" : "text-tabicon"}`} />
                  <span>Bar Graph</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCiaChartType("line")}
                  className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                    ciaChartType === "line" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
                >
                  <LineChart className={`w-3.5 h-3.5 ${ciaChartType === "line" ? "text-white" : "text-tabicon"}`} />
                  <span>Line Graph</span>
                </button>
              </div>
            </div>

            {/* Chart Area */}
            <div className="flex-1 overflow-y-auto">
              <div className="h-80 w-full">
                <ReactApexChart
                  key={`cia-chart-${ciaChartType}-${selectedCiaKFilter}-${selectedCiaTestId}-${ciaFilteredKLevels.length}`}
                  options={ciaChartOptions}
                  series={ciaChartSeries}
                  type={ciaChartType}
                  height={300}
                />
              </div>

              {/* Historical Tests Table */}
              <div className="mt-4">
                <h4 className="section-mini-cap uppercase tracking-wider font-bold mb-2">
                  Assessment History &amp; Comparative Turnout
                </h4>
                <div className="ui-subcard !p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="ui-table !mt-0 text-left">
                      <thead>
                        <tr>
                          <th>Test Name</th>
                          <th className="text-center">Date</th>
                          <th className="text-center">Avg Score</th>
                          <th className="text-center">Pass Rate</th>
                          <th className="text-center">Highest</th>
                          <th className="text-center">Lowest</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayHistoricalTests && displayHistoricalTests.length > 0 ? (
                          displayHistoricalTests.map((t: any) => (
                            <tr key={t.test_id}>
                              <td className="font-semibold text-slate-900 dark:text-white">
                                {t.test_name}
                              </td>
                              <td className="text-center text-slate-500 whitespace-nowrap">{t.date || "Recent"}</td>
                              <td className="text-center font-bold text-[#1D0EFF] whitespace-nowrap">{t.average_score_pct}%</td>
                              <td className="text-center font-bold text-emerald-600 whitespace-nowrap">{t.pass_rate_pct}%</td>
                              <td className="text-center text-slate-600 whitespace-nowrap">{t.highest_score_pct}%</td>
                              <td className="text-center text-slate-600 whitespace-nowrap">{t.lowest_score_pct}%</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-slate-400">
                              No CIA assessment tests recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MCQ Deep Dive Details Modal ──────────────────────────────────────── */}
      {showMcqDetailsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-4xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-amber-500" />
                  MCQ Performance Deep Dive &amp; Analytics
                </h3>
                <p className="section-mini-cap">
                  Detailed analysis across formative test sessions with Bar and Line graphs
                </p>
              </div>
              <button
                onClick={() => setShowMcqDetailsModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Controls Bar: Filters & Graph Toggle */}
            <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="ui-label uppercase">Score Tier:</span>
                  <StyledSelect
                    value={selectedMcqTierFilter}
                    onChange={(e) => setSelectedMcqTierFilter(e.target.value)}
                    className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[165px]"
                  >
                    <option value="ALL">All Cohort Tiers</option>
                    <option value="HIGH">High (&gt; 80%)</option>
                    <option value="GOOD">Good (60-80%)</option>
                    <option value="AVERAGE">Average (40-60%)</option>
                    <option value="REMEDIAL">Needs Remedy (&lt; 40%)</option>
                  </StyledSelect>
                </div>
              </div>

              {/* Interchangeable Bar and Line Graph Toggle */}
              <div className="ui-tab-bar-in !flex-nowrap">
                <button
                  type="button"
                  onClick={() => setMcqChartType("bar")}
                  className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                    mcqChartType === "bar" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
                >
                  <BarChart3 className={`w-3.5 h-3.5 ${mcqChartType === "bar" ? "text-white" : "text-tabicon"}`} />
                  <span>Bar Graph</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMcqChartType("line")}
                  className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                    mcqChartType === "line" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
                >
                  <LineChart className={`w-3.5 h-3.5 ${mcqChartType === "line" ? "text-white" : "text-tabicon"}`} />
                  <span>Line Graph</span>
                </button>
              </div>
            </div>

            {/* Chart Area */}
            <div className="flex-1 overflow-y-auto">
              <div className="h-80 w-full">
                <ReactApexChart
                  key={`mcq-chart-${mcqChartType}-${selectedMcqTierFilter}-${filteredMcqHistorical.length}`}
                  options={mcqChartOptions}
                  series={mcqChartSeries}
                  type={mcqChartType}
                  height={300}
                />
              </div>

              {/* Formative Quizzes Table */}
              <div className="mt-4">
                <h4 className="section-mini-cap uppercase tracking-wider font-bold mb-2">
                  Formative Quiz Assessments
                </h4>
                <div className="ui-subcard !p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="ui-table !mt-0 text-left">
                      <thead>
                        <tr>
                          <th>Quiz Name</th>
                          <th className="text-center">Avg Score</th>
                          <th className="text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredMcqHistorical && filteredMcqHistorical.length > 0 ? (
                          filteredMcqHistorical.map((h: any) => (
                            <tr key={h.test_id || h.id}>
                              <td className="font-semibold text-slate-900 dark:text-white">
                                <span>{h.title || h.test_name || `Quiz #${h.test_id}`}</span>
                                {h.tier_meta && (
                                  <span className="ml-2 text-xs font-medium text-slate-500">({h.tier_meta})</span>
                                )}
                              </td>
                              <td className="text-center font-bold text-amber-600 whitespace-nowrap">{h.average_score_pct}%</td>
                              <td className="text-center whitespace-nowrap">
                                <span className={(h.average_score_pct || 0) >= 70 ? "ui-badge-success" : "ui-badge-warning"}>
                                  {(h.average_score_pct || 0) >= 70 ? "Target Met" : "Below Target"}
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={3} className="py-6 text-center text-slate-400">
                              No formative quizzes found in this score tier.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── CO-PO Attainment Matrix Modal ────────────────────────────────────── */}
      {showCopoMatrixModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="ui-icon-badge !h-10 !w-10 rounded-xl bg-[#D9DDFF] text-[#2E24F6]">
                  <Grid3X3 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="section-ti">
                      CO-PO Attainment Articulation Matrix
                    </h2>
                    <span className="ui-badge-info uppercase">
                      NBA Accredited Standard
                    </span>
                  </div>
                  <p className="section-mini-cap">
                    Direct cell attainment calculation = (CO Level × Weight) / 3.0 • PO Level = Σ(CO Level × W) / Σ(W)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCopoMatrixModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {/* Formula & Benchmark Info Box */}
              <div className="ui-subcard !bg-[#f9faff] !border-[#eceffb] dark:!bg-slate-800/60 dark:!border-slate-700 space-y-1.5">
                <div className="font-bold text-xs text-[#1D0EFF] dark:text-indigo-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Accredited Program Outcome Articulation Framework
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
                  Course Outcome (CO) attainment percentages derived from internal CIA and formative MCQ assessments are converted to a 3.0 scale. Each cell calculates how strongly the CO satisfies the Program Outcome based on its curriculum weight (1, 2, or 3). The PO attainment level is the weighted average across all mapped COs.
                </p>
              </div>

              {/* Matrix Table */}
              <div className="ui-subcard !p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="ui-table !mt-0 text-center">
                    <thead>
                      <tr>
                        <th className="text-left min-w-[90px]">Course Outcome</th>
                        <th className="text-left min-w-[200px]">Description &amp; Competency</th>
                        <th className="text-center min-w-[90px]">Bloom&apos;s Level</th>
                        <th className="text-center min-w-[90px]">CO Attain %</th>
                        <th className="text-center min-w-[90px]">CO Level (0-3)</th>
                        {poColumns.map((po) => {
                          const pData = poAttainmentsMap[po];
                          return (
                            <th key={po} className="text-center min-w-[75px]">
                              <div>{po}</div>
                              <div className="text-[10px] font-normal text-slate-400 normal-case tracking-normal">
                                {pData?.label ? pData.label.split(" ")[0] : "Target"}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {(copoMatrix.length > 0 ? copoMatrix : copoGrid).length > 0 ? (
                        (copoMatrix.length > 0 ? copoMatrix : copoGrid).map((row: any) => {
                          const coCode = row.co;
                          const desc = row.description || "Course Outcome Competency";
                          const bloom = row.bloom_level || "Apply";
                          const coPct = row.co_percentage ?? 0;
                          const coLvl = row.co_level ?? (Math.round((coPct / 100) * 3 * 100) / 100);

                          return (
                            <tr key={coCode}>
                              <td className="text-left ui-table-code whitespace-nowrap">
                                {coCode}
                              </td>
                              <td className="text-left text-slate-600 dark:text-slate-300 text-xs leading-relaxed max-w-xs">
                                {desc}
                              </td>
                              <td className="text-center whitespace-nowrap">
                                <span className="ui-badge-info">
                                  {bloom}
                                </span>
                              </td>
                              <td className="text-center">
                                <span className="font-extrabold text-slate-800 dark:text-slate-100 text-xs">
                                  {coPct}%
                                </span>
                              </td>
                              <td className="text-center">
                                <span className="font-bold text-[#1D0EFF] dark:text-indigo-400 text-xs">
                                  {typeof coLvl === "number" ? coLvl.toFixed(2) : coLvl}
                                </span>
                              </td>
                              {poColumns.map((po) => {
                                const w = row.weights ? (row.weights[po] || 0) : (row[po] || 0);
                                const attVal = row.attainments ? (row.attainments[po] || 0) : (w > 0 ? Math.round(((coLvl * w) / 3) * 100) / 100 : 0);

                                let cellBg = "text-slate-300 dark:text-slate-600";
                                if (attVal >= 2.0) {
                                  cellBg = "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800";
                                } else if (attVal >= 1.5) {
                                  cellBg = "bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold border border-indigo-200 dark:border-indigo-800";
                                } else if (attVal > 0) {
                                  cellBg = "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-medium border border-amber-200 dark:border-amber-800";
                                }

                                return (
                                  <td key={po} className="text-center">
                                    {attVal > 0 ? (
                                      <div className={`inline-block py-1 px-2 rounded-xl text-center ${cellBg}`}>
                                        <span className="text-xs font-bold block">{attVal.toFixed(2)}</span>
                                        <span className="text-[9px] opacity-70 block">W: {w}</span>
                                      </div>
                                    ) : (
                                      <span className="text-slate-300 dark:text-slate-600 font-normal">-</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5 + poColumns.length} className="py-8 text-center text-slate-400">
                            <Info className="w-7 h-7 mx-auto mb-1.5 opacity-50" />
                            <p className="text-xs font-semibold text-slate-600">No articulation matrix data</p>
                            <p className="section-mini-cap mt-0.5">
                              No CIA test marks or student evaluation records exist for this classroom yet
                            </p>
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot className="bg-slate-50/90 dark:bg-slate-900/90 font-bold border-t-2 border-indigo-200/80 dark:border-slate-700 text-xs">
                      <tr>
                        <td colSpan={5} className="py-3 px-4 text-left font-extrabold text-slate-800 dark:text-slate-200">
                          Direct PO Attainment Level (0 - 3.0 scale)
                        </td>
                        {poColumns.map((po) => {
                          const pData = poAttainmentsMap[po];
                          const lvl = pData?.level != null ? (typeof pData.level === "number" ? pData.level.toFixed(2) : pData.level) : "—";
                          return (
                            <td key={po} className="py-3 px-2.5 text-center font-extrabold text-[#1D0EFF] dark:text-indigo-400 text-sm">
                              {lvl}
                            </td>
                          );
                        })}
                      </tr>
                      <tr>
                        <td colSpan={5} className="py-2.5 px-4 text-left font-bold text-slate-600 dark:text-slate-300">
                          PO Attainment Percentage (NBA Target: ≥ 60%)
                        </td>
                        {poColumns.map((po) => {
                          const pData = poAttainmentsMap[po];
                          const pct = pData?.percentage;
                          const isAtt = typeof pct === "number" && pct >= 60;
                          return (
                            <td key={po} className="py-2.5 px-2.5 text-center">
                              {pct != null ? (
                                <span className={isAtt ? "ui-badge-success" : "ui-badge-warning"}>
                                  {pct}%
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                      <tr>
                        <td colSpan={5} className="py-2.5 px-4 text-left font-bold text-slate-500 dark:text-slate-400">
                          Accreditation Compliance Status
                        </td>
                        {poColumns.map((po) => {
                          const pData = poAttainmentsMap[po];
                          const pct = pData?.percentage;
                          const isAtt = typeof pct === "number" && pct >= 60;
                          return (
                            <td key={po} className="py-2.5 px-2.5 text-center">
                              {copoAttainment?.has_data && pct != null ? (
                                <span
                                  className={`inline-flex items-center gap-1 text-[10px] font-extrabold ${
                                    isAtt
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-amber-600 dark:text-amber-400"
                                  }`}
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  {isAtt ? "Attained" : "Pending"}
                                </span>
                              ) : (
                                <span className="text-slate-400 font-normal text-[11px]">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 px-6 border-t border-slate-100 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Overall Classroom PO Score:{" "}
                {copoAttainment?.has_data && copoAttainment?.average_po_level != null ? (
                  <>
                    <strong className="text-[#1D0EFF]">{copoAttainment.average_po_level} / 3.0</strong> ({copoAttainment.average_po_percentage}%)
                  </>
                ) : (
                  <span className="text-slate-400 font-medium">Awaiting assessment calculations</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setShowCopoMatrixModal(false)}
                className="ui-btn-secondary cursor-pointer"
              >
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
