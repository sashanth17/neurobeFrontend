import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import { setPageTitle } from "@/store/themeConfigSlice";
import PrivateRouter from "@/hook/privateRouter";
import IconSearch from "@/components/Icon/IconSearch";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import { BookOpen, RefreshCw, AlertCircle, HelpCircle, X } from "lucide-react";
import useCoordinatorCourses, { CoordinatorCourse } from "@/hook/useCoordinatorCourses";
import CoordinatorCourseCard from "@/components/question-bank/CoordinatorCourseCard";

const QuestionBankCoursesPage = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  const {
    courses,
    loading,
    search,
    setSearch,
    selectedSemester,
    setSelectedSemester,
    error,
    refresh,
  } = useCoordinatorCourses();

  useEffect(() => {
    dispatch(setPageTitle("Question Bank — Coordinator Courses"));
  }, [dispatch]);

  const handleSelectCourse = (course: CoordinatorCourse) => {
    const courseId = course.id;
    const courseCode = course.course_code || course.code || "";
    const courseTitle = course.course_title || course.title || "";
    router.push({
      pathname: `/neurobe/question-bank/${courseId}`,
      query: {
        code: courseCode,
        title: courseTitle,
      },
    });
  };

  const semesterOptions = [
    { label: "All Semesters", value: "all" },
    { label: "Semester 1", value: "1" },
    { label: "Semester 2", value: "2" },
    { label: "Semester 3", value: "3" },
    { label: "Semester 4", value: "4" },
    { label: "Semester 5", value: "5" },
    { label: "Semester 6", value: "6" },
    { label: "Semester 7", value: "7" },
    { label: "Semester 8", value: "8" },
  ];

  return (
    <div className="min-h-screen space-y-4 pb-10">
      {/* Top Hero Header (Matched to course-artifacts) */}
      <div className="ui-hero-card">
        <img
          src="/assets/images/neurobe/pageHeader/header-book.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-[57%] h-44 w-auto -translate-x-1/2 select-none object-contain opacity-90 dark:opacity-40 sm:h-52"
        />
        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="ui-icon-badge shrink-0 rounded-2xl bg-white/80 shadow-sm dark:bg-slate-800/80">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="page-ti">Question Bank &amp; Assessments</h1>
                <span className="ui-badge-code">{courses.length} Courses</span>
              </div>
              <p className="section-mini-cap mt-0.5 max-w-3xl">
                Course Coordinator Assessment Workspace — Select an assigned course to configure Question Banks, Blueprint Templates, and create Continuous Internal Assessment (CIA) tests distributed across multiple sections.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              title="Refresh courses"
              className="ui-btn-secondary"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-color2" : ""}`} />
              <span>{loading ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="ui-card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Search Box */}
        <div className="ui-search-wrap flex-1 sm:max-w-md">
          <IconSearch className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by course code, title, or programme..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ui-search-input"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Semester Selector */}
        <div className="flex items-center gap-2">
          <span className="ui-label shrink-0">Semester:</span>
          <StyledSelect
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value)}
            className="ui-select"
          >
            {semesterOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </StyledSelect>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="ui-card flex items-center gap-3 border-rose-200 bg-rose-50/70 text-xs text-rose-700 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="font-semibold">{error}</span>
        </div>
      )}

      {/* Content State: Loading, Empty, or Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="ui-card animate-pulse space-y-3">
              <div className="flex justify-between">
                <div className="h-5 w-20 rounded bg-slate-200 dark:bg-slate-700" />
                <div className="h-5 w-16 rounded bg-slate-200 dark:bg-slate-700" />
              </div>
              <div className="h-5 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-14 rounded-xl bg-white/80 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="ui-empty-state">
          <div className="ui-icon-badge mb-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50">
            <HelpCircle className="h-5 w-5" />
          </div>
          <h3 className="section-ti">No Assigned Courses Found</h3>
          <p className="section-mini-cap mt-1 max-w-md">
            {search
              ? `No courses match your search query "${search}". Try clearing your search or selecting a different semester.`
              : "You do not have any courses assigned under your Course Coordinator role for the selected filters."}
          </p>
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="ui-btn-primary mt-4"
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <CoordinatorCourseCard
              key={course.id}
              course={course}
              onSelect={handleSelectCourse}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default PrivateRouter(QuestionBankCoursesPage);
