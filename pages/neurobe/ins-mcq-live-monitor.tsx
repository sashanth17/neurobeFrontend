import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import {
  Activity,
  Users,
  CheckCircle,
  AlertTriangle,
  ChevronLeft,
  BarChart2,
  Wifi,
  WifiOff,
  RefreshCw,
  XCircle,
  Shield,
  Zap,
  Calendar,
  Clock,
  ExternalLink,
} from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import { Success, Failure } from "@/utils/function.utils";
import PrivateRouter from "@/hook/privateRouter";
import { useLiveMonitor, StudentStat } from "@/hooks/useLiveMonitor";
import Models from "@/imports/models.import";
import PageHeader from "@/components/common-components/PageHeader";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import StyledSelect from "@/components/academic-admin/StyledSelect";

// ──────────────────────────────────────────────────────────────────────────────

const statusColor: Record<string, string> = {
  active: "bg-emerald-400",
  submitted: "bg-indigo-400",
  offline: "bg-gray-300",
  idle: "bg-yellow-400",
  Flagged: "bg-red-400",
};

const statusLabel: Record<string, string> = {
  active: "Active",
  submitted: "Submitted",
  offline: "Offline",
  idle: "Idle",
  Flagged: "Flagged",
};

// ──────────────────────────────────────────────────────────────────────────────

