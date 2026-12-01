import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import { useDispatch } from "react-redux";
import { setPageTitle } from "@/store/themeConfigSlice";
import PrivateRouter from "@/hook/privateRouter";
import {
  ArrowLeft,
  BookOpen,
  FileCode,
  Layers,
  Sparkles,
  HelpCircle,
  FileCheck,
} from "lucide-react";
import Models from "@/imports/models.import";
import useCiaTests from "@/hook/useCiaTests";
import useCiaTemplates from "@/hook/useCiaTemplates";
import CiaTestsHeader from "@/components/cia-tests/CiaTestsHeader";
import CiaTestsTabs from "@/components/cia-tests/CiaTestsTabs";
import CiaTestList from "@/components/cia-tests/CiaTestList";
import CreateCiaTestModal from "@/components/cia-tests/modal/CreateCiaTestModal";
import { CourseQuestionBankTab } from "@/components/question-bank/CourseQuestionBankTab";
import TemplateList from "@/components/cia-tests/templates/TemplateList";

const CourseQuestionBankPage = () => {
  const router = useRouter();
  const dispatch = useDispatch();
  const { courseId, code, title } = router.query;

  const validCourseId = Array.isArray(courseId) ? courseId[0] : courseId || "";
  const [courseInfo, setCourseInfo] = useState<{
    code: string;
    title: string;
    department?: string;
    programme?: string;
    semester?: string | number;
  }>({
    code: (Array.isArray(code) ? code[0] : code) || "CS301",
    title: (Array.isArray(title) ? title[0] : title) || "Course Assessments & Question Bank",
  });

  const [activeMainTab, setActiveMainTab] = useState<"blueprints" | "cia-tests">("cia-tests");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editCiaTestId, setEditCiaTestId] = useState<number | null>(null);

  useEffect(() => {
    const tabParam = router.query.tab;
    if (tabParam === "templates" || tabParam === "blueprints") {
      setActiveMainTab("blueprints");
    } else if (tabParam === "cia-tests" || tabParam === "cia") {
      setActiveMainTab("cia-tests");
    }
  }, [router.query.tab]);

  // Hook for CIA Tests data & actions
  const {
    activeTab,
    setActiveTab,
    activeTests,
    archivedTests,
    filteredTests,
    loading: ciaLoading,
    actionLoadingId,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    refresh: refreshCiaTests,
    handleArchive,
    handleUnarchive,
    handleDelete,
  } = useCiaTests(validCourseId);

  const handleEdit = (id: number) => {
    setEditCiaTestId(id);
    setIsCreateModalOpen(true);
  };

  // Hook for Question Paper Templates
  const {
    templates,
    loading: templatesLoading,
    actionLoadingId: templateActionLoadingId,
    statusFilter: templateStatusFilter,
    setStatusFilter: setTemplateStatusFilter,
    handleDeleteTemplate,
    handleCreateTemplate,
    handleUpdateTemplate,
  } = useCiaTemplates(validCourseId);

  // Load course details if query params weren't complete
  useEffect(() => {
    if (!validCourseId) return;
    const fetchCourseDetails = async () => {
      try {
        const fetchFn = Models.course?.detail || Models.course?.details;
        const res: any = fetchFn ? await fetchFn(validCourseId).catch(() => null) : null;
        if (res) {
          setCourseInfo((prev) => ({
            ...prev,
            code: res.course_code || res.code || prev.code,
            title: res.course_title || res.title || res.name || prev.title,
            department: res.department?.name || res.department_name,
            programme: res.programme?.name || res.programme,
            semester: res.semester,
          }));
        }
      } catch (e) {
        console.error("Failed to load course details:", e);
      }
    };

    fetchCourseDetails();
  }, [validCourseId]);

  useEffect(() => {
    dispatch(setPageTitle(`${courseInfo.code} — Question Bank & Assessments`));
  }, [dispatch, courseInfo.code]);

  return (
    <div className="min-h-screen space-y-4 pb-10">
      {/* Course Hero Header & Pill Tabs (Matched to course-artifacts) */}
      <div className="ui-hero-card">
        <img
          src="/assets/images/neurobe/pageHeader/header-book.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-[57%] h-44 w-auto -translate-x-1/2 select-none object-contain opacity-90 dark:opacity-40 sm:h-52"
        />
        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 items-center gap-3.5">
            <img
              src="/assets/images/neurobe/pageHeader/course-img.png"
              alt={courseInfo.title || "Course"}
              className="h-14 w-24 shrink-0 rounded-xl object-cover shadow-sm sm:h-20 sm:w-28"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="page-ti">{courseInfo.title}</h1>
                <span className="ui-badge-code">{courseInfo.code}</span>
                {courseInfo.department && (
                  <span className="ui-badge-purple">{courseInfo.department}</span>
                )}
              </div>
              <p className="section-mini-cap mt-0.5">
                Question Bank &amp; Assessment Studio — Configure question paper blueprints and manage CIA tests.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/neurobe/question-bank")}
              className="ui-btn-icon shrink-0 !py-1 !px-4 flex gap-2"
              title="Back to Question Bank Courses"
            >
              <ArrowLeft className="h-3 w-3" /> Back
            </button>
          </div>
        </div>

        {/* Pill Navigation Bar */}
        <nav className="ui-tab-bar relative z-10">
          <button
            type="button"
            onClick={() => setActiveMainTab("blueprints")}
            className={`ui-tab-pill ${
              activeMainTab === "blueprints" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <FileCheck
              className={`${activeMainTab === "blueprints" ? "text-white" : "text-tabicon"} h-4 w-4`}
            />
            <span>Blueprints &amp; Templates</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                activeMainTab === "blueprints"
                  ? "bg-white/20 !text-white"
                  : "bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {templates.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMainTab("cia-tests")}
            className={`ui-tab-pill ${
              activeMainTab === "cia-tests" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <FileCode
              className={`${activeMainTab === "cia-tests" ? "text-white" : "text-tabicon"} h-4 w-4`}
            />
            <span>CIA Assessments</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                activeMainTab === "cia-tests"
                  ? "bg-white/20 !text-white"
                  : "bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {activeTests.length}
            </span>
          </button>
        </nav>
      </div>

      {/* TAB CONTENT 1: CIA Assessments */}
      {activeMainTab === "cia-tests" && (
        <div className="space-y-4">
          {/* Header with quick stats & Create CTA */}
          <CiaTestsHeader
            courseCode={courseInfo.code}
            courseTitle={courseInfo.title}
            activeCount={activeTests.length}
            archivedCount={archivedTests.length}
            onCreateClick={() => {
              setEditCiaTestId(null);
              setIsCreateModalOpen(true);
            }}
          />

          {/* Active vs Archived Subtabs and search */}
          <CiaTestsTabs
            activeTab={activeTab}
            onTabChange={setActiveTab}
            activeCount={activeTests.length}
            archivedCount={archivedTests.length}
            search={search}
            onSearchChange={setSearch}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
          />

          {/* List of CIA Tests */}
          <CiaTestList
            tests={filteredTests}
            loading={ciaLoading}
            isArchivedView={activeTab === "archived"}
            actionLoadingId={actionLoadingId}
            onArchive={handleArchive}
            onUnarchive={handleUnarchive}
            onDelete={handleDelete}
            onEdit={handleEdit}
            onCreateClick={() => {
              setEditCiaTestId(null);
              setIsCreateModalOpen(true);
            }}
          />
        </div>
      )}

      {/* TAB CONTENT 3: Blueprints & Templates */}
      {activeMainTab === "blueprints" && (
        <TemplateList
          courseCode={courseInfo.code}
          courseId={validCourseId}
          templates={templates}
          loading={templatesLoading}
          actionLoadingId={templateActionLoadingId}
          statusFilter={templateStatusFilter}
          onStatusFilterChange={setTemplateStatusFilter}
          onDeleteTemplate={handleDeleteTemplate}
          onCreateTemplate={handleCreateTemplate}
          onUpdateTemplate={handleUpdateTemplate}
        />
      )}

      {/* Creation Modal */}
      <CreateCiaTestModal
        isOpen={isCreateModalOpen}
        courseId={validCourseId}
        courseCode={courseInfo.code}
        courseTitle={courseInfo.title}
        editTestId={editCiaTestId}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditCiaTestId(null);
        }}
        onSuccess={() => {
          refreshCiaTests();
        }}
      />
    </div>
  );
};

export default PrivateRouter(CourseQuestionBankPage);
