import React from "react";
import {
  BookOpen,
  Sparkles,
  ArrowRight,
  Search,
  Layers,
  GraduationCap,
  Calendar,
  User,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { CourseItem } from "./types";

interface CourseSelectorViewProps {
  courses: CourseItem[];
  filteredCourses: CourseItem[];
  loading: boolean;
  search: string;
  onSearchChange: (search: string) => void;
  roleFilter: "all" | "coordinator" | "instructor";
  onRoleFilterChange: (role: "all" | "coordinator" | "instructor") => void;
  onManageQuestions: (course: CourseItem) => void;
}

export const CourseSelectorView: React.FC<CourseSelectorViewProps> = ({
  courses,
  filteredCourses,
  loading,
  search,
  onSearchChange,
  roleFilter,
  onRoleFilterChange,
  onManageQuestions,
}) => {
  const coordinatorCount = courses.filter((c) => c.role_type === "coordinator").length;
  const instructorCount = courses.filter((c) => c.role_type !== "coordinator").length;
  const totalQuestions = courses.reduce((acc, c) => acc + (c.questions_count || 0), 0);

  return (
    <div className="space-y-4">
      {/* Header & Page Title */}
      <div className="ui-hero-card-curve-bottom !mb-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="page-ti">MCQ Management</h1>
              <span className="ui-badge-code !rounded-full">
                {courses.length} Courses
              </span>
              <span className="hidden sm:inline-flex ui-badge-success !items-center !gap-1.5 !rounded-full">
                <Sparkles className="h-3 w-3" />
                {totalQuestions} Pool Questions
              </span>
            </div>
            <p className="ui-muted-text mt-1 !text-xs">
              Select a course to generate and review AI-aligned questions
            </p>
          </div>
        </div>
      </div>

      {/* Unified Compact Control Bar */}
      <div className="ui-card !p-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Left: Role Filter Tabs */}
        <div className="ui-tab-bar-in !p-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => onRoleFilterChange("all")}
            className={`ui-tab-pill flex items-center gap-1.5 ${
              roleFilter === "all" ? "ui-tab-pill-active" : "ui-tab-pill-inactive"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>All Courses</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                roleFilter === "all"
                  ? "bg-white/20 text-white"
                  : "bg-[#EEF2FF] text-[#2E24F6] dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {courses.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onRoleFilterChange("coordinator")}
            className={`ui-tab-pill flex items-center gap-1.5 ${
              roleFilter === "coordinator" ? "ui-tab-pill-active" : "ui-tab-pill-inactive"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Coordinated</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                roleFilter === "coordinator"
                  ? "bg-white/20 text-white"
                  : "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
              }`}
            >
              {coordinatorCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onRoleFilterChange("instructor")}
            className={`ui-tab-pill flex items-center gap-1.5 ${
              roleFilter === "instructor" ? "ui-tab-pill-active" : "ui-tab-pill-inactive"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Instructor</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                roleFilter === "instructor"
                  ? "bg-white/20 text-white"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              }`}
            >
              {instructorCount}
            </span>
          </button>
        </div>

        {/* Right: Search Input */}
        <div className="ui-search-wrap w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search code or title..."
            className="ui-search-input !h-9 !pl-9 !pr-8 !text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Course Cards Grid */}
      <div className="ui-card-bg">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 animate-pulse rounded-2xl border border-[#DDE3FA] bg-white/70 dark:border-slate-800 dark:bg-slate-800/40"
              />
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="ui-empty-state">
            <BookOpen className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">No assigned courses found.</p>
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                onRoleFilterChange("all");
              }}
              className="ui-btn-secondary-sm mt-3"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => {
              const code = course.code || course.course_code || "";
              const title = course.title || course.course_title || "";
              const isCoordinator = course.role_type === "coordinator";
              const totalQ = course.questions_count ?? 0;
              const approvedQ = course.approved_questions_count ?? 0;
              const pct = totalQ > 0 ? Math.round((approvedQ / totalQ) * 100) : 0;
              const studentCount =
                course.students_count ??
                course.student_count ??
                course.enrolled_students_count ??
                course.enrolled_count ??
                0;

              return (
                <div
                  key={course.id}
                  className="ui-card group flex flex-col justify-between !p-4 transition hover:border-[#8472FF]/60 hover:shadow-md"
                >
                  <div>
                    {/* Top badges */}
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="ui-table-code">
                          {code}
                        </span>
                        <span
                          className={
                            isCoordinator
                              ? "ui-badge-code !bg-purple-100 !text-purple-700 !border-purple-200"
                              : "ui-badge-success"
                          }
                        >
                          {isCoordinator ? "Coordinator" : "Instructor"}
                        </span>
                      </div>
                      <span className="ui-badge-neutral !inline-flex !items-center !gap-1 !rounded-full">
                        <Sparkles className="h-2.5 w-2.5 text-[#2E24F6]" />
                        <span>AI Ready</span>
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="mt-2.5 text-sm font-bold tracking-tight text-slate-900 line-clamp-1 dark:text-white" title={title}>
                      {title}
                    </h3>

                    {/* Info grid */}
                    <div className="ui-subcard mt-2.5 grid grid-cols-2 gap-1.5 !bg-[#f9faff] !p-2.5 text-[11px] text-slate-600 dark:!bg-slate-800/60 dark:text-slate-300">
                      <div className="flex items-center gap-1 truncate">
                        <GraduationCap className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">{course.programme || "UG"}</span>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <Calendar className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">Batch {course.batch || "2024"}</span>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <Layers className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">{course.semester || "Sem"}</span>
                      </div>
                      <div className="flex items-center gap-1 truncate">
                        <User className="h-3 w-3 shrink-0 text-slate-400" />
                        <span className="truncate">{studentCount} Students</span>
                      </div>
                    </div>

                    {/* Question Pool Progress */}
                    <div className="ui-subcard mt-2.5 !border-indigo-100 !bg-[#EEF2FF]/45 !p-2.5 dark:!border-slate-800 dark:!bg-indigo-950/20">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">MCQ Pool</span>
                        <span className="font-bold text-[#2E24F6] dark:text-indigo-400">{totalQ} Qs ({approvedQ} Approved)</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                        <div className="h-full rounded-full bg-[#1D0EFF] transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Manage Questions Button */}
                  <button
                    type="button"
                    onClick={() => onManageQuestions(course)}
                    className="ui-btn-primary mt-3.5 w-full"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{totalQ === 0 ? "Generate Questions with AI" : "Manage Questions"}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CourseSelectorView;