const MCQLiveMonitor = () => {
  const dispatch = useDispatch();
  const router = useRouter();
  const { test_id, test_title, course_id } = router.query;

  const testId = Array.isArray(test_id) ? test_id[0] : test_id;
  const testTitle = Array.isArray(test_title) ? test_title[0] : test_title;

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [httpStats, setHttpStats] = useState<any>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [availableTests, setAvailableTests] = useState<any[]>([]);
  const [loadingTests, setLoadingTests] = useState(false);
  const [currentServerTime, setCurrentServerTime] = useState<number>(Date.now());
  const [eventHistory, setEventHistory] = useState<any[]>([]);
  const [eventFilter, setEventFilter] = useState<"all" | "warnings" | "submissions">("all");

  // 10-second ticker to re-evaluate live window dynamically
  useEffect(() => {
    const clock = setInterval(() => setCurrentServerTime(Date.now()), 10000);
    return () => clearInterval(clock);
  }, []);

  const { isConnected, studentStats, kpis, lastEvent, sendEndTest, requestSnapshot } =
    useLiveMonitor(testId);

  // Accumulate live events for parsed activity log stream
  useEffect(() => {
    if (!lastEvent) return;
    setEventHistory((prev) => {
      const isDuplicate = prev.length > 0 && JSON.stringify(prev[0]) === JSON.stringify(lastEvent);
      if (isDuplicate) return prev;
      const augmented = {
        ...lastEvent,
        _receivedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        _id: Math.random().toString(36).substring(2, 9),
      };
      return [augmented, ...prev.slice(0, 49)];
    });
  }, [lastEvent]);

  useEffect(() => {
    dispatch(setPageTitle("Live Monitor — MCQ Test"));
  }, [dispatch]);

  // Load available tests to allow faculty to switch between tests or auto-select active test
  const loadAvailableTests = async () => {
    setLoadingTests(true);
    try {
      const res: any = await Models.mcq.list_tests(course_id ? { course_id } : {}).catch(() => []);
      const list: any[] = Array.isArray(res) ? res : (res?.data || []);
      const active = list.filter((t: any) => {
        const s = (t.status || "").toLowerCase();
        return s !== "cancelled" && s !== "canceled";
      });
      setAvailableTests(active);

      // If testId is not present in URL, auto-select the first Live test or first active test
      if (!testId && active.length > 0) {
        const now = Date.now();
        const liveOne = active.find((t: any) => {
          if (t.status?.toLowerCase() === "live") return true;
          if (t.test_window_start && t.test_window_end) {
            const ws = new Date(t.test_window_start).getTime();
            const we = new Date(t.test_window_end).getTime();
            return now >= ws && now <= we;
          }
          return false;
        });
        const chosen = liveOne || active[0];
        router.replace(
          {
            pathname: router.pathname,
            query: {
              ...router.query,
              test_id: chosen.test_id || chosen.id,
              test_title: chosen.title,
              course_id: chosen.course_id || router.query.course_id,
            },
          },
          undefined,
          { shallow: true }
        );
      }
    } catch (err) {
      console.error("Failed to load tests for live monitor:", err);
    } finally {
      setLoadingTests(false);
    }
  };

  useEffect(() => {
    loadAvailableTests();
  }, [course_id]);

  // Current test object from available list
  const currentTestObj = useMemo(() => {
    return availableTests.find((t) => (t.test_id || t.id) === testId) || null;
  }, [availableTests, testId]);

  // Dynamic evaluation: is this test currently Live?
  const isCurrentLive = useMemo(() => {
    if (!currentTestObj) {
      return (httpStats?.status || "").toLowerCase() === "live";
    }
    const rawSt = (currentTestObj.status || "").toLowerCase();
    if (rawSt === "live" || rawSt === "active" || rawSt === "ongoing") return true;
    if (currentTestObj.test_window_start && currentTestObj.test_window_end) {
      const ws = new Date(currentTestObj.test_window_start).getTime();
      const we = new Date(currentTestObj.test_window_end).getTime();
      return currentServerTime >= ws && currentServerTime <= we;
    }
    return false;
  }, [currentTestObj, currentServerTime, httpStats]);

  // Load initial HTTP snapshot
  useEffect(() => {
    if (!testId) return;
    const loadStats = async () => {
      try {
        const res: any = await Models.mcq.get_live_stats(testId).catch(() => null);
        setHttpStats(res);
      } catch {
        // silently ignore
      } finally {
        setLoadingInitial(false);
      }
    };
    loadStats();
    const interval = setInterval(loadStats, 15000); // refresh every 15s
    return () => clearInterval(interval);
  }, [testId]);

  // Merge HTTP stats with WS stats per student
  const mergedStudents: StudentStat[] = useMemo(() => {
    const map = new Map<string, StudentStat>();
    if (httpStats?.per_student) {
      for (const s of httpStats.per_student) {
        const key = String(s.student_email || "").trim().toLowerCase();
        map.set(key, {
          student_email: s.student_email,
          answered: s.answered || 0,
          correct: s.correct || 0,
          incorrect: s.incorrect || 0,
          score_pct: s.score_pct || 0,
          tab_switch_count: s.tab_switch_count || 0,
          flagged: s.flagged || false,
          status: s.status || "offline",
        });
      }
    }
    for (const ws of studentStats) {
      const key = String(ws.student_email || "").trim().toLowerCase();
      const prev = map.get(key);
      map.set(key, {
        ...(prev || {}),
        ...ws,
        answered: Math.max(prev?.answered || 0, ws.answered || 0),
        correct: Math.max(prev?.correct || 0, ws.correct || 0),
        incorrect: Math.max(prev?.incorrect || 0, ws.incorrect || 0),
        score_pct: ws.score_pct || prev?.score_pct || 0,
        tab_switch_count: Math.max(prev?.tab_switch_count || 0, ws.tab_switch_count || 0),
        flagged: Boolean(prev?.flagged || ws.flagged),
        status: prev?.status === "submitted" ? "submitted" : ws.status,
      });
    }
    return Array.from(map.values());
  }, [studentStats, httpStats]);

  const displayKpis = useMemo(() => {
    if (isConnected && kpis.totalEnrolled > 0) return kpis;
    if (httpStats) {
      return {
        connected: httpStats.connected_now || 0,
        submitted: httpStats.submitted_count || 0,
        totalEnrolled: httpStats.total_enrolled || 0,
        avgScore: httpStats.avg_score_pct || 0,
        completionPct: httpStats.completion_rate_pct || 0,
      };
    }
    return kpis;
  }, [isConnected, kpis, httpStats]);

  const flaggedCount = mergedStudents.filter((s) => s.flagged).length;

  const handleEndTest = async () => {
    if (!testId) return;
    try {
      sendEndTest("Instructor ended test from Live Monitor");
      await Models.mcq.cancel_test(testId).catch(() => null);
      Success("Test ended. All students have been disconnected.");
      setConfirmEnd(false);
      setTimeout(() => router.push(`/neurobe/ins-mcq-test-execution?course_id=${course_id || ""}`), 1500);
    } catch (e: any) {
      Failure(e?.message || "Failed to end test");
    }
  };

  return (
    <div className="min-h-screen space-y-5 pb-12">
      {/* Hero Header */}
      <PageHeader
        className="ui-hero-card-curve-bottom !mb-0"
        title="Live Monitor"
        subtitle={
          currentTestObj?.title ||
          testTitle ||
          "Monitor active assessments, attendance, and proctoring telemetry in real time"
        }
        icon={<Activity className="h-6 w-6 text-[#2E24F6]" />}
        record3={testId && isCurrentLive ? "• Live Assessment" : undefined}
        draft={testId && !isCurrentLive ? "⏳ Upcoming Assessment" : undefined}
        rightContent={
          <div className="flex flex-wrap items-center gap-2">
            {/* WS Connection Badge */}
            <span
              className={
                isConnected
                  ? "ui-badge-success !rounded-full !px-3 !py-1.5"
                  : "ui-badge-neutral !inline-flex !items-center !gap-1.5 !rounded-full !px-3 !py-1.5"
              }
            >
              {isConnected ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              <span>{isConnected ? "WS Connected" : "Reconnecting…"}</span>
            </span>

            <button
              type="button"
              onClick={() => router.back()}
              className="ui-btn-secondary-sm"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>

            {testId && (
              <button
                type="button"
                onClick={() => router.push(`/neurobe/ins-mcq-report?test_id=${testId}`)}
                className="ui-btn-secondary-sm"
              >
                <BarChart2 className="h-3.5 w-3.5 text-[#2E24F6]" />
                <span>Report</span>
              </button>
            )}

            {/* Snapshot refresh */}
            <button
              type="button"
              onClick={requestSnapshot}
              title="Request fresh snapshot"
              className="ui-btn-icon !rounded-full !p-2 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            {/* End Test Button */}
            {!confirmEnd ? (
              <button
                type="button"
                onClick={() => setConfirmEnd(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 hover:bg-rose-700 px-4 py-1.5 text-xs font-bold !text-white shadow-xs transition active:scale-[0.98] cursor-pointer"
              >
                <XCircle className="h-4 w-4 !text-white" />
                <span className="!text-white">End Test</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 dark:border-rose-900/50 dark:bg-rose-950/40">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-300">Confirm end?</span>
                <button
                  type="button"
                  onClick={handleEndTest}
                  className="rounded-full bg-rose-600 hover:bg-rose-700 px-3 py-1 text-xs font-bold !text-white cursor-pointer"
                >
                  Yes, End
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmEnd(false)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        }
      />

      {/* Assessment Selector Toolbar */}
      {availableTests.length > 0 && (
        <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <span className="ui-label uppercase whitespace-nowrap">Assessment:</span>
            <StyledSelect
              value={testId || ""}
              onChange={(e) => {
                const chosen = availableTests.find((t) => (t.test_id || t.id) === e.target.value);
                if (chosen) {
                  router.replace(
                    {
                      pathname: router.pathname,
                      query: {
                        ...router.query,
                        test_id: chosen.test_id || chosen.id,
                        test_title: chosen.title,
                        course_id: chosen.course_id || router.query.course_id,
                      },
                    },
                    undefined,
                    { shallow: true }
                  );
                }
              }}
              className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[260px] max-w-[460px]"
            >
              {availableTests.map((t) => {
                const tid = t.test_id || t.id;
                const isL = (() => {
                  if ((t.status || "").toLowerCase() === "live") return true;
                  if (t.test_window_start && t.test_window_end) {
                    const ws = new Date(t.test_window_start).getTime();
                    const we = new Date(t.test_window_end).getTime();
                    return currentServerTime >= ws && currentServerTime <= we;
                  }
                  return false;
                })();
                return (
                  <option key={tid} value={tid}>
                    {isL ? "🟢 [LIVE] " : "⏳ [UPCOMING] "} {t.title} ({t.duration_minutes || 30}m)
                  </option>
                );
              })}
            </StyledSelect>
          </div>

          {currentTestObj?.test_window_start && (
            <span className="ui-badge-neutral !inline-flex !items-center !gap-1.5 !rounded-full font-mono text-[11px]">
              <Clock className="h-3 w-3 text-[#2E24F6]" />
              Window: {new Date(currentTestObj.test_window_start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – {new Date(currentTestObj.test_window_end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      )}

      {/* Empty State when no assessments exist */}
      {!testId && availableTests.length === 0 && !loadingTests && (
        <div className="ui-empty-state">
          <div className="ui-icon-badge mb-3 !h-12 !w-12 rounded-2xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
            <Activity className="h-6 w-6" />
          </div>
          <h2 className="section-ti !text-base">
            No Active Assessments Found
          </h2>
          <p className="ui-muted-text mt-1.5 max-w-md mx-auto !text-xs">
            There are currently no scheduled or ongoing assessments to monitor. You can schedule new tests from the MCQ Test Execution dashboard.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/neurobe/ins-mcq-test-execution")}
              className="ui-btn-primary"
            >
              Go to MCQ Test Execution →
            </button>
            <button
              type="button"
              onClick={() => router.push("/neurobe/my-assigned-courses")}
              className="ui-btn-secondary"
            >
              Faculty Dashboard
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatTabCard
          colorTheme="indigo"
          icon={<Users className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />}
          label="Total Enrolled"
          subLabel="Registered Cohort"
          count={displayKpis.totalEnrolled}
        />
        <StatTabCard
          colorTheme="emerald"
          icon={<Wifi className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />}
          label="Connected Live"
          subLabel="Active Sessions"
          count={displayKpis.connected}
        />
        <StatTabCard
          colorTheme="purple"
          icon={<CheckCircle className="h-7 w-7 text-purple-600 dark:text-purple-400" />}
          label="Submitted"
          subLabel="Completed Tests"
          count={displayKpis.submitted}
        />
        <StatTabCard
          colorTheme="amber"
          icon={<Zap className="h-7 w-7 text-amber-600 dark:text-amber-400" />}
          label="Completion"
          subLabel="Submission Rate"
          count={`${Math.round(displayKpis.completionPct)}%`}
        />
        <StatTabCard
          colorTheme="rose"
          icon={<AlertTriangle className="h-7 w-7 text-rose-600 dark:text-rose-400" />}
          label="Flagged"
          subLabel="Integrity Alerts"
          count={flaggedCount}
        />
      </div>

      {/* Main Content Wrapper */}
      <div className="ui-card-bg space-y-5">
        {/* Student List */}
        <div className="ui-card space-y-4">
          <div className="ui-card-header !mb-0 border-b border-[#DDE3FA] pb-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="ui-icon-badge !h-8 !w-8 rounded-lg bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
                <Shield className="h-4 w-4" />
              </div>
              <div>
                <h2 className="section-ti !text-sm sm:!text-base">
                  Student Monitoring Table
                </h2>
                <p className="ui-muted-text !text-xs">
                  Real-time candidate status, answered progress, and integrity telemetry
                </p>
              </div>
            </div>
            <span className="ui-badge-code !rounded-full">
              {mergedStudents.length} students
            </span>
          </div>

          <div className="ui-subcard !p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="ui-table !mt-0 text-left">
                <thead>
                  <tr>
                    <th className="whitespace-nowrap">Student Email</th>
                    <th className="whitespace-nowrap text-center">Status</th>
                    <th className="whitespace-nowrap text-center">Answered</th>
                    <th className="whitespace-nowrap text-center">Tab Switches</th>
                    <th className="whitespace-nowrap text-center">Flagged</th>
                    <th className="whitespace-nowrap text-center">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingInitial && mergedStudents.length === 0 ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 6 }).map((_, j) => (
                          <td key={j} className="py-3">
                            <div className="h-4 w-24 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : mergedStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs font-medium text-slate-400">
                        No students connected yet. Waiting for students to join…
                      </td>
                    </tr>
                  ) : (
                    mergedStudents.map((s) => (
                      <tr
                        key={s.student_email}
                        className={s.flagged ? "!bg-rose-50/40 dark:!bg-rose-950/15" : ""}
                      >
                        <td className="font-semibold text-slate-900 dark:text-white">
                          {s.student_email}
                        </td>
                        <td className="text-center">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full ${statusColor[s.status] || "bg-slate-300"}`}
                            />
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {statusLabel[s.status] || s.status}
                            </span>
                          </span>
                        </td>
                        <td className="text-center font-bold text-slate-700 dark:text-slate-300">
                          {s.answered}
                        </td>
                        <td className="text-center">
                          <span
                            className={`font-bold ${s.tab_switch_count > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-slate-400"
                              }`}
                          >
                            {s.tab_switch_count}
                          </span>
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
                        <td className="text-center">
                          {s.score_pct > 0 ? (
                            <span
                              className={`font-black ${s.score_pct >= 75
                                ? "text-emerald-600"
                                : s.score_pct >= 40
                                  ? "text-amber-600"
                                  : "text-rose-600"
                                }`}
                            >
                              {s.score_pct.toFixed(1)}%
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

        {/* Parsed Live Event Feed */}
        <div className="ui-card space-y-4">
          <div className="ui-card-header !mb-0 border-b border-[#DDE3FA] pb-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="ui-icon-badge !h-8 !w-8 rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <Activity className="h-4 w-4 animate-pulse" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="section-ti !text-sm sm:!text-base">
                  Live Event Log Feed
                </h3>
                <span className="ui-badge-neutral !rounded-full">
                  {eventHistory.length} events logged
                </span>
              </div>
            </div>

            <div className="ui-tab-bar-in !p-1">
              {(["all", "warnings", "submissions"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setEventFilter(f)}
                  className={`ui-tab-pill !px-3 !py-1 !text-xs ${eventFilter === f ? "ui-tab-pill-active" : "ui-tab-pill-inactive"
                    }`}
                >
                  {f === "all" ? "All Activity" : f === "warnings" ? "Security Alerts" : "Submissions"}
                </button>
              ))}
            </div>
          </div>

          {eventHistory.length === 0 ? (
            <div className="ui-empty-state">
              <Activity className="mb-2 h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Waiting for real-time events (student joins, tab switches, submissions)...
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {eventHistory
                .filter((evt) => {
                  const type = (evt.type || evt.event || "").toUpperCase();
                  if (eventFilter === "warnings") {
                    return type.includes("TAB") || type.includes("FLAG") || type.includes("ALERT");
                  }
                  if (eventFilter === "submissions") {
                    return type.includes("SUBMIT");
                  }
                  return true;
                })
                .map((evt) => {
                  const type = (evt.type || evt.event || "EVENT").toUpperCase();
                  const isTabSwitch = type.includes("TAB_SWITCH") || type.includes("FLAG");
                  const isSubmit = type.includes("SUBMIT");
                  const isJoin = type.includes("JOIN") || type.includes("CONNECT");
                  const isLeave = type.includes("LEFT") || type.includes("DISCONNECT");

                  let badgeClass = "ui-badge-neutral";
                  let icon = <Activity className="h-3 w-3 text-slate-500" />;
                  let label = type;

                  if (isTabSwitch) {
                    badgeClass = "ui-badge-warning";
                    icon = <AlertTriangle className="h-3 w-3 text-amber-600" />;
                    label = `Tab Switch Warning (${evt.switch_count || evt.tab_switch_count || 1})`;
                  } else if (isSubmit) {
                    badgeClass = "ui-badge-success";
                    icon = <CheckCircle className="h-3 w-3 text-emerald-600" />;
                    label = type.includes("FORCE") ? "Auto-Submitted" : "Assessment Submitted";
                  } else if (isJoin) {
                    badgeClass = "ui-badge-info";
                    icon = <Wifi className="h-3 w-3 text-blue-600" />;
                    label = "Student Joined";
                  } else if (isLeave) {
                    badgeClass = "ui-badge-neutral";
                    icon = <WifiOff className="h-3 w-3 text-slate-400" />;
                    label = "Student Disconnected";
                  }

                  return (
                    <div
                      key={evt._id || Math.random()}
                      className="ui-subcard flex flex-wrap items-center justify-between gap-3 !p-3 text-xs hover:!border-[#8472FF]/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`${badgeClass} !inline-flex !items-center !gap-1.5 !rounded-full`}>
                          {icon}
                          <span>{label}</span>
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {evt.student_email || evt.email || "Candidate"}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {evt.viva_score !== undefined && (
                          <span className="font-bold text-[#2E24F6]">Viva Score: {evt.viva_score}%</span>
                        )}
                        {evt.answers_count !== undefined && (
                          <span>Answered: {evt.answers_count} Qs</span>
                        )}
                        <span>{evt._receivedAt || "Just now"}</span>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PrivateRouter(MCQLiveMonitor);
