import React, { useEffect, useState, useMemo } from "react";
import { APP_NAME } from "@/utils/constant.utils";
import { useRouter } from "next/router";
import { useDispatch } from "react-redux";
import Head from "next/head";
import {
  ChevronLeft,
  Award,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Lock,
  Printer,
  Sparkles,
  Brain,
  MessageSquare,
  RefreshCw,
  Clock,
  HelpCircle,
  BookOpen,
  TrendingUp,
  Calendar,
  Check,
  X,
  Target,
  Layers,
  FileText,
  User,
  Info,
} from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import PrivateRouter from "@/hook/privateRouter";
import Models from "@/imports/models.import";
import PageHeader from "@/components/common-components/PageHeader";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import { getAuthUser } from "@/utils/function.utils";
import VivaResultComponent from "@/components/viva_result_component";
import { loadKatex, renderMathInHtml } from "@/components/common-components/katexLoader";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface EvaluatedQuestion {
  question_id: string;
  question_index?: number;
  question_string?: string;
  options?: string[];
  selected_option?: string | null;
  correct_option?: string | null;
  is_correct?: boolean;
  explanation?: string | null;
}

interface ScoreSummary {
  total_questions?: number;
  correct_count?: number;
  unanswered_count?: number;
  score_pct?: number;
  passed?: boolean;
}

interface TopicAnalysisItem {
  topic?: string;
  depth?: string;
  understanding_level?: string;
  feedback?: string;
  strengths?: string[];
  knowledge_gaps?: string[];
  misconceptions?: string[];
  concept_breakdown?: string[];
  mcq_questions_asked?: number;
  mcq_questions_correct?: number;
  mcq_interview_consistency?: string;
}

interface VivaReportData {
  final_summary?: string;
  key_strengths?: string[];
  topic_analysis?: TopicAnalysisItem[];
  session_metrics?: {
    total_questions_asked?: number;
    total_answered_correctly?: number;
    total_topics?: number;
    viva_score?: number;
  };
  reasoning_profile?: {
    summary?: string;
    reasoning_depth?: string;
  };
  assessment_summary?: {
    summary?: string;
    overall_understanding?: string;
    communication_skills?: {
      confidence?: string;
      articulation?: string;
    };
  };
  priority_improvement_areas?: string[];
  dialogue_history?: Array<{
    role?: string;
    speaker?: string;
    content?: string;
    text?: string;
  }>;
}

interface StudentReviewData {
  test_id: string;
  test_code: string;
  title: string;
  student_email: string;
  status: string;
  have_viva?: boolean;
  viva_threshold?: number;
  viva_eligible?: boolean;
  can_view_detailed_answers: boolean;
  message?: string;
  test_window_start?: string | null;
  test_window_end?: string | null;
  score_summary: ScoreSummary;
  questions?: EvaluatedQuestion[] | null;
  viva_score?: number | null;
  viva_report?: VivaReportData | any | null;
  evaluation_summary?: string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers for safe value display (show "—" on any missing data)
// ─────────────────────────────────────────────────────────────────────────────

const valOrDash = (val: any): string => {
  if (val === null || val === undefined) return "—";
  const s = String(val).trim();
  return s === "" ? "—" : s;
};

const renderBulletList = (arr?: string[] | null) => {
  if (!arr || !Array.isArray(arr) || arr.length === 0) {
    return <span className="font-mono text-gray-400 dark:text-gray-500">—</span>;
  }
  const filtered = arr.filter((x) => x && String(x).trim() !== "");
  if (filtered.length === 0) {
    return <span className="font-mono text-gray-400 dark:text-gray-500">—</span>;
  }
  return (
    <ul className="space-y-1.5">
      {filtered.map((item, idx) => (
        <li key={idx} className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-300">
          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
          <span className="leading-relaxed">{item}</span>
        </li>
      ))}
    </ul>
  );
};

const getUnderstandingBadge = (level?: string) => {
  const norm = String(level || "").toLowerCase().trim();
  if (norm === "weak") {
    return (
      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
        Weak
      </span>
    );
  }
  if (norm === "basic" || norm === "moderate") {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
        {norm}
      </span>
    );
  }
  if (norm === "strong" || norm === "good") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
        Strong
      </span>
    );
  }
  if (norm === "excellent") {
    return (
      <span className="inline-flex items-center rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-300">
        Excellent
      </span>
    );
  }
  return <span className="font-mono text-xs text-gray-400 dark:text-gray-500">{valOrDash(level)}</span>;
};

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

