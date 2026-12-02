import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { CoursePushPullItem, KLevelKey } from "@/services/academicAdminAnalytics.service";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface CoursePushPullFullscreenModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "cia" | "mcq";
  targetBenchmark: number;
  coursesPushingUp: CoursePushPullItem[];
  coursesPullingDown: CoursePushPullItem[];
  activeKLevels?: KLevelKey[];
  department?: string;
  batch?: string;
  scope?: string;
}

type FilterCategory = "all" | "pushing_up" | "pulling_down";
type SortField = "score" | "diff" | "code" | "name" | "semester" | "department";
type SortOrder = "asc" | "desc";

export const CoursePushPullFullscreenModal: React.FC<CoursePushPullFullscreenModalProps> = ({
  isOpen,
  onClose,
  type,
  targetBenchmark,
  coursesPushingUp,
  coursesPullingDown,
  department = "ALL",
  batch = "ALL",
  scope = "ALL",
}) => {
  // Filter and Sorting State
  const [filterCategory, setFilterCategory] = useState<FilterCategory>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>("ALL");
  const [sortField, setSortField] = useState<SortField>("score");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  // Keyboard escape listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Combine courses into a normalized enriched list
  const allCourses = useMemo(() => {
    const list: Array<
      CoursePushPullItem & {
        isAbove: boolean;
        diffFromTarget: number;
        statusLabel: "Pull Up" | "Low / Pull Down";
      }
    > = [];

    (coursesPushingUp || []).forEach((c) => {
      const diff = Number((c.attainment_pct - targetBenchmark).toFixed(1));
      list.push({
        ...c,
        isAbove: true,
        diffFromTarget: diff,
        statusLabel: "Pull Up",
      });
    });

    (coursesPullingDown || []).forEach((c) => {
      const diff = Number((c.attainment_pct - targetBenchmark).toFixed(1));
      list.push({
        ...c,
        isAbove: false,
        diffFromTarget: diff,
        statusLabel: "Low / Pull Down",
      });
    });

    return list;
  }, [coursesPushingUp, coursesPullingDown, targetBenchmark]);

  // Extract unique departments for filter dropdown
  const uniqueDepartments = useMemo(() => {
    const depts = new Set<string>();
    allCourses.forEach((c) => {
      if (c.department_code) depts.add(c.department_code);
    });
    return Array.from(depts).sort();
  }, [allCourses]);

  // Filtered & Sorted courses
  const displayedCourses = useMemo(() => {
    let result = [...allCourses];

    // 1. Status Filter
    if (filterCategory === "pushing_up") {
      result = result.filter((c) => c.isAbove);
    } else if (filterCategory === "pulling_down") {
      result = result.filter((c) => !c.isAbove);
    }

    // 2. Department Filter
    if (selectedDeptFilter !== "ALL") {
      result = result.filter((c) => c.department_code === selectedDeptFilter);
    }

    // 3. Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (c) =>
          c.course_code.toLowerCase().includes(q) ||
          c.course_name.toLowerCase().includes(q) ||
          (c.department_code && c.department_code.toLowerCase().includes(q))
      );
    }

    // 4. Sorting
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "score":
          comparison = a.attainment_pct - b.attainment_pct;
          break;
        case "diff":
          comparison = a.diffFromTarget - b.diffFromTarget;
          break;
        case "code":
          comparison = a.course_code.localeCompare(b.course_code);
          break;
        case "name":
          comparison = a.course_name.localeCompare(b.course_name);
          break;
        case "semester":
          comparison = (a.semester || 0) - (b.semester || 0);
          break;
        case "department":
          comparison = (a.department_code || "").localeCompare(b.department_code || "");
          break;
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });

    return result;
  }, [allCourses, filterCategory, selectedDeptFilter, searchQuery, sortField, sortOrder]);

  if (!isOpen) return null;

  const pullUpsCount = coursesPushingUp?.length || 0;
  const lowsCount = coursesPullingDown?.length || 0;

  const modalContent = (
    <div
      className="ui-modal-backdrop !z-[120] p-4 sm:p-6 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ui-modal-xl !max-h-[88vh] !max-w-6xl border border-[#eceffb] shadow-2xl dark:border-slate-800">
        {/* ── Popup Header ── */}
        <header className="ui-modal-header shrink-0 flex-wrap gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ui-badge-code uppercase">
                {type.toUpperCase()} Academic Performance
              </span>
              <span className="ui-badge-info">
                Benchmark: {targetBenchmark}%
              </span>
              {department !== "ALL" && (
                <span className="ui-badge-purple">
                  Dept: {department}
                </span>
              )}
              {batch !== "ALL" && (
                <span className="ui-badge-code">
                  Batch: {batch}
                </span>
              )}
              {scope !== "ALL" && (
                <span className="ui-badge-code">
                  Scope: {scope}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white sm:text-lg">
              Course Performance Highlights — Pull Ups &amp; Lows
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary-sm"
              title="Close popup (Esc)"
            >
              <span>Close</span>
              <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[10px] dark:border-slate-600 dark:bg-slate-900">
                ESC
              </kbd>
            </button>
          </div>
        </header>

        {/* ── Toolbar: Filters, Search, Ordering & Sorting Controls ── */}
        <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#eceffb] bg-[#fafbff] px-6 py-3 dark:border-slate-800 dark:bg-slate-900/90">
          {/* Left: Filter Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#eceffb] bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setFilterCategory("all")}
              className={`ui-tab-pill !py-1.5 ${filterCategory === "all" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
            >
              <span>All Courses ({allCourses.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterCategory("pushing_up")}
              className={`ui-tab-pill !py-1.5 ${filterCategory === "pushing_up" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
            >
              <svg className={`h-3.5 w-3.5 ${filterCategory === "pushing_up" ? "text-white" : "text-emerald-600"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 10l7-7m0 0l7 7m-7-7v18" />
              </svg>
              <span>Pull Ups ({pullUpsCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterCategory("pulling_down")}
              className={`ui-tab-pill !py-1.5 ${filterCategory === "pulling_down" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
            >
              <svg className={`h-3.5 w-3.5 ${filterCategory === "pulling_down" ? "text-white" : "text-rose-600"}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
              </svg>
              <span>Lows ({lowsCount})</span>
            </button>
          </div>

          {/* Right: Search + Department Filter + Sort Field + Sort Direction */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Box */}
            <div className="relative min-w-[230px] sm:min-w-[260px]">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search course code or title..."
                className="h-9 w-full rounded-full border border-[#DDE3FA] bg-white pl-9 pr-8 text-xs font-medium text-[#0F172A] shadow-sm transition placeholder:text-slate-400 hover:border-indigo-300 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Department Filter (if multiple) */}
            {uniqueDepartments.length > 1 && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="ui-label whitespace-nowrap">Dept:</span>
                <StyledSelect
                  value={selectedDeptFilter}
                  onChange={(e) => setSelectedDeptFilter(e.target.value)}
                  className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[130px]"
                >
                  <option value="ALL">ALL ({allCourses.length})</option>
                  {uniqueDepartments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </StyledSelect>
              </div>
            )}

            {/* Ordering / Sorting Field */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="ui-label whitespace-nowrap">Sort by:</span>
              <StyledSelect
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[160px]"
              >
                <option value="score">{type === "cia" ? "Attainment Score" : "Test Score"}</option>
                <option value="diff">Difference vs Target</option>
                <option value="code">Course Code</option>
                <option value="name">Course Name</option>
                <option value="semester">Semester</option>
                <option value="department">Department</option>
              </StyledSelect>
            </div>

            {/* Ascending / Descending Toggle Button */}
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
              className="ui-btn-secondary-sm !h-9"
              title={`Current: ${sortOrder === "desc" ? "Descending (Highest first)" : "Ascending (Lowest first)"}. Click to toggle.`}
            >
              {sortOrder === "desc" ? (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                  </svg>
                  <span>High → Low</span>
                </>
              ) : (
                <>
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h9m5-4v12m0 0l-4-4m4 4l4-4" />
                  </svg>
                  <span>Low → High</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── Scrollable Body: Cards Grid ── */}
        <main className="scrollbar-thin flex-1 overflow-y-auto bg-white p-5 sm:p-6 dark:bg-[#0f172a]">
          {displayedCourses.length === 0 ? (
            <div className="ui-empty-state">
              <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 shadow-inner dark:bg-slate-800">
                <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="section-ti-sec">
                No Courses Match Your Criteria
              </h3>
              <p className="section-mini-cap mt-1 mb-4 max-w-sm">
                Try adjusting your search terms, changing the department filter, or switching between Pull Ups and Lows.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilterCategory("all");
                  setSearchQuery("");
                  setSelectedDeptFilter("ALL");
                }}
                className="ui-btn-primary-sm"
              >
                <span>Reset All Filters</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {displayedCourses.map((c) => {
                const pct = c.attainment_pct;
                const isAbove = c.isAbove;
                const diff = c.diffFromTarget;

                return (
                  <div
                    key={`${c.course_code}-${c.department_code || ""}`}
                    className={`flex flex-col justify-between rounded-2xl border bg-[#fafbff] p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md dark:bg-slate-900 ${isAbove
                      ? "border-emerald-200/80 hover:border-emerald-400 dark:border-emerald-800/60"
                      : "border-rose-200/80 hover:border-rose-400 dark:border-rose-800/60"
                      }`}
                  >
                    {/* Card Header: Badges & Status */}
                    <div>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        {/* Pull Up / Pull Down Status Pill */}
                        {isAbove ? (
                          <span className="ui-badge-success shrink-0 whitespace-nowrap !text-emerald-700 [&_span]:!text-emerald-700 dark:!text-emerald-300 dark:[&_span]:!text-emerald-300">
                            <svg className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                            </svg>
                            <span>Pull up</span>
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold !text-rose-600 [&_span]:!text-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:!text-rose-400 dark:[&_span]:!text-rose-400">
                            <svg className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                            </svg>
                            <span>Pull down</span>
                          </span>
                        )}

                        {/* Department & Semester Pills */}
                        <div className="flex shrink-0 items-center gap-1.5">
                          {c.department_code && (
                            <span className="ui-badge-code whitespace-nowrap !text-[10px]">
                              {c.department_code}
                            </span>
                          )}
                          {c.semester && (
                            <span className="ui-badge-info whitespace-nowrap !text-[10px]">
                              Sem {c.semester}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Course Code & Name */}
                      <h3 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                        {c.course_code}
                      </h3>
                      <p
                        className="mt-1 min-h-[34px] text-xs font-medium leading-relaxed text-slate-500 line-clamp-2 dark:text-slate-400"
                        title={c.course_name}
                      >
                        {c.course_name}
                      </p>
                    </div>

                    {/* Card Score & Progress Section */}
                    <div className="mt-3.5 space-y-2.5 border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {type === "cia" ? "Attainment" : "Score"}
                          </span>
                          <span
                            className={`text-2xl font-black tracking-tight tabular-nums ${isAbove ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                              }`}
                          >
                            {pct.toFixed(1)}%
                          </span>
                        </div>

                        {/* Difference vs Benchmark Pill */}
                        <div className="text-right">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-black tabular-nums ${isAbove
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                              }`}
                          >
                            {diff >= 0 ? `+${diff}%` : `${diff}%`}
                          </span>
                          <span className="mt-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            vs {targetBenchmark}% target
                          </span>
                        </div>
                      </div>

                      {/* Visual Progress Bar with Target Marker Line */}
                      <div className="relative py-0.5">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${isAbove
                              ? "bg-gradient-to-r from-emerald-400 to-emerald-500"
                              : "bg-gradient-to-r from-rose-400 to-rose-500"
                              }`}
                            style={{ width: `${Math.min(pct, 100)}%` }}
                          />
                        </div>
                        {/* Target benchmark reference line */}
                        <div
                          className="pointer-events-none absolute top-0 bottom-0 w-0.5 rounded-full bg-slate-700 dark:bg-slate-300"
                          style={{ left: `${targetBenchmark}%` }}
                          title={`Target Benchmark: ${targetBenchmark}%`}
                        />
                      </div>

                      {/* Optional K-Levels Uniform Grid */}
                      {c.k_levels && Object.keys(c.k_levels).length > 0 && (
                        <div className="grid grid-cols-3 gap-1.5 pt-1">
                          {Object.entries(c.k_levels).map(([k, score]) => (
                            <span
                              key={k}
                              className={`flex items-center justify-between rounded-md border px-2 py-1 text-[10px] font-bold tabular-nums ${Number(score) >= targetBenchmark
                                ? "border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                                : "border-rose-200/70 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
                                }`}
                            >
                              <span>{k}</span>
                              <span>{Number(score).toFixed(0)}%</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* ── Popup Footer ── */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50/70 px-6 py-3.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-400">
          <div>
            Showing <strong>{displayedCourses.length}</strong> of <strong>{allCourses.length}</strong> courses (
            <span className="font-bold text-emerald-600 dark:text-emerald-400">{pullUpsCount} Pull Ups</span>,{" "}
            <span className="font-bold text-rose-600 dark:text-rose-400">{lowsCount} Lows</span>) • Benchmark: {targetBenchmark}%
          </div>
          <div>
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary-sm"
            >
              <span>Close</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};

export default CoursePushPullFullscreenModal;

