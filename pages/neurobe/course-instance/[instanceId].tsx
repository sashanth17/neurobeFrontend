import { useEffect, useState, useCallback, useMemo } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import { setPageTitle } from "@/store/themeConfigSlice";
import PrivateRouter from "@/hook/privateRouter";
import {
  ArrowLeft,
  Loader2,
  BookOpen,
  CheckCircle2,
  Lock,
  GraduationCap,
  LayoutDashboard,
  Layers,
  ClipboardList,
  Upload,
  FileSpreadsheet,
  BarChart3,
  Target,
} from "lucide-react";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import ExtractionTab from "@/components/mark-extraction/ExtractionTab";
import ExtractedViewTab from "@/components/mark-extraction/ExtractedViewTab";
import ResultPageTab from "@/components/mark-extraction/ResultPageTab";
import AssignmentUploadTab from "@/components/mark-extraction/AssignmentUploadTab";
import { MarkExtractionService, CiaTestStatus } from "@/services/markExtraction.service";
import CourseAttainmentReport from "@/components/academic-setup/CourseAttainmentReport";
import InstanceMCQExecutionTab from "@/components/academic-setup/InstanceMCQExecutionTab";
import MCQTestExecution from "../ins-mcq-test-execution";
import ClassroomDashboard from "@/components/classroom-dashboard/ClassroomDashboard";
import UpdateSyllabusCompletionModal from "@/components/classroom-dashboard/UpdateSyllabusCompletionModal";
import { CourseQuestionBankTab } from "@/components/question-bank/CourseQuestionBankTab";
import Models from "@/imports/models.import";
import { getAuthUser } from "@/utils/function.utils";

// Tabs that do NOT need a CIA test selected to render
const CIA_INDEPENDENT_TABS = new Set([
  "dashboard",
  "question-sets",
  "mcq-test-execution",
  "assignment-upload",
  "co-po-attainment",
]);

const MAIN_SECTIONS = [
  { id: "dashboard" as const, label: "Dashboard", icon: LayoutDashboard },
  { id: "mcq" as const, label: "MCQ Section", icon: Layers },
  { id: "cia" as const, label: "CIA Section", icon: FileSpreadsheet },
];

const MCQ_SUB_TABS = [
  { id: "question-sets", label: "MCQ Question Sets", icon: Layers },
  { id: "mcq-test-execution", label: "MCQ Test Execution", icon: ClipboardList },
];

const CIA_SUB_TABS = [
  { id: "extraction", label: "Extraction", icon: Upload },
  { id: "extracted-view", label: "Extracted View", icon: FileSpreadsheet },
  { id: "result", label: "Result Page", icon: BarChart3 },
  { id: "assignment-upload", label: "Upload Assignment", icon: BookOpen },
  { id: "co-po-attainment", label: "CO/PO Attainment", icon: Target },
];

type MainSectionId = "dashboard" | "mcq" | "cia";

const getMainSectionForTab = (tabId: string): MainSectionId => {
  if (tabId === "question-sets" || tabId === "mcq-test-execution" || tabId === "mcq") {
    return "mcq";
  }
  if (
    tabId === "extraction" ||
    tabId === "extracted-view" ||
    tabId === "result" ||
    tabId === "assignment-upload" ||
    tabId === "co-po-attainment" ||
    tabId === "cia"
  ) {
    return "cia";
  }
  return "dashboard";
};

const EMPTY_METADATA: Record<string, any> = {};

function InstanceDashboardPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { courseId, instanceId, tab: queryTab } = router.query;

  const initialTab = (queryTab as string) || "dashboard";
  const [activeTab, setActiveTab] = useState(
    initialTab === "mcq" ? "question-sets" : initialTab === "cia" ? "extraction" : initialTab
  );
  const [lastMcqTab, setLastMcqTab] = useState<string>(
    initialTab === "mcq-test-execution" ? "mcq-test-execution" : "question-sets"
  );
  const [lastCiaTab, setLastCiaTab] = useState<string>(
    getMainSectionForTab(initialTab) === "cia" && initialTab !== "cia" ? initialTab : "extraction"
  );
  const mainSection = getMainSectionForTab(activeTab);
  const [instanceDetail, setInstanceDetail] = useState<any>(null);
  const [isSyllabusModalOpen, setIsSyllabusModalOpen] = useState(false);
  const currentUser = useMemo(() => getAuthUser(), []);

  useEffect(() => {
    if (!instanceId) return;
    Models.course_instance
      .detail(instanceId)
      .then((data: any) => setInstanceDetail(data))
      .catch((err: any) => console.error("Failed to fetch instance detail", err));
  }, [instanceId]);

  const isCreator = useMemo(() => {
    if (!currentUser || !instanceDetail) return false;
    const uid = currentUser.id || (currentUser as any)?.sub;
    return Boolean(
      uid &&
      instanceDetail.created_by_id &&
      String(uid) === String(instanceDetail.created_by_id)
    );
  }, [currentUser, instanceDetail]);

  useEffect(() => {
    if (queryTab && typeof queryTab === "string") {
      const resolved =
        queryTab === "mcq"
          ? lastMcqTab
          : queryTab === "cia"
            ? lastCiaTab
            : queryTab;
      setActiveTab(resolved);
      if (resolved === "question-sets" || resolved === "mcq-test-execution") {
        setLastMcqTab(resolved);
      } else if (getMainSectionForTab(resolved) === "cia") {
        setLastCiaTab(resolved);
      }
    }
  }, [queryTab]);

  const handleSelectMainSection = (sectionId: MainSectionId) => {
    if (sectionId === "dashboard") {
      setActiveTab("dashboard");
    } else if (sectionId === "mcq") {
      setActiveTab(lastMcqTab);
    } else {
      setActiveTab(lastCiaTab);
    }
  };

  const handleSelectSubTab = (tabId: string) => {
    setActiveTab(tabId);
    if (tabId === "question-sets" || tabId === "mcq-test-execution") {
      setLastMcqTab(tabId);
    } else if (getMainSectionForTab(tabId) === "cia") {
      setLastCiaTab(tabId);
    }
  };
  const [ciaTests, setCiaTests] = useState<CiaTestStatus[]>([]);
  const [selectedCiaTest, setSelectedCiaTest] = useState<CiaTestStatus | null>(null);
  const [loadingTests, setLoadingTests] = useState(true);

  useEffect(() => {
    dispatch(setPageTitle("Classroom Dashboard"));
  }, [dispatch]);

  const fetchCiaTests = useCallback(async (silent = false) => {
    if (!instanceId) return;
    if (!silent) setLoadingTests(true);
    try {
      const tests = await MarkExtractionService.getCiaTestsStatus(instanceId as string);
      setCiaTests(tests ?? []);
      if (tests && tests.length > 0) {
        setSelectedCiaTest((prev) => {
          if (!prev) return tests[0];
          const matched = tests.find((t) => t.cia_test_id === prev.cia_test_id);
          if (
            matched &&
            matched.cia_test_id === prev.cia_test_id &&
            matched.job_status === prev.job_status &&
            matched.latest_job_id === prev.latest_job_id
          ) {
            return prev;
          }
          return matched || tests[0];
        });
      } else {
        setSelectedCiaTest(null);
      }
    } catch (err) {
      console.error("Failed to fetch CIA tests", err);
      setCiaTests([]);
      setSelectedCiaTest(null);
    } finally {
      if (!silent) setLoadingTests(false);
    }
  }, [instanceId]);

  useEffect(() => {
    fetchCiaTests(false);
  }, [fetchCiaTests]);

  const handleCiaTestChange = (e: { target: { value: string } }) => {
    const found = ciaTests.find((t) => String(t.cia_test_id) === e.target.value);
    if (found) setSelectedCiaTest(found);
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "COMPLETED": return "ui-badge-success";
      case "PROCESSING": return "ui-badge-info";
      case "FAILED": return "inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300";
      default: return "ui-badge-code";
    }
  };

  // Whether the current tab needs a CIA test to be selected
  const isCiaIndependent = CIA_INDEPENDENT_TABS.has(activeTab);

  return (
    <div
      className={`flex flex-col space-y-2 ${activeTab === "co-po-attainment" || activeTab === "dashboard" || activeTab === "question-sets" || activeTab === "mcq-test-execution" || activeTab === "extracted-view"
          ? "min-h-full pb-6"
          : "h-[calc(100vh-80px)] overflow-hidden"
        }`}
    >
      {/* ── Compact Top Panel Across All Sections ── */}
      <div className="flex-shrink-0 space-y-1.5">
        <div className="ui-card !py-1.5 !px-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => router.push(`/neurobe/course-offering`)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <GraduationCap className="h-5 w-5 text-[#2E24F6] flex-shrink-0" />
            <div className="min-w-0 flex items-center gap-2">
              <h1 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
                {instanceDetail?.course_title || instanceDetail?.course_name || "Classroom Dashboard"}
              </h1>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                • {instanceDetail?.instance_name || `Classroom #${instanceId}`}
              </span>
              {instanceDetail?.course_code && (
                <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 hidden md:inline-flex">
                  {instanceDetail.course_code}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {MAIN_SECTIONS.map((sec) => {
              const SecIcon = sec.icon;
              const isActive = mainSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleSelectMainSection(sec.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                    isActive
                      ? "bg-[#2E24F6] text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <SecIcon className="h-3.5 w-3.5" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsSyllabusModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ml-1"
            >
              {isCreator ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>Syllabus</span>
            </button>
          </div>
        </div>

        {/* Sub-section bar for MCQ Section and CIA Section */}
        {mainSection !== "dashboard" && (
          <div className="ui-card !py-1.5 !px-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(mainSection === "mcq" ? MCQ_SUB_TABS : CIA_SUB_TABS).map((sub) => {
                const SubIcon = sub.icon;
                const isSubActive = activeTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSubTab(sub.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                      isSubActive
                        ? "bg-indigo-50 text-[#2E24F6] border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent"
                    }`}
                  >
                    <SubIcon className="h-3.5 w-3.5" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Assessment selector inline on CIA-dependent tabs to save vertical space */}
            {!isCiaIndependent && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="ui-label !mb-0 !text-[10px] inline-flex items-center uppercase leading-none whitespace-nowrap">
                  Assessment:
                </label>
                {loadingTests ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1D0EFF]" />
                ) : (
                  <StyledSelect
                    className="ui-select cursor-pointer !h-7 !py-0.5 !text-xs !pr-3 min-w-[200px] max-w-[320px]"
                    value={selectedCiaTest?.cia_test_id ?? ""}
                    onChange={handleCiaTestChange}
                  >
                    {ciaTests.map((t) => (
                      <option key={t.cia_test_id} value={t.cia_test_id}>
                        {t.test_name}
                        {!t.has_template ? " (No Template)" : ""}
                        {t.job_status
                          ? ` — ${t.job_status === "COMPLETED"
                            ? "✓ Extracted"
                            : t.job_status === "PROCESSING"
                              ? "⟳ Processing"
                              : "Pending"
                          }`
                          : ""}
                      </option>
                    ))}
                  </StyledSelect>
                )}
                {selectedCiaTest && !selectedCiaTest.has_template && (
                  <span className="ui-badge-warning !text-[10px] !py-0.5">
                    No Template Assigned
                  </span>
                )}
                {selectedCiaTest?.job_status && (
                  <span className={`${getStatusBadgeClass(selectedCiaTest.job_status)} !text-[10px] !py-0.5`}>
                    {selectedCiaTest.job_status}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Tab Content ──────────────────────────────────────────────────────── */}
      <div
        className={
          activeTab === "co-po-attainment" || activeTab === "dashboard" || activeTab === "question-sets" || activeTab === "mcq-test-execution" || activeTab === "extracted-view"
            ? "flex-1 min-h-0"
            : "flex-1 min-h-0 overflow-hidden"
        }
      >
        {/* Classroom Dashboard — primary intelligence view */}
        {activeTab === "dashboard" && (
          <div className="w-full">
            <ClassroomDashboard
              instanceId={instanceId as string}
              courseId={courseId as string}
              currentUser={currentUser}
              onOpenSyllabusModal={() => setIsSyllabusModalOpen(true)}
              isCreator={isCreator}
              creatorName={instanceDetail?.created_by_name}
            />
          </div>
        )}

        {/* MCQ Question Sets — instructor-authored/assembled sets scoped to this course & classroom */}
        {activeTab === "question-sets" && (
          <div className="w-full pb-16">
            <CourseQuestionBankTab
              courseKey={courseId ? String(courseId) : "1"}
              courseCode={instanceDetail?.course_code || undefined}
              courseTitle={instanceDetail?.course_title || instanceDetail?.course_name || "Course"}
            />
          </div>
        )}

        {/* MCQ Test Execution — renders independently for this course instance */}
        {activeTab === "mcq-test-execution" && (
          <div className="w-full pb-16">
            <MCQTestExecution courseId={courseId as string} instanceId={instanceId as string} />
          </div>
        )}

        {/* CO/PO Attainment — renders independently, single unified scroll */}
        {activeTab === "co-po-attainment" && (
          <div className="w-full">
            <CourseAttainmentReport
              courseId={courseId as string}
              offeringId={instanceId as string}
              courseMetadata={instanceDetail || EMPTY_METADATA}
            />
          </div>
        )}

        {/* Assignment Upload — renders independently, no CIA test needed */}
        {activeTab === "assignment-upload" && (
          <div className="ui-card h-full !p-0 overflow-hidden flex flex-col">
            <AssignmentUploadTab
              instanceId={instanceId as string}
              courseId={courseId as string}
            />
          </div>
        )}

        {/* CIA-dependent tabs */}
        {!isCiaIndependent && (
          loadingTests ? (
            <div className="ui-empty-state h-full">
              <Loader2 className="h-8 w-8 animate-spin mb-3 text-[#1D0EFF]" />
              <p className="text-sm font-medium text-slate-600">Loading CIA tests...</p>
            </div>
          ) : !selectedCiaTest ? (
            <div className="ui-empty-state h-full">
              <BookOpen className="h-12 w-12 mb-4 text-slate-300 dark:text-slate-600" />
              <p className="section-ti">No CIA Tests found</p>
              <p className="section-mini-cap mt-1">This Classroom has no configured CIA tests yet</p>
            </div>
          ) : (
            <div className="ui-card h-full !p-0 overflow-hidden flex flex-col">
              {activeTab === "extraction" && (
                <ExtractionTab
                  key={`extraction-${selectedCiaTest.cia_test_id}`}
                  ciaTestId={selectedCiaTest.cia_test_id}
                  initialStatus={selectedCiaTest.job_status}
                  initialJobId={selectedCiaTest.latest_job_id}
                  hasTemplate={Boolean(selectedCiaTest.has_template)}
                  questionPaperTemplateId={selectedCiaTest.question_paper_template_id}
                  testName={selectedCiaTest.test_name}
                  courseId={courseId as string}
                  loadingTests={loadingTests}
                  onGoToExtractedView={() => setActiveTab("extracted-view")}
                  onRefreshCiaTests={fetchCiaTests}
                />
              )}
              {activeTab === "extracted-view" && (
                <ExtractedViewTab
                  key={`extracted-view-${selectedCiaTest.cia_test_id}`}
                  ciaTestId={selectedCiaTest.cia_test_id}
                  instanceId={instanceId as string}
                  onGoToExtraction={() => setActiveTab("extraction")}
                  onRefreshCiaTests={fetchCiaTests}
                />
              )}
              {activeTab === "result" && (
                <ResultPageTab
                  key={`result-${selectedCiaTest.cia_test_id}`}
                  ciaTestId={selectedCiaTest.cia_test_id}
                  instanceId={instanceId as string}
                  onGoToExtractedView={() => setActiveTab("extracted-view")}
                  onRefreshCiaTests={fetchCiaTests}
                />
              )}
            </div>
          )
        )}
      </div>

      {/* Syllabus Completion Modal */}
      <UpdateSyllabusCompletionModal
        isOpen={isSyllabusModalOpen}
        onClose={() => setIsSyllabusModalOpen(false)}
        instanceId={instanceId as string}
        creatorId={instanceDetail?.created_by_id}
        creatorName={instanceDetail?.created_by_name}
        currentUser={currentUser}
        isCreator={isCreator}
        onCompletionUpdated={() => {
          // If in dashboard tab, this will naturally reflect on next fetch
        }}
      />
    </div>
  );
}

export default PrivateRouter(InstanceDashboardPage);
