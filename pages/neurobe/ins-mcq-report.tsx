import { useEffect, useState, useMemo } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import {
  ChevronLeft,
  FileBarChart,
  Users,
  CheckCircle,
  XCircle,
  BarChart2,
  AlertTriangle,
  Download,
  Trophy,
  TrendingUp,
  Search,
} from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import PrivateRouter from "@/hook/privateRouter";
import Models from "@/imports/models.import";
import PageHeader from "@/components/common-components/PageHeader";
import StatTabCard from "@/components/academic-setup/StatTabCard";

interface StudentReport {
  student_email: string;
  score_pct: number;
  correct: number;
  unanswered: number;
  incorrect?: number;
  total_questions?: number;
  tab_switch_count: number;
  time_taken_seconds: number;
  auto_submitted: boolean;
  flagged: boolean;
  per_question: Array<{ question_id: string; selected_option: string; is_correct: boolean }>;
}

interface QuestionReport {
  question_id: string;
  question_index?: number;
  question_text?: string;
  options?: string[];
  correct_answer?: string;
  correct_count: number;
  unanswered_count: number;
  incorrect_count?: number;
  total_attempts?: number;
  correct_pct: number;
}

interface ReportData {
  test_id: string;
  test_code: string;
  title: string;
  completed_at: string | null;
  total_students: number;
  submitted_count: number;
  class_avg_pct: number;
  pass_count: number;
  fail_count: number;
  highest_score_pct: number;
  lowest_score_pct: number;
  flagged_students: number;
  students: StudentReport[];
  questions: QuestionReport[];
}

// ──────────────────────────────────────────────────────────────────────────────

