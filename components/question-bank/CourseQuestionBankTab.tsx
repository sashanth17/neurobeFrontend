import React, { useState, useEffect, useMemo } from "react";
import {
  Layers,
  Plus,
  BookOpen,
  Sparkles,
} from "lucide-react";
import Models from "@/imports/models.import";
import { Success, Failure, getAuthUser } from "@/utils/function.utils";
import { useRouter } from "next/router";
import QuestionSetsList, { QuestionSetItem } from "./QuestionSetsList";
import QuestionSetDetailView from "./QuestionSetDetailView";
import CreateQuestionSetModal from "./CreateQuestionSetModal";
import EditQuestionSetModal from "./EditQuestionSetModal";
import AddQuestionsToSetModal from "./AddQuestionsToSetModal";
import { EditQuestionModal } from "./EditQuestionModal";
import ViewQuestionModal from "./ViewQuestionModal";
import {
  MCQQuestion,
  normalizeMCQ,
  MCQStatsBanner,
  QuestionReviewPool,
  AuthorManualQuestionModal,
} from "@/components/mcq-generation";

interface CourseQuestionBankTabProps {
  courseKey: string;
  courseCode?: string;
  courseTitle: string;
  courseQuestions?: any[];
  courseUnits?: any[];
  onRefreshQuestions?: () => void;
  controlledSubView?: "sets" | "all-questions";
  hideViewSwitcher?: boolean;
  onGenerateClick?: () => void;
}

const DEFAULT_EMPTY_QUESTIONS: any[] = [];
const DEFAULT_EMPTY_UNITS: any[] = [];

