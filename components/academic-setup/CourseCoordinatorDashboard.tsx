import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Loader2,
  Maximize2,
  Minimize2,
  UserCheck,
  Users,
} from "lucide-react";
import Models from "@/imports/models.import";
import MarqueeFilterText from "@/components/common/MarqueeFilterText";
import CourseSyllabusCompletionCard from "@/components/course-dashboard/CourseSyllabusCompletionCard";
import CourseCiaDistributionCard from "@/components/course-dashboard/CourseCiaDistributionCard";
import CourseMcqDistributionCard from "@/components/course-dashboard/CourseMcqDistributionCard";
import CourseCiaKLevelCard from "@/components/course-dashboard/CourseCiaKLevelCard";
import CourseMcqKLevelCard from "@/components/course-dashboard/CourseMcqKLevelCard";
import CourseCoAttainmentCard from "@/components/course-dashboard/CourseCoAttainmentCard";
import CourseOutcomesMatrixCard from "@/components/course-dashboard/CourseOutcomesMatrixCard";
import CourseClassroomPerformanceCard from "@/components/course-dashboard/CourseClassroomPerformanceCard";
import CourseQuestionBankCard from "@/components/course-dashboard/CourseQuestionBankCard";
import CourseInsightsCard from "@/components/course-dashboard/CourseInsightsCard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface CourseCoordinatorDashboardProps {
  courseId: number | string;
  courseMetadata?: any;
  onNavigateToTab?: (tab: string) => void;
}

