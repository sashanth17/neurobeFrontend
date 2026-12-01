import React, { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import Head from "next/head";
import { setPageTitle } from "@/store/themeConfigSlice";
import TeachingLearningEffectivenessView from "@/components/academic-admin/TeachingLearningEffectivenessView";
import AcademicAdminAttainmentView from "@/components/academic-admin/AcademicAdminAttainmentView";
import PrincipalPerformanceView from "@/components/academic-admin/PrincipalPerformanceView";
import AcademicAiSuggestionsChat from "@/components/academic-admin/AcademicAiSuggestionsChat";

type AcademicTab = "mcq" | "cia" | "attainment" | "performance" | "suggestions";

const AcademicAdminPage = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  // Active tab state: "mcq" | "cia" | "attainment"
  const [activeTab, setActiveTab] = useState<AcademicTab>("cia");

  // Cross-tab drilldown hints
  const [attainmentDept, setAttainmentDept] = useState<string>("CSE");
  const [attainmentCourse, setAttainmentCourse] = useState<string | undefined>(undefined);

  // Set page title
  useEffect(() => {
    dispatch(setPageTitle("Academic Administrator Dashboard | Neurobe"));
  }, [dispatch]);

  // Synchronize active tab from URL query
  useEffect(() => {
    if (!router.isReady) return;
    const tabParam = router.query.tab as string;
    if (tabParam === "mcq" || tabParam === "cia" || tabParam === "attainment" || tabParam === "performance" || tabParam === "suggestions") {
      setActiveTab(tabParam);
    }
  }, [router.isReady, router.query.tab]);

  // Ensure window stays locked at top on suggestions tab so navigation is never scrolled off
  useEffect(() => {
    if (activeTab === "suggestions") {
      window.scrollTo(0, 0);
    }
  }, [activeTab]);

  // Handle Tab Switch
  const handleTabChange = (newTab: AcademicTab) => {
    setActiveTab(newTab);
    router.push(
      {
        pathname: router.pathname,
        query: { ...router.query, tab: newTab },
      },
      undefined,
      { shallow: true }
    );
  };

  // Callback from Teaching-Learning to jump to Attainment for a specific department/course
  const handleDrilldownToAttainment = (deptCode: string, courseCode?: string) => {
    setAttainmentDept(deptCode);
    setAttainmentCourse(courseCode);
    handleTabChange("attainment");
  };

  return (
    <>
      <Head>
        <title>Academic Administrator Dashboard | Neurobe</title>
      </Head>

      {activeTab === "suggestions" && (
        <style jsx global>{`
          html, body {
            overflow: hidden !important;
          }
        `}</style>
      )}

      <div className={`w-full ${activeTab === "suggestions" ? "h-[calc(100vh-148px)] flex flex-col overflow-hidden space-y-1.5" : "space-y-4 pb-10"}`}>
        {/* ── Top Navigation Shell: Replicates course-artifacts?tab=cia Hero + ui-tab-bar ── */}
        {activeTab === "suggestions" ? (
          <div className="ui-card-compact flex flex-wrap items-center justify-between gap-2 !py-2 shrink-0">
            <div className="flex items-center gap-2 shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#1D0EFF] animate-pulse" />
              <span className="section-ti text-xs uppercase tracking-wider">
                AI Academic Suggestions & Advisor
              </span>
            </div>

            <nav className="ui-tab-bar !mt-0 !py-1.5 !px-1.5">
              <button
                type="button"
                onClick={() => handleTabChange("mcq")}
                className="ui-tab-pill ui-tab-pill-idle !py-1.5 !px-3"
              >
                <svg className="h-4 w-4 text-tabicon shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 15l2 2 4-4" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 2v4M21 4h-4" />
                </svg>
                <span>MCQ</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("cia")}
                className="ui-tab-pill ui-tab-pill-idle !py-1.5 !px-3"
              >
                <svg className="h-4 w-4 text-tabicon shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 20V10M12 20V4M6 20v-6" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 20h18" />
                </svg>
                <span>CIA</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("attainment")}
                className="ui-tab-pill ui-tab-pill-idle !py-1.5 !px-3"
              >
                <svg className="h-4 w-4 text-tabicon shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15l-2 5l9-11h-7l2-5l-9 11h7z" />
                </svg>
                <span>Attainment</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("performance")}
                className="ui-tab-pill ui-tab-pill-idle !py-1.5 !px-3"
              >
                <svg className="h-4 w-4 text-tabicon shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <span>Performance</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("suggestions")}
                className="ui-tab-pill ui-tab-pill-active !py-1.5 !px-3.5"
                style={{ background: "linear-gradient(135deg, #1D0EFF 0%, #6E33F9 100%)" }}
              >
                <svg className="h-4 w-4 text-white shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>Ask for Suggestions</span>
              </button>
            </nav>
          </div>
        ) : (
          <div className="ui-hero-card">
            <img
              src="/assets/images/neurobe/pageHeader/header-book.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 left-[57%] h-44 w-auto -translate-x-1/2 select-none object-contain opacity-90 dark:opacity-40 sm:h-52"
            />
            <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              {/* Left: Thumbnail + Page Heading + Workspace Badge */}
              <div className="flex min-w-0 items-center gap-3.5">
                <img
                  src="/assets/images/neurobe-new/header/academic-admin-head.webp"
                  alt="Academic Administrator Workspace"
                  className="h-14 w-24 shrink-0 rounded-xl object-cover shadow-sm sm:h-24 sm:w-32"
                />

                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                  <h1 className="page-ti">
                    {activeTab === "mcq" && "MCQ Teaching Learning Effectiveness"}
                    {activeTab === "cia" && "CIA Teaching Learning Effectiveness"}
                    {activeTab === "attainment" && "CO-PO Attainment Analysis"}
                    {activeTab === "performance" && "Faculty & Classroom Performance & Abnormality Analytics"}
                  </h1>
                  <span className="ui-badge-code">
                    Academic Administrator Workspace
                  </span>
                </div>
              </div>

              {/* Right: Action Button */}
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTabChange("suggestions")}
                  className="ui-btn-primary"
                >
                  <svg className="h-4 w-4 text-white shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <span>Ask for Suggestions</span>
                </button>
              </div>
            </div>

            {/* Pill Navigation Bar */}
            <nav className="ui-tab-bar relative z-10 !py-1.5">
              <button
                type="button"
                onClick={() => handleTabChange("mcq")}
                className={`ui-tab-pill !py-1.5 ${activeTab === "mcq" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
              >
                <svg className={`${activeTab === "mcq" ? "text-white" : "text-tabicon"} h-4 w-4 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 15l2 2 4-4" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 2v4M21 4h-4" />
                </svg>
                <span>MCQ</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("cia")}
                className={`ui-tab-pill !py-1.5 ${activeTab === "cia" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
              >
                <svg className={`${activeTab === "cia" ? "text-white" : "text-tabicon"} h-4 w-4 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 20V10M12 20V4M6 20v-6" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 20h18" />
                </svg>
                <span>CIA</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("attainment")}
                className={`ui-tab-pill !py-1.5 ${activeTab === "attainment" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
              >
                <svg className={`${activeTab === "attainment" ? "text-white" : "text-tabicon"} h-4 w-4 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15l-2 5l9-11h-7l2-5l-9 11h7z" />
                </svg>
                <span>Attainment</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("performance")}
                className={`ui-tab-pill !py-1.5 ${activeTab === "performance" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                  }`}
              >
                <svg className={`${activeTab === "performance" ? "text-white" : "text-tabicon"} h-4 w-4 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <span>Performance</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("suggestions")}
                className="ui-tab-pill ui-tab-pill-idle !py-1.5"
              >
                <svg className="h-4 w-4 text-tabicon shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span>Ask for Suggestions</span>
              </button>
            </nav>
          </div>
        )}

        {/* ── Dynamic Tab Content View Container ── */}
        <div className={activeTab === "suggestions" ? "flex-1 min-h-0 h-full overflow-hidden flex flex-col" : "transition-opacity duration-300"}>
          {activeTab === "mcq" && (
            <TeachingLearningEffectivenessView
              key="mcq-view"
              type="mcq"
            />
          )}

          {activeTab === "cia" && (
            <TeachingLearningEffectivenessView
              key="cia-view"
              type="cia"
              onDrilldownToAttainment={handleDrilldownToAttainment}
            />
          )}

          {activeTab === "attainment" && (
            <AcademicAdminAttainmentView
              key={`attainment-${attainmentDept}-${attainmentCourse || "all"}`}
              initialDepartmentCode={attainmentDept}
              initialCourseCode={attainmentCourse}
            />
          )}

          {activeTab === "performance" && (
            <PrincipalPerformanceView
              key="principal-performance-view"
              onNavigateToSuggestions={() => handleTabChange("suggestions")}
            />
          )}

          {activeTab === "suggestions" && (
            <AcademicAiSuggestionsChat
              key="ai-suggestions-chat-view"
              initialDepartment={attainmentDept}
            />
          )}
        </div>
      </div>
    </>
  );
};

export default AcademicAdminPage;