export const CourseQuestionBankTab: React.FC<CourseQuestionBankTabProps> = ({
  courseKey,
  courseCode,
  courseTitle = "Course",
  courseQuestions = DEFAULT_EMPTY_QUESTIONS,
  courseUnits = DEFAULT_EMPTY_UNITS,
  onRefreshQuestions,
  controlledSubView,
  hideViewSwitcher = false,
  onGenerateClick,
}) => {
  const router = useRouter();
  const [activeSubView, setActiveSubView] = useState<"sets" | "detail" | "all-questions">(
    controlledSubView || "sets"
  );

  useEffect(() => {
    if (controlledSubView) {
      setActiveSubView(controlledSubView);
      if (controlledSubView !== "sets") {
        setSelectedSet(null);
      }
    }
  }, [controlledSubView]);
  const [questionSets, setQuestionSets] = useState<QuestionSetItem[]>([]);
  const [loadingSets, setLoadingSets] = useState(false);
  const [selectedSet, setSelectedSet] = useState<QuestionSetItem | null>(null);
  const [isCreateSetModalOpen, setIsCreateSetModalOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<QuestionSetItem | null>(null);
  const [isEditSetModalOpen, setIsEditSetModalOpen] = useState(false);
  const [isAddQuestionsModalOpen, setIsAddQuestionsModalOpen] = useState(false);

  // Questions state & Review Pool props
  const [questions, setQuestions] = useState<MCQQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [selectedBannerFilter, setSelectedBannerFilter] = useState<
    "recent" | "all" | "approved" | "archived" | "review" | "drafted"
  >("all");
  const [recentQuestionIds, setRecentQuestionIds] = useState<string[]>([]);
  const [expandedQuestionIds, setExpandedQuestionIds] = useState<string[]>([]);

  // Modals state
  const [editingQuestion, setEditingQuestion] = useState<any | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [viewQuestion, setViewQuestion] = useState<any | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isAuthorModalOpen, setIsAuthorModalOpen] = useState(false);

  // Coordinator toggle state: "Created by me" (default) vs "Others"
  const [ownershipFilter, setOwnershipFilter] = useState<"me" | "others">("me");
  const authUser = getAuthUser();
  const isCoordOrAdmin = Boolean(
    authUser?.is_admin ||
    (authUser as any)?.role_name === "Course Coordinator" ||
    (authUser as any)?.role === "Course Coordinator" ||
    (authUser as any)?.role_name === "Admin" ||
    (authUser as any)?.role_name === "Super Admin"
  );

  const displayedSets = useMemo(() => {
    if (!authUser?.id) return questionSets;
    if (isCoordOrAdmin) {
      if (ownershipFilter === "me") {
        return questionSets.filter(
          (s: any) => String(s.user_id) === String(authUser.id) || !s.user_id
        );
      } else {
        return questionSets.filter(
          (s: any) => String(s.user_id) !== String(authUser.id) && Boolean(s.user_id)
        );
      }
    }
    return questionSets.filter(
      (s: any) => String(s.user_id) === String(authUser.id) || !s.user_id
    );
  }, [questionSets, ownershipFilter, authUser, isCoordOrAdmin]);

  const fetchSets = async () => {
    if (!courseKey) return;
    setLoadingSets(true);
    try {
      const res: any = await Models.mcq.list_sets({ course_id: courseKey }).catch(() => null);
      let list: any[] = [];
      if (res) {
        if (Array.isArray(res)) list = res;
        else if (res.items && Array.isArray(res.items)) list = res.items;
        else if (res.sets && Array.isArray(res.sets)) list = res.sets;
        else if (res.data && Array.isArray(res.data)) list = res.data;
      }
      setQuestionSets(list);
    } catch (err) {
      console.error("Failed to fetch question sets:", err);
    } finally {
      setLoadingSets(false);
    }
  };

  const fetchRecentQuestions = async () => {
    if (!courseKey) return;
    try {
      const res: any = await Models.mcq.get_recent_questions(courseKey).catch(() => null);
      const qList = Array.isArray(res?.questions) ? res.questions : [];
      const ids = qList.map((q: any) => String(q.id)).filter(Boolean);
      setRecentQuestionIds(ids);
    } catch (err) {
      console.error("Failed to fetch recent questions:", err);
      setRecentQuestionIds([]);
    }
  };

  const fetchQuestions = async () => {
    if (!courseKey) return;
    setLoadingQuestions(true);
    try {
      const res: any = await Models.mcq.get_questions_by_course(courseKey).catch(() => null);
      let rawList: any[] = [];
      if (res) {
        if (Array.isArray(res)) rawList = res;
        else if (res.items && Array.isArray(res.items)) rawList = res.items;
        else if (res.questions && Array.isArray(res.questions)) rawList = res.questions;
        else if (res.data && Array.isArray(res.data)) rawList = res.data;
      }
      const normalized = rawList.map((item, idx) => normalizeMCQ(item, idx));
      setQuestions(normalized);
    } catch (err) {
      console.error("Failed to fetch questions in CourseQuestionBankTab:", err);
    } finally {
      setLoadingQuestions(false);
    }
  };

  useEffect(() => {
    fetchSets();
    fetchRecentQuestions();
  }, [courseKey]);

  useEffect(() => {
    if (courseQuestions && courseQuestions.length > 0) {
      setQuestions(courseQuestions.map((q, idx) => normalizeMCQ(q, idx)));
    } else {
      fetchQuestions();
    }
  }, [courseKey, courseQuestions?.length]);

  // Filter questions for QuestionReviewPool
  const displayedQuestions = useMemo(() => {
    return questions.filter((q) => {
      const st = (q.status || "").toLowerCase();
      if (selectedBannerFilter === "approved" && st !== "approved") return false;
      if (selectedBannerFilter === "archived" && st !== "archived") return false;
      if (selectedBannerFilter === "review" && st !== "need review" && st !== "review") return false;
      if (selectedBannerFilter === "drafted" && st !== "drafted" && st !== "draft") return false;
      if (selectedBannerFilter === "recent") {
        return recentQuestionIds.includes(q.id);
      }
      return true;
    });
  }, [questions, selectedBannerFilter, recentQuestionIds]);

  // Review Pool Handlers
  const handleToggleExpandOne = (id: string) => {
    setExpandedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleExpandAll = () => {
    if (expandedQuestionIds.length === displayedQuestions.length && displayedQuestions.length > 0) {
      setExpandedQuestionIds([]);
    } else {
      setExpandedQuestionIds(displayedQuestions.map((q) => q.id));
    }
  };

  const handleToggleApprove = async (id: string) => {
    const target = questions.find((q) => q.id === id);
    if (!target) return;
    const isCurrentlyApproved = (target.status || "").toLowerCase() === "approved";
    const newStatus = isCurrentlyApproved ? "need review" : "approved";
    try {
      await Models.mcq.update_question(id, { status: newStatus });
      setQuestions((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status: newStatus as any } : q))
      );
      Success(`Question ${isCurrentlyApproved ? "moved to review" : "approved successfully"}.`);
      if (onRefreshQuestions) onRefreshQuestions();
    } catch (err: any) {
      Failure(err?.message || "Failed to update question status.");
    }
  };

  const handleToggleArchive = async (id: string) => {
    const target = questions.find((q) => q.id === id);
    if (!target) return;
    const isCurrentlyArchived = (target.status || "").toLowerCase() === "archived";
    const newStatus = isCurrentlyArchived ? "need review" : "archived";
    try {
      await Models.mcq.update_question(id, { status: newStatus });
      setQuestions((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status: newStatus as any } : q))
      );
      Success(`Question ${isCurrentlyArchived ? "restored from archive" : "archived successfully"}.`);
      if (onRefreshQuestions) onRefreshQuestions();
    } catch (err: any) {
      Failure(err?.message || "Failed to archive question.");
    }
  };

  const handleEditQuestion = (q: MCQQuestion) => {
    setEditingQuestion(q);
    setIsEditModalOpen(true);
  };

  const handleViewQuestion = (q: MCQQuestion) => {
    const optA = q.options?.find((o) => o.key === "A")?.text || q.options?.[0]?.text || "";
    const optB = q.options?.find((o) => o.key === "B")?.text || q.options?.[1]?.text || "";
    const optC = q.options?.find((o) => o.key === "C")?.text || q.options?.[2]?.text || "";
    const optD = q.options?.find((o) => o.key === "D")?.text || q.options?.[3]?.text || "";
    const correctOpt = q.options?.find((o) => o.isCorrect)?.key || "A";

    setViewQuestion({
      id: q.id,
      code: q.code || (q as any).question_code,
      status: q.status as any,
      unit: q.unit,
      topic: q.topic,
      subtopic: q.subtopic,
      co: q.co,
      level: q.level,
      marks: q.marks,
      difficulty: q.difficulty,
      question: q.question || q.text || "",
      optionA: optA,
      optionB: optB,
      optionC: optC,
      optionD: optD,
      correctAnswer: correctOpt,
      explanation: q.explanation,
    });
    setIsViewModalOpen(true);
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await Models.mcq.delete_question(id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      Success("Question deleted successfully.");
      if (onRefreshQuestions) onRefreshQuestions();
    } catch (err: any) {
      Failure(err?.message || "Failed to delete question.");
    }
  };

  const handleApproveAll = async () => {
    const toApprove = displayedQuestions.filter(
      (q) => (q.status || "").toLowerCase() !== "approved"
    );
    if (toApprove.length === 0) {
      Success("All displayed questions are already approved.");
      return;
    }
    try {
      await Promise.all(
        toApprove.map((q) => Models.mcq.update_question(q.id, { status: "approved" }))
      );
      setQuestions((prev) =>
        prev.map((q) => {
          const match = toApprove.find((item) => item.id === q.id);
          return match ? { ...q, status: "approved" as any } : q;
        })
      );
      Success(`Successfully approved ${toApprove.length} questions.`);
      if (onRefreshQuestions) onRefreshQuestions();
    } catch (err: any) {
      Failure(err?.message || "Failed to approve all questions.");
    }
  };

  const handleCreateQuestionSet = () => {
    setIsCreateSetModalOpen(true);
  };

  const handleOpenSet = (set: QuestionSetItem) => {
    setSelectedSet(set);
    setActiveSubView("detail");
  };

  const handleBackToSets = () => {
    setSelectedSet(null);
    setActiveSubView("sets");
  };

  const handleDeleteSet = async (setId: string) => {
    try {
      await Models.mcq.delete_set(setId);
      Success("Question Set deleted successfully.");
      setQuestionSets((prev) => prev.filter((s) => s.id !== setId));
      if (selectedSet?.id === setId) {
        handleBackToSets();
      }
    } catch {
      Failure("Failed to delete Question Set.");
    }
  };

  const handleSaveManualQuestion = async (newQuestionData: any) => {
    const authUser = getAuthUser();

    const options = (newQuestionData.options || []).map((o: any) => ({
      text: o.text || o.option || "",
      is_correct: Boolean(o.is_correct || o.isCorrect),
    }));

    const apiPayload = {
      course_id: String(courseKey),
      question_code: newQuestionData.question_code || newQuestionData.code,
      text: newQuestionData.question || newQuestionData.text,
      options: options,
      explanation: newQuestionData.explanation || undefined,
      knowledge_level: newQuestionData.knowledge_level || newQuestionData.level || "K2",
      difficulty: (newQuestionData.difficulty || "medium").toLowerCase(),
      unit_number: Number(newQuestionData.unit_number || 1),
      topic: newQuestionData.topic || undefined,
      subtopic: newQuestionData.subtopic || undefined,
      course_outcome: newQuestionData.course_outcome || newQuestionData.co || "CO1",
      marks: Number(newQuestionData.marks || 2),
      status: newQuestionData.status || "Approved",
      user_id: authUser?.id ? Number(authUser.id) : undefined,
    };

    try {
      // 1. Save directly to backend database
      await Models.mcq.create_manual_question(apiPayload);

      // 2. Clear any legacy localStorage entry
      try {
        if (typeof window !== "undefined") {
          localStorage.removeItem(`neurobe_manual_questions_${courseKey}`);
        }
      } catch {}

      // 3. Re-fetch from backend database
      await fetchQuestions();
      if (onRefreshQuestions) onRefreshQuestions();

      setSelectedBannerFilter("all");
      setIsAuthorModalOpen(false);
      Success("✓ Question authored manually and saved to database successfully!");
    } catch (err: any) {
      console.error("[handleSaveManualQuestion] API Error:", err);
      Failure(typeof err === "string" ? err : err?.message || "Failed to save question to server.");
      throw err;
    }
  };

  const handleEditSetName = async (setId: string, newName: string) => {
    try {
      await Models.mcq.update_set(setId, { name: newName });
      Success("Question Set name updated successfully.");
      setQuestionSets((prev) =>
        prev.map((s) => (s.id === setId ? { ...s, name: newName, title: newName } : s))
      );
      if (selectedSet?.id === setId) {
        setSelectedSet((prev) => (prev ? { ...prev, name: newName, title: newName } : null));
      }
    } catch (err: any) {
      Failure(err?.message || "Failed to update Question Set name.");
      throw err;
    }
  };

  const handleAddQuestionsToSet = async (setId: string, questionIds: string[]) => {
    try {
      await Models.mcq.add_questions_to_set(setId, questionIds);
      Success(`${questionIds.length} ${questionIds.length === 1 ? "question" : "questions"} added to set.`);
      const currentQIds = Array.isArray(selectedSet?.question_ids)
        ? selectedSet.question_ids
        : Array.isArray(selectedSet?.questions)
        ? selectedSet.questions.map((q: any) => q.id || q)
        : [];
      const updatedQIds = Array.from(new Set([...currentQIds, ...questionIds]));
      const updatedSet = selectedSet ? { ...selectedSet, question_ids: updatedQIds } : null;
      if (updatedSet) {
        setSelectedSet(updatedSet);
        setQuestionSets((prev) => prev.map((s) => (s.id === setId ? updatedSet : s)));
      }
      fetchSets();
    } catch (err: any) {
      Failure(err?.message || "Failed to add questions to set.");
      throw err;
    }
  };

  const handleRemoveQuestionFromSet = async (questionId: string) => {
    if (!selectedSet) return;
    try {
      await Models.mcq.remove_question_from_set(selectedSet.id, questionId);
      Success("Question removed from set.");
      const updatedQIds = (selectedSet.question_ids || []).filter((id) => id !== questionId);
      const updatedSet = { ...selectedSet, question_ids: updatedQIds };
      setSelectedSet(updatedSet);
      setQuestionSets((prev) => prev.map((s) => (s.id === selectedSet.id ? updatedSet : s)));
    } catch {
      Failure("Failed to remove question from set.");
    }
  };

  const handleSetCreated = async (newSet: any) => {
    await fetchSets();
    if (newSet && newSet.id) {
      setSelectedSet(newSet);
      setActiveSubView("detail");
    }
  };

  // Questions resolved for the currently selected set
  const selectedSetQuestions = useMemo(() => {
    if (!selectedSet) return [];
    const qIds = Array.isArray(selectedSet.question_ids)
      ? selectedSet.question_ids
      : Array.isArray(selectedSet.questions)
      ? selectedSet.questions.map((q: any) => q.id || q)
      : [];

    return questions.filter((q) => qIds.includes(q.id));
  }, [selectedSet, questions]);

  return (
    <div className="space-y-3">
      {/* Sub-navigation bar inside MCQ Question Sets tab (ui-card-compact) */}
      <div className="ui-card-compact !py-2.5 !px-3.5 flex flex-col gap-2">
        {/* Top Row: Heading + Action Buttons */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="ui-icon-badge !h-8 !w-8 rounded-lg bg-[#D9DDFF] text-[#2E24F6] shrink-0">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="section-ti !text-sm truncate">
                MCQ Question Sets &amp; Question Bank
              </h2>
              <p className="section-mini-cap !text-[11px] truncate">
                Manage curriculum MCQ question sets for quizzes, tests, and assessments.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Generate MCQs with AI */}
            <button
              type="button"
              onClick={() => {
                if (onGenerateClick) {
                  onGenerateClick();
                } else {
                  router.push(courseKey ? `/neurobe/mcq-generation?course_id=${courseKey}` : "/neurobe/mcq-generation");
                }
              }}
              className="ui-btn-secondary !h-8 !py-1 !px-3 !text-xs cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Generate MCQs</span>
            </button>

            {/* Author Manually Button */}
            <button
              type="button"
              onClick={() => setIsAuthorModalOpen(true)}
              className="ui-btn-secondary !h-8 !py-1 !px-3 !text-xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Author Manually</span>
            </button>

            {/* Primary Create Button */}
            <button
              type="button"
              onClick={() => setIsCreateSetModalOpen(true)}
              className="ui-btn-primary !h-8 !py-1 !px-3.5 !text-xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create MCQ Question Set</span>
            </button>
          </div>
        </div>

        {/* Bottom Row: View Switcher Tabs + Coordinator Ownership Filter */}
        {(!hideViewSwitcher || (isCoordOrAdmin && activeSubView === "sets")) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          {/* View Toggles (.ui-tab-bar-in + .ui-tab-pill) */}
          {!hideViewSwitcher ? (
          <div className="ui-tab-bar-in !flex-nowrap max-w-full overflow-x-auto scrollbar-thin">
            <button
              type="button"
              onClick={() => {
                setActiveSubView("sets");
                setSelectedSet(null);
              }}
              className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                activeSubView === "sets" || activeSubView === "detail"
                  ? "ui-tab-pill-active"
                  : "ui-tab-pill-idle"
              }`}
            >
              <Layers className={`h-3.5 w-3.5 ${activeSubView === "sets" || activeSubView === "detail" ? "text-white" : "text-tabicon"}`} />
              <span>MCQ Question Sets</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  activeSubView === "sets" || activeSubView === "detail"
                    ? "bg-white/20 !text-white"
                    : "bg-[#E8EBFE] !text-[#281EFC]"
                }`}
              >
                {displayedSets.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubView("all-questions")}
              className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                activeSubView === "all-questions"
                  ? "ui-tab-pill-active"
                  : "ui-tab-pill-idle"
              }`}
            >
              <BookOpen className={`h-3.5 w-3.5 ${activeSubView === "all-questions" ? "text-white" : "text-tabicon"}`} />
              <span>All Questions</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  activeSubView === "all-questions"
                    ? "bg-white/20 !text-white"
                    : "bg-[#E8EBFE] !text-[#281EFC]"
                }`}
              >
                {questions.length}
              </span>
            </button>
          </div>
          ) : <div />}

          {/* Coordinator Sliding Toggle: Created by me | Others */}
          {isCoordOrAdmin && activeSubView === "sets" && (
            <div className="ui-tab-bar-in !flex-nowrap shrink-0">
              <button
                type="button"
                onClick={() => setOwnershipFilter("me")}
                className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                  ownershipFilter === "me" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <span>Created by me</span>
              </button>
              <button
                type="button"
                onClick={() => setOwnershipFilter("others")}
                className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                  ownershipFilter === "others" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <span>Others</span>
              </button>
            </div>
          )}
        </div>
        )}
      </div>

      {/* VIEW 1: Question Sets List */}
      {activeSubView === "sets" && (
        <QuestionSetsList
          sets={displayedSets}
          loading={loadingSets}
          onOpenSet={handleOpenSet}
          onCreateNew={() => setIsCreateSetModalOpen(true)}
          onDeleteSet={handleDeleteSet}
          onEditSet={(set) => {
            setEditingSet(set);
            setIsEditSetModalOpen(true);
          }}
        />
      )}

      {/* VIEW 2: Question Set Detail View */}
      {activeSubView === "detail" && selectedSet && (
        <QuestionSetDetailView
          set={selectedSet}
          questions={selectedSetQuestions}
          onBack={handleBackToSets}
          onEditQuestion={(q) => {
            setEditingQuestion(q);
            setIsEditModalOpen(true);
          }}
          onViewQuestion={(q) => {
            handleViewQuestion(q);
          }}
          onRemoveQuestionFromSet={handleRemoveQuestionFromSet}
          onEditSetName={(set) => {
            setEditingSet(set);
            setIsEditSetModalOpen(true);
          }}
          onOpenAddQuestions={() => setIsAddQuestionsModalOpen(true)}
          onDeleteSet={handleDeleteSet}
        />
      )}

      {/* VIEW 3: All Course Questions Repository (Review Pool) */}
      {activeSubView === "all-questions" && (
        <div className="space-y-6">
          <MCQStatsBanner
            questions={questions}
            selectedFilter={selectedBannerFilter}
            onSelectFilter={(f) => setSelectedBannerFilter(f)}
          />

          {loadingQuestions ? (
            <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                <span className="text-sm font-bold">Loading questions pool...</span>
              </div>
            </div>
          ) : (
            <QuestionReviewPool
              currentQuestions={questions}
              displayedQuestions={displayedQuestions}
              selectedBannerFilter={selectedBannerFilter}
              onSelectBannerFilter={setSelectedBannerFilter}
              recentQuestionIds={recentQuestionIds}
              expandedQuestionIds={expandedQuestionIds}
              onToggleExpandOne={handleToggleExpandOne}
              onToggleExpandAll={handleToggleExpandAll}
              onToggleApprove={handleToggleApprove}
              onToggleArchive={handleToggleArchive}
              onEditQuestion={handleEditQuestion}
              onViewQuestion={handleViewQuestion}
              onDeleteQuestion={handleDeleteQuestion}
              onApproveAll={handleApproveAll}
              onCreateQuestionSet={handleCreateQuestionSet}
              onAuthorManually={() => setIsAuthorModalOpen(true)}
              isGeneratingAI={false}
            />
          )}
        </div>
      )}

      {/* Edit Question Modal */}
      {isEditModalOpen && editingQuestion && (
        <EditQuestionModal
          open={isEditModalOpen}
          courseId={courseKey}
          onClose={() => {
            setIsEditModalOpen(false);
            setEditingQuestion(null);
          }}
          code={editingQuestion.code || editingQuestion.question_code}
          initialData={{
            id: editingQuestion.id,
            questionText: editingQuestion.question || editingQuestion.text || "",
            options: (editingQuestion.options || []).map((o: any) => ({
              key: o.key,
              text: o.text || o.option || "",
              is_correct: o.isCorrect || o.is_correct || false,
            })),
            explanation: editingQuestion.explanation || "",
            unit: { value: editingQuestion.unit || "", label: editingQuestion.unit || "Unit" },
            topic: { value: editingQuestion.topic || "", label: editingQuestion.topic || "Topic" },
            subtopic: { value: editingQuestion.subtopic || "", label: editingQuestion.subtopic || "Subtopic" },
            co: { value: editingQuestion.co || "", label: editingQuestion.co || "CO" },
            knowledge: { value: editingQuestion.level || "", label: editingQuestion.level || "Knowledge Level" },
            questionType: { value: "MCQ", label: "MCQ" },
            marks: editingQuestion.marks || "2",
            difficulty: { value: editingQuestion.difficulty || "Medium", label: editingQuestion.difficulty || "Medium" },
            blooms: { value: editingQuestion.level || "K2", label: editingQuestion.level || "K2" },
          }}
          onSave={() => {
            fetchQuestions();
            if (onRefreshQuestions) onRefreshQuestions();
            fetchSets();
          }}
        />
      )}

      {/* View Question Modal */}
      {isViewModalOpen && viewQuestion && (
        <ViewQuestionModal
          open={isViewModalOpen}
          onClose={() => {
            setIsViewModalOpen(false);
            setViewQuestion(null);
          }}
          question={viewQuestion}
        />
      )}

      {/* Create Question Set Modal */}
      {isCreateSetModalOpen && (
        <CreateQuestionSetModal
          open={isCreateSetModalOpen}
          courseId={courseKey}
          courseTitle={courseTitle}
          availableQuestions={questions}
          units={courseUnits}
          onClose={() => setIsCreateSetModalOpen(false)}
          onCreated={handleSetCreated}
        />
      )}

      {/* Edit Question Set Name Modal */}
      {isEditSetModalOpen && editingSet && (
        <EditQuestionSetModal
          open={isEditSetModalOpen}
          onClose={() => {
            setIsEditSetModalOpen(false);
            setEditingSet(null);
          }}
          set={editingSet}
          onSave={handleEditSetName}
        />
      )}

      {/* Add Questions to Existing Set Modal */}
      {isAddQuestionsModalOpen && selectedSet && (
        <AddQuestionsToSetModal
          open={isAddQuestionsModalOpen}
          onClose={() => setIsAddQuestionsModalOpen(false)}
          set={selectedSet}
          availableQuestions={questions}
          onAddQuestions={handleAddQuestionsToSet}
        />
      )}

      {/* Author Manual Question Modal */}
      {isAuthorModalOpen && (
        <AuthorManualQuestionModal
          open={isAuthorModalOpen}
          onClose={() => setIsAuthorModalOpen(false)}
          courseId={courseKey}
          courseCode={courseCode || `COURSE-${courseKey}`}
          courseTitle={courseTitle}
          nextQuestionIndex={(questions.length || 0) + 1}
          onSave={handleSaveManualQuestion}
        />
      )}
    </div>
  );
};

export default CourseQuestionBankTab;