const StudentReportPage = () => {
  const router = useRouter();
  const dispatch = useDispatch();

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<StudentReviewData | null>(null);
  const [activeTab, setActiveTab] = useState<"mcq" | "viva">("mcq");
  const [questionFilter, setQuestionFilter] = useState<"all" | "incorrect" | "correct" | "unanswered">("all");

  const testId = (router.query.test_id as string) || "";
  const authUser = getAuthUser();
  const studentEmail =
    (router.query.student_email as string) ||
    authUser?.email ||
    (typeof window !== "undefined" ? localStorage.getItem("email") || "" : "");

  useEffect(() => {
    dispatch(setPageTitle("Student Assessment Report"));
    loadKatex();

    const wasDark = document.body.classList.contains("dark");
    document.body.classList.remove("dark");
    document.documentElement.classList.remove("dark");

    return () => {
      if (wasDark) {
        document.body.classList.add("dark");
      }
    };
  }, [dispatch]);

  const fetchReport = async () => {
    if (!testId) {
      setError("No Test ID was provided in the URL.");
      setLoading(false);
      return;
    }

    if (!studentEmail) {
      setError("No student email reference identified. Please log in or open from dashboard.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res: any = await Models.mcq.get_student_test_review(testId, studentEmail);
      if (res) {
        setReportData(res);
      } else {
        setError("Failed to fetch assessment review data.");
      }
    } catch (err: any) {
      console.error("[student-report] Error loading review:", err);
      const msg =
        typeof err === "string"
          ? err
          : err?.detail || err?.message || "Failed to load examination report. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (router.isReady) {
      fetchReport();
    }
  }, [router.isReady, testId, studentEmail]);

  // Format date helper
  const formatDateTime = (isoStr?: string | null) => {
    if (!isoStr) return "—";
    try {
      let str = String(isoStr).trim();
      if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(str)) {
        str = str.replace(' ', 'T');
      }
      if (str.includes('T') && !str.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(str)) {
        str += 'Z';
      }
      const d = new Date(str);
      if (isNaN(d.getTime())) return isoStr;
      return d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    } catch {
      return isoStr;
    }
  };

  // Safe normalized Viva Report parser
  const parsedVivaReport = useMemo<VivaReportData | null>(() => {
    const raw = reportData?.viva_report;
    if (!raw) return null;
    let obj = raw;
    if (typeof raw === "string") {
      try {
        obj = JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return typeof obj === "object" && obj?.report ? obj.report : obj;
  }, [reportData?.viva_report]);

  // Strict double check: ensure answers only unlock after test window has officially ended
  const isWindowStillActive = useMemo(() => {
    const endStr = reportData?.test_window_end;
    if (!endStr) return false;
    try {
      const we = new Date(endStr).getTime();
      return !isNaN(we) && Date.now() < we;
    } catch {
      return false;
    }
  }, [reportData?.test_window_end]);

  // Determine if Viva tab should be available
  const hasVivaTab = Boolean(
    reportData?.have_viva && (parsedVivaReport || reportData?.viva_eligible || reportData?.viva_score !== null)
  );

  // Filtered questions
  const filteredQuestions = useMemo(() => {
    const list = reportData?.questions || [];
    if (questionFilter === "incorrect") {
      return list.filter((q) => !q.is_correct && q.selected_option !== null && String(q.selected_option).trim() !== "");
    }
    if (questionFilter === "correct") {
      return list.filter((q) => q.is_correct);
    }
    if (questionFilter === "unanswered") {
      return list.filter((q) => q.selected_option === null || q.selected_option === undefined || String(q.selected_option).trim() === "");
    }
    return list;
  }, [reportData?.questions, questionFilter]);

  // Loading state
  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="ui-card flex w-full max-w-sm flex-col items-center justify-center py-10 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#003d8e] border-t-transparent" />
          <p className="section-ti-sec mt-3">Loading student assessment report…</p>
          <p className="ui-muted-text mt-1">Fetching evaluation summary and breakdown</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !reportData) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6">
        <div className="ui-card w-full max-w-md space-y-4 !border-rose-200 p-8 text-center dark:!border-rose-900/40">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-500 dark:border-rose-800 dark:bg-rose-950/40">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="section-ti !text-lg">Unable to Load Report</h2>
          <p className="ui-muted-text leading-relaxed">
            {error || "Could not retrieve examination details. The assessment may not exist or access is restricted."}
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={fetchReport}
              className="ui-btn-primary"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => router.push("/auraiq/student-dashboard")}
              className="ui-btn-secondary"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { score_summary } = reportData;
  const totalQuestions = score_summary?.total_questions ?? (reportData.questions?.length ?? 0);
  const correctCount = score_summary?.correct_count ?? 0;
  const unansweredCount = score_summary?.unanswered_count ?? 0;
  // Derive incorrect answers: total - correct - unanswered
  const incorrectCount = Math.max(0, totalQuestions - correctCount - unansweredCount);
  const scorePct = score_summary?.score_pct;
  const isPassed = score_summary?.passed;

  const can_view_detailed_answers = Boolean(
    reportData.can_view_detailed_answers && !isWindowStillActive && (reportData.questions?.length || 0) > 0
  );

  return (
    <div className="min-h-screen space-y-3 pb-8">
      <Head>
        <title>Assessment Report — {reportData.title || APP_NAME}</title>
      </Head>

      <div className="space-y-4">
        {/* ── Top Header Card - Standard PageHeader ────────────────────── */}
        <PageHeader
          className="ui-hero-card-curve-bottom !mb-0"
          title={valOrDash(reportData.title)}
          subtitle={`Student Evaluation Report &bull; Candidate: <span class="font-semibold text-slate-700 dark:text-slate-200">${valOrDash(reportData.student_email)}</span>${reportData.test_window_start ? ` &bull; Window: <span class="font-mono text-slate-700 dark:text-slate-200">${formatDateTime(reportData.test_window_start)}</span>` : ''}`}
          icon={<Award className="h-6 w-6 text-[#003d8e]" />}
          records={reportData.test_code ? `Code: ${reportData.test_code}` : undefined}
          record2={valOrDash(reportData.status)}
          record3={isPassed !== undefined ? (isPassed ? "Passed" : "Needs Review") : undefined}
          draft={
            reportData.have_viva
              ? reportData.viva_eligible
                ? `Viva Eligible (${valOrDash(reportData.viva_threshold)}%)`
                : `Viva Threshold Not Met (${valOrDash(reportData.viva_threshold)}%)`
              : undefined
          }
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/auraiq/student-dashboard"),
          }}
          actionBtn2={{
            label: "Print",
            icon: <Printer className="h-4 w-4" />,
            onClick: () => window.print(),
            outline: true,
          }}
        />

        {/* ── System / API Message Banner ─────────────────────────────────── */}
        {reportData.message && (
          <div className="ui-subcard flex items-start gap-2.5 !border-indigo-200/80 !bg-[#d3f4ff]/60 p-3 text-xs text-[#111044] dark:!border-indigo-900/40 dark:!bg-indigo-950/20 dark:text-indigo-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#003d8e] dark:text-indigo-400" />
            <p className="leading-relaxed">{reportData.message}</p>
          </div>
        )}

        {/* ── Evaluation Summary Banner (if provided) ─────────────────────── */}
        {reportData.evaluation_summary && (
          <div className="ui-subcard flex items-start gap-2.5 !border-purple-200 !bg-purple-50/50 p-3.5 text-xs text-purple-950 dark:!border-purple-900/40 dark:!bg-purple-950/20 dark:text-purple-200">
            <Brain className="mt-0.5 h-4 w-4 shrink-0 text-purple-600 dark:text-purple-400" />
            <div>
              <span className="ui-badge-purple">Evaluation Summary</span>
              <p className="ui-body-text mt-1.5 !text-xs leading-relaxed">{reportData.evaluation_summary}</p>
            </div>
          </div>
        )}

        {/* ── Viva Ineligibility Notice (if viva configured but threshold not met) ─ */}
        {reportData.have_viva && !reportData.viva_eligible && (
          <div className="ui-subcard flex items-start gap-2.5 !border-amber-200 !bg-amber-50/80 p-3.5 text-xs text-amber-900 dark:!border-amber-900/50 dark:!bg-amber-950/20 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-xs font-bold">Viva Voce Round Notice</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300/90">
                This assessment was configured with an AI Viva Voce session requiring a minimum MCQ score of{" "}
                <strong>{valOrDash(reportData.viva_threshold)}%</strong>. Your evaluated MCQ score was{" "}
                <strong>{scorePct !== undefined && scorePct !== null ? `${scorePct}%` : "—"}</strong>. Evaluation is based on your MCQ responses alone.
              </p>
            </div>
          </div>
        )}

        {/* ── KPI Metric Cards - Standard Horizontal Pastel StatTabCards ─────── */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {/* Score Pct */}
          <StatTabCard
            icon={<Award className="h-8 w-8 shrink-0 text-color2 dark:text-indigo-400" />}
            label="Evaluated Score"
            subLabel={isPassed !== undefined ? (isPassed ? "Passed" : "Needs Review") : undefined}
            count={scorePct !== undefined && scorePct !== null ? `${scorePct}%` : "—"}
            colorTheme="indigo"
          />

          {/* Correct */}
          <StatTabCard
            icon={<CheckCircle className="h-8 w-8 shrink-0 text-[#ba3de7] dark:text-[#ba3de7] dark:text-emerald-400" />}
            label="Correct Answers"
            subLabel={`${score_summary?.correct_count ?? 0} of ${totalQuestions} questions`}
            count={score_summary?.correct_count ?? "—"}
            colorTheme="emerald"
          />

          {/* Viva Score / Status or Incorrect */}
          {reportData.have_viva ? (
            <StatTabCard
              icon={<Sparkles className="h-8 w-8 shrink-0 text-amber-500 dark:text-amber-400" />}
              label="AI Viva Voce"
              subLabel={reportData.viva_eligible ? "Oral Viva Evaluation" : "Threshold Not Met"}
              count={
                reportData.viva_score !== null && reportData.viva_score !== undefined
                  ? `${reportData.viva_score}%`
                  : (parsedVivaReport?.assessment_summary?.overall_understanding?.replace(/_/g, " ") || (reportData.viva_eligible ? "Evaluated" : "N/A"))
              }
              valueClassName={
                reportData.viva_score === null || reportData.viva_score === undefined
                  ? "!text-[15px] sm:!text-[17px] !leading-6 capitalize"
                  : undefined
              }
              colorTheme="amber"
            />
          ) : (
            <StatTabCard
              icon={<XCircle className="h-8 w-8 shrink-0 text-rose-600 dark:text-rose-400" />}
              label="Incorrect Answers"
              subLabel={`${incorrectCount} of ${totalQuestions} questions`}
              count={score_summary ? incorrectCount : "—"}
              colorTheme="rose"
            />
          )}

          {/* Result / Status */}
          <StatTabCard
            icon={<Target className="h-8 w-8 shrink-0 text-[#ea9e33] dark:text-purple-400" />}
            label="Assessment Status"
            subLabel={isPassed !== undefined ? (isPassed ? "Completed & Passed" : "Requires Attention") : "Evaluation Completed"}
            count={isPassed !== undefined ? (isPassed ? "Passed" : "Needs Review") : "Evaluated"}
            valueClassName="!text-[15px] sm:!text-[17px] !leading-6"
            colorTheme="purple"
          />
        </div>

        <div className="ui-card-bg space-y-4">
          {/* ── Mode Toggle: Shown if Viva is Enabled ────────────────────── */}
          {hasVivaTab && (
            <div className="ui-tab-bar-in">
              <button
                type="button"
                onClick={() => setActiveTab("mcq")}
                className={`ui-tab-pill !px-3.5 !py-1.5 ${
                  activeTab === "mcq" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <BookOpen className={`${activeTab === "mcq" ? "text-white" : "text-tabicon"} h-3.5 w-3.5`} />
                <span>MCQ Assessment</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("viva")}
                className={`ui-tab-pill !px-3.5 !py-1.5 ${
                  activeTab === "viva" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <Sparkles className={`${activeTab === "viva" ? "text-white" : "text-amber-500"} h-3.5 w-3.5`} />
                <span>AI Viva Voce Report</span>
              </button>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════════════ */}
          {/* VIEW 1: MCQ Results View                                         */}
          {/* ═════════════════════════════════════════════════════════════════ */}
          {activeTab === "mcq" && (
            <div className="space-y-4">
              {/* Detailed Question Review Section */}
              <div className="ui-card space-y-4">
                <div className="ui-card-header flex-col items-start gap-3 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-2.5">
                    <div className="ui-icon-badge">
                      <FileText />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="section-ti">Question-by-Question Breakdown</h2>
                        {can_view_detailed_answers ? (
                          <span className="ui-badge-success">Answer Key Unlocked</span>
                        ) : (
                          <span className="ui-badge-warning">
                            <Lock className="h-3 w-3" /> Locked
                          </span>
                        )}
                      </div>
                      <p className="ui-muted-text mt-0.5">
                        Inspect questions, submitted responses, and official rationale.
                      </p>
                    </div>
                  </div>

                  {/* Filter Pills (Enabled only when detailed answers are unlocked) */}
                  {can_view_detailed_answers && (
                    <div className="ui-tab-bar-in max-w-full flex-nowrap overflow-x-auto scrollbar-thin">
                      <button
                        type="button"
                        onClick={() => setQuestionFilter("all")}
                        className={`ui-tab-pill !px-3 !py-1 ${
                          questionFilter === "all" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                        }`}
                      >
                        <span>All ({reportData.questions?.length || 0})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuestionFilter("incorrect")}
                        className={`ui-tab-pill !px-3 !py-1 ${
                          questionFilter === "incorrect" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                        }`}
                      >
                        <span>Incorrect ({incorrectCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuestionFilter("correct")}
                        className={`ui-tab-pill !px-3 !py-1 ${
                          questionFilter === "correct" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                        }`}
                      >
                        <span>Correct ({correctCount})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuestionFilter("unanswered")}
                        className={`ui-tab-pill !px-3 !py-1 ${
                          questionFilter === "unanswered" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                        }`}
                      >
                        <span>Unanswered ({unansweredCount})</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Case A: Window is Still Open (Answers Locked) */}
                {!can_view_detailed_answers && (
                  <div className="ui-subcard flex flex-col items-center space-y-3 py-8 text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d0eff4] text-[#003d8e] dark:bg-indigo-950/60 dark:text-indigo-300">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div className="mx-auto max-w-md space-y-1.5">
                      <h3 className="section-ti">Detailed Answer Key Confidential</h3>
                      <p className="section-mini-cap leading-relaxed">
                        To preserve examination integrity, individual correct answers, choice comparisons, and question
                        explanations will unlock automatically after the scheduled test window closes.
                      </p>
                      <div className="pt-1">
                        <span className="ui-badge-code font-mono">
                          Unlocks on: {formatDateTime(reportData.test_window_end)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Case B: Window is Closed (Detailed Answers Unlocked) */}
                {can_view_detailed_answers && (
                  <div className="space-y-3">
                    {filteredQuestions.length === 0 ? (
                      <div className="ui-empty-state !py-8">
                        <p className="ui-muted-text">No questions match the selected filter.</p>
                      </div>
                    ) : (
                      filteredQuestions.map((q, idx) => {
                        const isUnanswered =
                          q.selected_option === null ||
                          q.selected_option === undefined ||
                          String(q.selected_option).trim() === "";
                        return (
                          <div
                            key={q.question_id || idx}
                            className={`ui-subcard space-y-3 p-4 transition-all ${
                              q.is_correct
                                ? "!border-emerald-200 dark:!border-emerald-900/50"
                                : isUnanswered
                                ? "!border-slate-200 dark:!border-slate-800"
                                : "!border-rose-200 dark:!border-rose-900/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2">
                                <span className="ui-badge-code font-mono">
                                  Q{q.question_index ?? idx + 1}
                                </span>
                                <span
                                  className={
                                    q.is_correct
                                      ? "ui-badge-success"
                                      : isUnanswered
                                      ? "ui-badge-info"
                                      : "ui-badge-danger"
                                  }
                                >
                                  {q.is_correct ? "Correct" : isUnanswered ? "Unanswered" : "Incorrect"}
                                </span>
                              </div>
                            </div>

                            <div className="ui-body-text rich-text-content katex-rendered !font-semibold leading-relaxed">
                              <div
                                dangerouslySetInnerHTML={{
                                  __html: renderMathInHtml(q.question_string || "—"),
                                }}
                              />
                            </div>

                            {/* Options Grid */}
                            <div className="space-y-2 pt-1">
                              {(q.options || []).map((optText, oIdx) => {
                                const isSelected =
                                  String(q.selected_option || "").trim().toLowerCase() ===
                                  String(optText).trim().toLowerCase();
                                const isCorrectOpt =
                                  String(q.correct_option || "").trim().toLowerCase() ===
                                  String(optText).trim().toLowerCase();

                                let optBorder =
                                  "border-[#DFE6F2] bg-[#FAFCFF] text-[#0F172A] dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-200";
                                if (isCorrectOpt) {
                                  optBorder =
                                    "border-emerald-400 bg-emerald-50/70 text-emerald-900 font-semibold dark:border-emerald-500/60 dark:bg-emerald-950/40 dark:text-emerald-200";
                                } else if (isSelected && !isCorrectOpt) {
                                  optBorder =
                                    "border-rose-400 bg-rose-50/70 text-rose-900 dark:border-rose-500/60 dark:bg-rose-950/40 dark:text-rose-200";
                                }

                                return (
                                  <div
                                    key={oIdx}
                                    className={`flex items-center justify-between rounded-xl border p-3 text-xs ${optBorder}`}
                                  >
                                    <span className="flex min-w-0 flex-1 items-center gap-2.5">
                                      <span className="shrink-0 font-mono text-slate-400 dark:text-slate-500">
                                        {String.fromCharCode(65 + oIdx)}.
                                      </span>
                                      <span
                                        className="rich-text-content katex-rendered min-w-0 flex-1"
                                        dangerouslySetInnerHTML={{
                                          __html: renderMathInHtml(optText || "—"),
                                        }}
                                      />
                                    </span>

                                    <div className="ml-2 flex shrink-0 items-center gap-2">
                                      {isCorrectOpt && (
                                        <span className="ui-badge-success">
                                          <Check className="h-3 w-3" /> Correct Answer
                                        </span>
                                      )}
                                      {isSelected && !isCorrectOpt && (
                                        <span className="ui-badge-danger">
                                          <X className="h-3 w-3" /> Your Selection
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Explanation Box */}
                            <div className="rounded-xl border border-indigo-200/80 bg-[#d3f4ff]/70 p-3.5 text-xs leading-relaxed text-[#111044] dark:border-indigo-900/40 dark:bg-indigo-950/20 dark:text-indigo-200">
                              <strong className="ui-label mb-1 block !text-[10px] uppercase tracking-wider !text-[#003d8e] dark:!text-indigo-400">
                                Rationale &amp; Explanation:
                              </strong>
                              <div
                                className="ui-body-text rich-text-content katex-rendered !text-xs"
                                dangerouslySetInnerHTML={{
                                  __html: renderMathInHtml(q.explanation || "—"),
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═════════════════════════════════════════════════════════════════ */}
          {/* VIEW 2: AI Viva Voce Report View                                 */}
          {/* ═════════════════════════════════════════════════════════════════ */}
          {activeTab === "viva" && hasVivaTab && (
            <div className="flex w-full flex-1 flex-col">
              <VivaResultComponent
                report={{
                  ...(parsedVivaReport || (typeof reportData?.viva_report === "object" ? reportData?.viva_report : {})),
                  session_metrics: {
                    ...(parsedVivaReport?.session_metrics || {}),
                    viva_score: reportData?.viva_score ?? parsedVivaReport?.session_metrics?.viva_score,
                  },
                }}
                testDetails={{
                  title: reportData?.title,
                  secure_code: reportData?.test_code,
                  test_id: reportData?.test_id,
                }}
                studentEmail={studentEmail}
                dialogueMessages={parsedVivaReport?.dialogue_history}
                loading={loading}
                onBackToDashboard={() => router.push("/auraiq/student-dashboard")}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PrivateRouter(StudentReportPage);