const scoreColor = (pct: number) => {
  if (pct >= 75) return "text-emerald-600 dark:text-emerald-400";
  if (pct >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
};

const ScoreBar = ({ pct }: { pct: number }) => (
  <div className="relative h-1.5 w-full rounded-full bg-gray-200 dark:bg-gray-700">
    <div
      className={`absolute left-0 top-0 h-1.5 rounded-full transition-all duration-700 ${
        pct >= 75 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500"
      }`}
      style={{ width: `${Math.min(100, pct)}%` }}
    />
  </div>
);

// ──────────────────────────────────────────────────────────────────────────────

const MCQTestReport = () => {
  const dispatch = useDispatch();
  const router = useRouter();
  const { test_id, test_title, course_id } = router.query;

  const testId = Array.isArray(test_id) ? test_id[0] : test_id;
  const testTitle = Array.isArray(test_title) ? test_title[0] : test_title;

  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ReportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    dispatch(setPageTitle("Test Report — MCQ Assessment"));
  }, [dispatch]);

  useEffect(() => {
    if (!testId) return;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data: any = await Models.mcq.get_test_report(testId);
        setReport(data as ReportData);
      } catch (e: any) {
        setError(e?.message || "Failed to load report");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [testId]);

  const filteredStudents = useMemo(() => {
    if (!report) return [];
    // Only show students who actually submitted (answered at least 1 question or spent time)
    const attended = report.students.filter(
      (st) => (st.correct + (st.incorrect ?? 0) + st.unanswered) > 0 || st.time_taken_seconds > 0 || (st.per_question?.length || 0) > 0
    );
    if (!search.trim()) return attended;
    const s = search.toLowerCase();
    return attended.filter((st) =>
      st.student_email.toLowerCase().includes(s)
    );
  }, [report, search]);

  const nonAttendingStudents = useMemo(() => {
    if (!report) return [];
    return report.students.filter(
      (st) => (st.correct + (st.incorrect ?? 0) + st.unanswered) === 0 && st.time_taken_seconds === 0 && (st.per_question?.length || 0) === 0
    );
  }, [report]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="space-y-3 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-[#1D0EFF] border-t-transparent" />
          <p className="ui-muted-text">Loading assessment report…</p>
        </div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div className="ui-card flex max-w-md flex-col items-center gap-3 p-8 text-center">
          <XCircle className="h-10 w-10 text-rose-500" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {error || "Report not found"}
          </p>
          <button
            type="button"
            onClick={() => router.back()}
            className="ui-btn-secondary mt-1"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-5 pb-12">
      {/* Hero Header */}
      <PageHeader
        className="ui-hero-card-curve-bottom !mb-0"
        title="Assessment Report"
        subtitle={report.title || testTitle}
        icon={<FileBarChart className="h-6 w-6 text-[#2E24F6]" />}
        records={report.test_code}
        actionBtn2={{
          label: "Back",
          icon: <ChevronLeft className="h-4 w-4" />,
          onClick: () => router.back(),
          outline: true,
        }}
        actionBtn1={{
          label: "Export / Print",
          icon: <Download className="h-4 w-4" />,
          onClick: () => window.print(),
        }}
      />

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTabCard
          colorTheme="indigo"
          icon={<Users className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />}
          label="Total Students"
          subLabel="Assigned Cohort"
          count={report.total_students}
        />
        <StatTabCard
          colorTheme="emerald"
          icon={<CheckCircle className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />}
          label="Submitted"
          subLabel="Completed Test"
          count={report.submitted_count}
        />
        <StatTabCard
          colorTheme="amber"
          icon={<AlertTriangle className="h-7 w-7 text-amber-600 dark:text-amber-400" />}
          label="Not Attended"
          subLabel="Pending / Absent"
          count={nonAttendingStudents.length}
        />
        <StatTabCard
          colorTheme="purple"
          icon={<BarChart2 className="h-7 w-7 text-purple-600 dark:text-purple-400" />}
          label="Class Avg"
          subLabel="Mean Percentage"
          count={`${report.class_avg_pct.toFixed(1)}%`}
        />
        <StatTabCard
          colorTheme="cyan"
          icon={<Trophy className="h-7 w-7 text-cyan-600 dark:text-cyan-400" />}
          label="Passed"
          subLabel="Meets Threshold"
          count={report.pass_count}
        />
        <StatTabCard
          colorTheme="rose"
          icon={<XCircle className="h-7 w-7 text-rose-600 dark:text-rose-400" />}
          label="Failed"
          subLabel="Below Threshold"
          count={report.fail_count}
        />
        <StatTabCard
          colorTheme="emerald"
          icon={<TrendingUp className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />}
          label="Highest Score"
          subLabel="Top Performance"
          count={`${report.highest_score_pct.toFixed(1)}%`}
        />
        <StatTabCard
          colorTheme="rose"
          icon={<AlertTriangle className="h-7 w-7 text-rose-600 dark:text-rose-400" />}
          label="Flagged"
          subLabel="Integrity Alerts"
          count={report.flagged_students}
        />
      </div>

      {/* Results Container */}
      <div className="ui-card-bg space-y-5">
        {/* Per Student Table */}
        <div className="ui-card space-y-4">
          <div className="ui-card-header !mb-0 border-b border-[#DDE3FA] pb-4 dark:border-slate-800">
            <div>
              <h2 className="section-ti !text-sm sm:!text-base">
                Student Results ({filteredStudents.length} attended)
              </h2>
              <p className="ui-muted-text !text-xs">
                Sorted from highest to lowest percentage score
              </p>
            </div>
            <div className="ui-search-wrap w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by email…"
                className="ui-search-input !h-9 !pl-10 !text-xs"
              />
            </div>
          </div>

          <div className="ui-subcard !p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ui-table !mt-0 text-left">
                <thead>
                  <tr>
                    <th className="w-12 text-center">#</th>
                    <th>Student Email</th>
                    <th className="text-center">Score</th>
                    <th className="text-center">Correct</th>
                    <th className="text-center">Wrong</th>
                    <th className="text-center">Unanswered</th>
                    <th className="text-center">Tab Switches</th>
                    <th className="text-center">Time</th>
                    <th className="text-center">Flagged</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs font-medium text-slate-400">
                        No students have submitted this assessment yet.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents
                      .slice()
                      .sort((a, b) => b.score_pct - a.score_pct)
                      .map((s, idx) => (
                        <tr
                          key={s.student_email}
                          className={s.flagged ? "!bg-rose-50/40 dark:!bg-rose-950/15" : ""}
                        >
                          <td className="text-center font-semibold text-slate-400">{idx + 1}</td>
                          <td className="font-semibold text-slate-900 dark:text-white">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{s.student_email}</span>
                              {s.auto_submitted && (
                                <span className="ui-badge-warning">
                                  Auto-Submitted
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="text-center">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`text-sm font-black ${scoreColor(s.score_pct)}`}>
                                {s.score_pct.toFixed(1)}%
                              </span>
                              <ScoreBar pct={s.score_pct} />
                            </div>
                          </td>
                          <td className="text-center font-bold text-emerald-600 dark:text-emerald-400">
                            {s.correct}
                          </td>
                          <td className="text-center font-bold text-rose-500 dark:text-rose-400">
                            {s.incorrect ?? Math.max(0, (report?.questions?.length || s.total_questions || 0) - s.correct - s.unanswered)}
                          </td>
                          <td className="text-center font-medium text-slate-500 dark:text-slate-400">
                            {s.unanswered}
                          </td>
                          <td className="text-center">
                            <span
                              className={`font-bold ${
                                s.tab_switch_count > 0
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-slate-400"
                              }`}
                            >
                              {s.tab_switch_count}
                            </span>
                          </td>
                          <td className="text-center font-medium text-slate-500 dark:text-slate-400">
                            {s.time_taken_seconds > 0
                              ? `${Math.round(s.time_taken_seconds / 60)}m`
                              : "—"}
                          </td>
                          <td className="text-center">
                            {s.flagged ? (
                              <span className="ui-badge-danger !inline-flex !items-center !gap-1 !rounded-full">
                                <AlertTriangle className="h-3 w-3" />
                                Flagged
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Not Attended Students */}
        {nonAttendingStudents.length > 0 && (
          <div className="ui-card space-y-4 !border-amber-200 dark:!border-amber-900/40">
            <div className="ui-card-header !mb-0 border-b border-amber-100 pb-4 dark:border-amber-900/30">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge !h-8 !w-8 rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="section-ti !text-sm sm:!text-base">
                    Did Not Attend ({nonAttendingStudents.length} students)
                  </h2>
                  <p className="ui-muted-text !text-xs">
                    These students were enrolled but did not submit the assessment.
                  </p>
                </div>
              </div>
            </div>

            <div className="ui-subcard !p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="ui-table !mt-0 text-left">
                  <thead>
                    <tr>
                      <th className="w-12 text-center">#</th>
                      <th>Student Email</th>
                      <th className="w-40 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nonAttendingStudents.map((s, idx) => (
                      <tr key={s.student_email}>
                        <td className="text-center font-semibold text-slate-400">{idx + 1}</td>
                        <td className="font-semibold text-slate-700 dark:text-slate-300">{s.student_email}</td>
                        <td className="text-center">
                          <span className="ui-badge-warning !inline-flex !items-center !gap-1 !rounded-full">
                            <AlertTriangle className="h-3 w-3" />
                            Not Attended
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PrivateRouter(MCQTestReport);