export default function CourseCoordinatorDashboard({
  courseId,
}: CourseCoordinatorDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [allClassrooms, setAllClassrooms] = useState<any[]>([]);
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<(number | string)[] | undefined>(
    undefined
  );
  const [filterExpanded, setFilterExpanded] = useState(false);

  const [ciaKThreshold, setCiaKThreshold] = useState<number>(50);
  const [mcqKThreshold, setMcqKThreshold] = useState<number>(50);

  // Initial load: fetch overview to populate classroom list + select all classrooms
  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    Models.course
      .analytics_overview(courseId)
      .then((res) => {
        if (cancelled) return;
        setOverview(res);
        const cls = res?.classrooms || [];
        setAllClassrooms(cls);
        setSelectedInstanceIds(cls.map((c: any) => c.instance_id));
      })
      .catch((err) => {
        console.error("Failed to fetch course analytics overview", err);
        if (!cancelled) setOverview(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  // Refetch summary counters whenever classroom filter changes
  useEffect(() => {
    if (!courseId || selectedInstanceIds === undefined) return;
    let cancelled = false;
    Models.course
      .analytics_overview(courseId, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setOverview(res);
      })
      .catch((err) => {
        console.error("Failed to refresh course overview summary", err);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, selectedInstanceIds]);

  const toggleClassroom = (id: number | string) => {
    setSelectedInstanceIds((prev) => {
      const current = prev ?? allClassrooms.map((c) => c.instance_id);
      return current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
    });
  };

  const summary = overview?.summary || {};
  const mcqAttended = summary?.mcq_attended || {
    total_attended: 0,
    with_viva_count: 0,
    without_viva_count: 0,
  };

  const mcqPieSeries = useMemo(
    () => [mcqAttended.with_viva_count || 0, mcqAttended.without_viva_count || 0],
    [mcqAttended]
  );

  const mcqPieOptions: any = useMemo(
    () => ({
      chart: { type: "pie", toolbar: { show: false }, fontFamily: "inherit" },
      labels: ["With Viva", "Without Viva"],
      colors: ["#003d8e", "#94a3b8"],
      legend: { show: false },
      dataLabels: { enabled: false },
      stroke: { width: 1 },
      tooltip: { y: { formatter: (v: number) => `${v} attended` } },
    }),
    []
  );

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center py-16">
        <Loader2 className="w-7 h-7 animate-spin text-[#003d8e]" />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-4">
      {/* ── Always-Visible Sticky Parent Section (#1 Classroom Filter + #2 Summary Cards) ── */}
      <div className="sticky top-0 z-10 flex flex-col gap-3 py-1  dark:bg-slate-950/95 backdrop-blur-sm">
        {/* #2: Summary Stat Cards (matching Syllabus tab stat-card classes) */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 auto-rows-fr gap-3">
          <div className="stat-card stat-card-indigo">
            <GraduationCap
              aria-hidden="true"
              className="h-8 w-8 shrink-0 text-color2 dark:text-indigo-400"
            />
            <div className="min-w-0">
              <p className="stat-value">
                {summary.total_classrooms ?? 0}
                <span className="ml-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  / {summary.all_classrooms_count ?? allClassrooms.length}
                </span>
              </p>
              <p className="stat-label truncate">Classrooms</p>
            </div>
          </div>

          <div className="stat-card stat-card-emerald">
            <UserCheck
              aria-hidden="true"
              className="h-8 w-8 shrink-0 text-[#ba3de7] dark:text-[#ba3de7] dark:text-emerald-400"
            />
            <div className="min-w-0">
              <p className="stat-value">
                {summary.total_faculties_assigned ?? 0}
              </p>
              <p className="stat-label truncate">Faculties Assigned</p>
            </div>
          </div>

          <div className="stat-card stat-card-amber">
            <Users
              aria-hidden="true"
              className="h-8 w-8 shrink-0 text-amber-500 dark:text-amber-400"
            />
            <div className="min-w-0">
              <p className="stat-value">
                {summary.total_students_assigned ?? 0}
              </p>
              <p className="stat-label truncate">Students Assigned</p>
            </div>
          </div>

          <div className="stat-card stat-card-cyan">
            <CheckCircle2
              aria-hidden="true"
              className="h-8 w-8 shrink-0 text-teal-600 dark:text-teal-400"
            />
            <div className="min-w-0">
              <p className="stat-value">
                {summary.cia_completed_count ?? 0}
                <span className="ml-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  / {summary.cia_total_count ?? 0}
                </span>
              </p>
              <p className="stat-label truncate">CIA Completed</p>
            </div>
          </div>

          <div className="stat-card stat-card-purple justify-between col-span-2 md:col-span-1">
            <div className="flex items-center gap-3 min-w-0">
              <ClipboardCheck
                aria-hidden="true"
                className="h-8 w-8 shrink-0 text-[#ea9e33] dark:text-purple-400"
              />
              <div className="min-w-0">
                <p className="stat-value">
                  {mcqAttended.total_attended}
                  <span className="ml-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  (Viva: {mcqAttended.with_viva_count} / No Viva: {mcqAttended.without_viva_count})
                </span>
                </p>
                <p className="stat-label truncate">MCQ Attended</p>
                {/* <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  Viva: {mcqAttended.with_viva_count} / No Viva: {mcqAttended.without_viva_count}
                </p> */}
              </div>
            </div>
            <div className="relative w-10 h-10 flex-shrink-0">
              {mcqPieSeries.some((v) => v > 0) ? (
                <ReactApexChart options={mcqPieOptions} series={mcqPieSeries} type="pie" height={40} width={40} />
              ) : (
                <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700" />
              )}
            </div>
          </div>
        </div>

        {/* #1: Compact Extendable Classroom Filter Bar */}
        <div
          className={`ui-card !py-2 !px-3.5 flex items-center gap-2.5 transition-all ${
            filterExpanded ? "flex-wrap" : "flex-wrap sm:flex-nowrap justify-between"
          }`}
        >
          <div className="flex items-center gap-2 shrink-0">
            <span className="section-ti-sec !text-xs whitespace-nowrap">
              Classrooms
            </span>
            <span className="ui-badge-code !py-0.5 !px-1.5 !text-[10px] tabular-nums">
              {selectedInstanceIds?.length ?? 0}/{allClassrooms.length}
            </span>
            {!filterExpanded && (
              <span
                aria-hidden="true"
                className="hidden sm:inline-block h-5 w-px bg-slate-200 dark:bg-slate-700 ml-0.5"
              />
            )}
          </div>

          <div
            className={`flex items-center gap-1.5 min-w-0 ${
              filterExpanded
                ? "order-3 w-full flex-wrap overflow-y-auto max-h-32 pt-2 border-t border-slate-100 dark:border-slate-800"
                : "flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            }`}
          >
            {allClassrooms.length > 0 ? (
              allClassrooms.map((c) => {
                const checked = (selectedInstanceIds ?? []).includes(c.instance_id);
                return (
                  <label
                    key={c.instance_id}
                    className={`neurobe-filter-choice shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition whitespace-nowrap ${
                      checked
                        ? "bg-sky-50 border-[#b8d4f4] text-[#003d8e] dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleClassroom(c.instance_id)}
                      className="accent-[#003d8e] w-3.5 h-3.5 flex-shrink-0"
                    />
                    <MarqueeFilterText
                      text={c.classroom_name}
                      tooltip={c.classroom_name}
                      maxWidth={180}
                    />
                  </label>
                );
              })
            ) : (
              <span className="no-content-text">No active classrooms mapped to this course</span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0 ml-auto">
            <button
              type="button"
              onClick={() => setSelectedInstanceIds(allClassrooms.map((c) => c.instance_id))}
              className="ui-btn-ghost cursor-pointer !px-2 !py-1 !text-[11px]"
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setSelectedInstanceIds([])}
              className="ui-btn-ghost cursor-pointer !px-2 !py-1 !text-[11px] !text-slate-500 dark:!text-slate-400"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setFilterExpanded((v) => !v)}
              className="ui-btn-secondary-sm cursor-pointer !px-2.5 !py-1 !text-[11px]"
            >
              {filterExpanded ? (
                <>
                  <Minimize2 className="h-3 w-3" />
                  <span>Normalize</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3 w-3" />
                  <span>Extend</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ── #3, #4, #5, #6: Distributions & Per-Classroom K-Level Stats ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-4 items-stretch">
        <CourseCiaDistributionCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
        />
        <CourseMcqDistributionCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
        />
        <CourseCiaKLevelCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
          threshold={ciaKThreshold}
          onThresholdChange={setCiaKThreshold}
        />
        <CourseMcqKLevelCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
          threshold={mcqKThreshold}
          onThresholdChange={setMcqKThreshold}
        />
      </div>

      {/* ── #9: Syllabus Completion Section on Top ── */}
      <CourseSyllabusCompletionCard
        courseId={courseId}
        selectedInstanceIds={selectedInstanceIds}
      />

      {/* ── #7 & #8: Aggregated CO Attainment & Toggleable CO-PO / CO-PSO Matrix ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4">
          <CourseCoAttainmentCard
            courseId={courseId}
            selectedInstanceIds={selectedInstanceIds}
          />
        </div>
        <div className="lg:col-span-8">
          <CourseOutcomesMatrixCard
            courseId={courseId}
            selectedInstanceIds={selectedInstanceIds}
          />
        </div>
      </div>

      {/* ── Classroom-Wise Performance (Full Page only) ── */}
      <CourseClassroomPerformanceCard
        courseId={courseId}
        selectedInstanceIds={selectedInstanceIds}
      />

      {/* ── Question Bank Section at Last ── */}
      <CourseQuestionBankCard courseId={courseId} />

      {/* ── Key Insights & Suggestions / Remedies at Last ── */}
      <CourseInsightsCard
        courseId={courseId}
        selectedInstanceIds={selectedInstanceIds}
        ciaKThreshold={ciaKThreshold}
        mcqKThreshold={mcqKThreshold}
      />
    </div>
  );
}
