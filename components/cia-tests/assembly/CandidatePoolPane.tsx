import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  Sparkles,
  Edit,
  Trash2,
  Lock,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Image as ImageIcon,
  Check,
  X,
  HelpCircle,
  Tag,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Layers,
  RotateCcw,
  CheckSquare,
  Square,
  Bookmark,
  Cpu,
  Compass,
  SlidersHorizontal,
  GripVertical,
} from "lucide-react";
import { CandidateQuestion, BlueprintSlot, QuestionGroupItem } from "@/types/cia-test.types";
import { CandidateFilters } from "@/hook/useQuestionAssembly";
import FormattedMathText from "@/components/common-components/FormattedMathText";
import QuestionPaperStudioService from "@/services/questionPaperStudioService";
import { toast } from "react-toastify";
import { useCourseOutcomes } from "@/hook/useCourseOutcomes";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface CandidatePoolPaneProps {
  courseId?: string | number;
  templateId?: string | number;
  courseCode?: string;
  candidates: CandidateQuestion[];
  filteredCandidates: CandidateQuestion[];
  coCodes?: string[];
  allSlots?: BlueprintSlot[];
  activeSlot: {
    id?: number;
    question_number?: number;
    max_marks?: number;
    section_name?: string;
    sub_id?: string;
    sub_label?: string;
    target_co?: string;
  } | null;
  filters: CandidateFilters;
  actionLoadingId: number | string | null;
  onFilterChange: (filters: CandidateFilters) => void;
  onClearActiveSlot: () => void;
  onOpenAiGenerator: () => void;
  onOpenManualAuthor: () => void;
  onAssignToSlot: (slotId: number, questionId: number, subId?: string | null) => void;
  onEditQuestion: (question: CandidateQuestion) => void;
  onDeleteQuestion: (questionId: number) => void;
  onRefreshCandidates?: () => void;
}

export const CandidatePoolPane: React.FC<CandidatePoolPaneProps> = ({
  courseId,
  templateId,
  courseCode = "CS301",
  candidates,
  filteredCandidates,
  coCodes: propCoCodes,
  allSlots = [],
  activeSlot,
  filters,
  actionLoadingId,
  onFilterChange,
  onClearActiveSlot,
  onOpenAiGenerator,
  onOpenManualAuthor,
  onAssignToSlot,
  onEditQuestion,
  onDeleteQuestion,
  onRefreshCandidates,
}) => {
  const [openSlotMenuId, setOpenSlotMenuId] = useState<number | null>(null);
  const [draggedQuestionId, setDraggedQuestionId] = useState<number | null>(null);

  // Grouping Mode
  const [groupBy, setGroupBy] = useState<"none" | "group_tag" | "knowledge_level" | "topic" | "marks" | "question_type">("group_tag");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Multi-Selection for Bulk Tagging
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
  const [isBulkTagModalOpen, setIsBulkTagModalOpen] = useState(false);
  const [bulkTagInput, setBulkTagInput] = useState("");
  const [bulkTagLoading, setBulkTagLoading] = useState(false);

  // Single Question Tag Editor Inline Popover
  const [editingTagQuestionId, setEditingTagQuestionId] = useState<number | null>(null);
  const [singleTagInput, setSingleTagInput] = useState("");

  const { coCodes: fetchedCoCodes } = useCourseOutcomes(courseId);
  const coCodes = propCoCodes && propCoCodes.length > 0 ? propCoCodes : fetchedCoCodes;

  // Interactive CO updating & Topic filter states
  const [coUpdatingId, setCoUpdatingId] = useState<number | null>(null);
  const [selectedTopicFilter, setSelectedTopicFilter] = useState<string>("");

  const handleCoChange = async (questionId: number, newCO: string) => {
    if (!courseId || !templateId) {
      toast.error("Course or template ID missing");
      return;
    }
    const coValue = newCO === "" ? null : newCO;
    setCoUpdatingId(questionId);
    try {
      await QuestionPaperStudioService.updateQuestionCO(courseId, templateId, questionId, coValue);
      toast.success(`Question updated to ${newCO ? newCO : "Unassigned CO"}`);
      if (onRefreshCandidates) {
        onRefreshCandidates();
      }
    } catch (err: any) {
      console.error("Failed to update CO:", err);
      toast.error(err?.response?.data?.detail || "Failed to update question Course Outcome");
    } finally {
      setCoUpdatingId(null);
    }
  };

  // Pending Deletion & 5-Second Undo State (Only for non-assigned questions)
  const [pendingDelete, setPendingDelete] = useState<{
    id: number;
    question: CandidateQuestion;
    secondsLeft: number;
  } | null>(null);
  const [hiddenQuestionIds, setHiddenQuestionIds] = useState<number[]>([]);

  const deleteTimerRef = useRef<{
    timeoutId: any;
    intervalId: any;
    currentId: number | null;
  }>({
    timeoutId: null,
    intervalId: null,
    currentId: null,
  });

  const committedDeletionsRef = useRef<Set<number>>(new Set());
  const onDeleteQuestionRef = useRef(onDeleteQuestion);
  useEffect(() => {
    onDeleteQuestionRef.current = onDeleteQuestion;
  });

  const clearDeleteTimers = useCallback(() => {
    if (deleteTimerRef.current.timeoutId) {
      clearTimeout(deleteTimerRef.current.timeoutId);
      deleteTimerRef.current.timeoutId = null;
    }
    if (deleteTimerRef.current.intervalId) {
      clearInterval(deleteTimerRef.current.intervalId);
      deleteTimerRef.current.intervalId = null;
    }
  }, []);

  const commitDeletion = useCallback(
    (questionId: number) => {
      clearDeleteTimers();
      setPendingDelete(null);
      deleteTimerRef.current.currentId = null;

      if (committedDeletionsRef.current.has(questionId)) {
        return;
      }
      committedDeletionsRef.current.add(questionId);
      onDeleteQuestionRef.current?.(questionId);
    },
    [clearDeleteTimers]
  );

  // Commit any pending deletion ONLY on component unmount
  useEffect(() => {
    return () => {
      const pendingId = deleteTimerRef.current.currentId;
      if (pendingId && !committedDeletionsRef.current.has(pendingId)) {
        committedDeletionsRef.current.add(pendingId);
        onDeleteQuestionRef.current?.(pendingId);
      }
      if (deleteTimerRef.current.timeoutId) {
        clearTimeout(deleteTimerRef.current.timeoutId);
      }
      if (deleteTimerRef.current.intervalId) {
        clearInterval(deleteTimerRef.current.intervalId);
      }
    };
  }, []);

  // Sync hidden question IDs if candidates refresh
  useEffect(() => {
    setHiddenQuestionIds((prev) =>
      prev.filter((id) => candidates.some((c) => c.id === id))
    );
  }, [candidates]);

  // Delete without confirmation modal; show 5-second Undo option
  const handleDeleteClick = (q: CandidateQuestion) => {
    if (q.is_assigned) return;

    if (deleteTimerRef.current.currentId && deleteTimerRef.current.currentId !== q.id) {
      commitDeletion(deleteTimerRef.current.currentId);
    }

    clearDeleteTimers();
    setHiddenQuestionIds((prev) => (prev.includes(q.id) ? prev : [...prev, q.id]));
    deleteTimerRef.current.currentId = q.id;

    let seconds = 5;
    setPendingDelete({
      id: q.id,
      question: q,
      secondsLeft: seconds,
    });

    deleteTimerRef.current.intervalId = setInterval(() => {
      seconds -= 1;
      if (seconds <= 0) {
        commitDeletion(q.id);
      } else {
        setPendingDelete((prev) => (prev ? { ...prev, secondsLeft: seconds } : null));
      }
    }, 1000);
  };

  const handleUndoDelete = () => {
    if (pendingDelete) {
      clearDeleteTimers();
      const restoredId = pendingDelete.id;
      setHiddenQuestionIds((prev) => prev.filter((id) => id !== restoredId));
      setPendingDelete(null);
      deleteTimerRef.current.currentId = null;
      committedDeletionsRef.current.delete(restoredId);
    }
  };

  // Extract distinct topics for filtering
  const distinctTopics = useMemo(() => {
    const set = new Set<string>();
    candidates.forEach((c) => {
      const top = c.primary_topic_name || (c.topic_names && c.topic_names[0]) || (c.topics && c.topics[0]);
      if (top && top.trim()) set.add(top.trim());
    });
    return Array.from(set).sort();
  }, [candidates]);

  // Filter out pending deleted questions and apply topic filter
  const displayedCandidates = useMemo(() => {
    return filteredCandidates
      .filter((q) => !hiddenQuestionIds.includes(q.id))
      .filter((q) => {
        if (!selectedTopicFilter) return true;
        const top = q.primary_topic_name || (q.topic_names && q.topic_names[0]) || (q.topics && q.topics[0]);
        return top === selectedTopicFilter;
      });
  }, [filteredCandidates, hiddenQuestionIds, selectedTopicFilter]);

  // Available unique tags for quick selection
  const availableGroupTags = useMemo(() => {
    const set = new Set<string>();
    candidates.forEach((c) => {
      if (c.group_tag) set.add(c.group_tag);
    });
    return Array.from(set);
  }, [candidates]);

  // Dynamic Grouping of questions
  const groupedQuestions = useMemo(() => {
    if (groupBy === "none") {
      return [{ key: "all", label: "All Questions", count: displayedCandidates.length, questions: displayedCandidates }];
    }

    const map = new Map<string, CandidateQuestion[]>();

    displayedCandidates.forEach((q) => {
      let key = "Untagged";
      if (groupBy === "group_tag") {
        key = q.group_tag || "General";
      } else if (groupBy === "knowledge_level") {
        key = q.bloom_level || q.knowledge_level || "K-Level Unspecified";
      } else if (groupBy === "topic") {
        key = (q.topics && q.topics[0]) || (q.topic_names && q.topic_names[0]) || "Core Syllabus";
      } else if (groupBy === "marks") {
        key = `${q.max_marks} Marks`;
      } else if (groupBy === "question_type") {
        key = (q.question_type || "Direct").replace(/_/g, " ").toUpperCase();
      }

      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(q);
    });

    const groups: QuestionGroupItem[] = [];
    map.forEach((questions, key) => {
      groups.push({
        key,
        label: key,
        count: questions.length,
        questions,
      });
    });

    return groups.sort((a, b) => a.label.localeCompare(b.label));
  }, [displayedCandidates, groupBy]);

  const toggleGroupCollapse = (groupKey: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  // Bulk Selection Handlers
  const handleToggleSelectQuestion = (id: number) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllInGroup = (questions: CandidateQuestion[]) => {
    const ids = questions.map((q) => q.id);
    const allSelected = ids.every((id) => selectedQuestionIds.includes(id));
    if (allSelected) {
      setSelectedQuestionIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedQuestionIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  // Apply Bulk Tag
  const handleApplyBulkTag = async () => {
    if (!bulkTagInput.trim() || selectedQuestionIds.length === 0) return;
    if (!courseId || !templateId) {
      toast.info(`Tagged ${selectedQuestionIds.length} questions as "${bulkTagInput.trim()}"`);
      setIsBulkTagModalOpen(false);
      return;
    }

    setBulkTagLoading(true);
    try {
      await QuestionPaperStudioService.bulkTagQuestions(courseId, templateId, {
        question_ids: selectedQuestionIds,
        group_tag: bulkTagInput.trim(),
      });
      toast.success(`Categorized ${selectedQuestionIds.length} questions under "${bulkTagInput.trim()}"!`);
      setSelectedQuestionIds([]);
      setBulkTagInput("");
      setIsBulkTagModalOpen(false);
      if (onRefreshCandidates) onRefreshCandidates();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to bulk tag questions");
    } finally {
      setBulkTagLoading(false);
    }
  };

  // Apply Single Question Tag
  const handleApplySingleTag = async (questionId: number) => {
    if (!singleTagInput.trim()) return;
    if (!courseId || !templateId) {
      toast.success("Tag updated!");
      setEditingTagQuestionId(null);
      return;
    }

    try {
      await QuestionPaperStudioService.updateQuestionTags(courseId, templateId, questionId, {
        group_tag: singleTagInput.trim(),
      });
      toast.success(`Tagged as "${singleTagInput.trim()}"`);
      setEditingTagQuestionId(null);
      setSingleTagInput("");
      if (onRefreshCandidates) onRefreshCandidates();
    } catch (err: any) {
      toast.error("Failed to update question tag");
    }
  };


  const bloomOptions = [
    { value: "", label: "All Bloom's" },
    { value: "K1", label: "K1 - Remember" },
    { value: "K2", label: "K2 - Understand" },
    { value: "K3", label: "K3 - Apply" },
    { value: "K4", label: "K4 - Analyze" },
    { value: "K5", label: "K5 - Evaluate" },
    { value: "K6", label: "K6 - Create" },
  ];

  return (
    <div className="ui-card !p-3 relative flex flex-col transition-all lg:h-[calc(100vh-120px)] min-h-[680px]">
      {/* ── 1. Pane Header & Creation Actions ───────────────────────────────── */}
      <div className="ui-card-header mb-2 !pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="ui-icon-badge !h-7 !w-7 shrink-0">
            <Layers className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                Candidate Question Pool
              </h2>
              <span className="ui-badge-code !text-[10px] !py-0 !px-1.5">
                {displayedCandidates.length} Items
              </span>
            </div>
            <p className="text-[10px] text-slate-500 truncate">
              Group, tag, and match questions into blueprint slots.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAiGenerator}
            className="ui-btn-primary-sm !h-7 !px-2.5 !text-[11px] cursor-pointer"
          >
            <Sparkles className="h-3 w-3" />
            <span>Generate with AI</span>
          </button>

          <button
            type="button"
            onClick={onOpenManualAuthor}
            className="ui-btn-secondary-sm !h-7 !px-2.5 !text-[11px] cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            <span>Author Manually</span>
          </button>
        </div>
      </div>

      {/* ── 2. Active Slot Target Banner ────────────────────────────────────── */}
      {activeSlot && (
        <div className="ui-subcard mb-3 flex flex-wrap items-center justify-between gap-2 border-indigo-200 bg-[#EEF2FF]/70 px-3.5 py-2.5 dark:border-indigo-800 dark:bg-indigo-950/40">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="ui-badge-code font-extrabold">
              Q{activeSlot.question_number}
            </span>
            <span className="section-ti-sec !text-xs">
              Target Slot: Q{activeSlot.question_number} ({activeSlot.section_name})
            </span>
            <span className="ui-badge-purple">
              Required: {activeSlot.max_marks} Marks
            </span>
          </div>

          <button
            type="button"
            onClick={onClearActiveSlot}
            className="ui-btn-ghost"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear Target</span>
          </button>
        </div>
      )}

      {/* ── 3. Search & Multi-Tag Grouping Toolbar ──────────────────────────── */}
      <div className="mb-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Keyword Search */}
          <div className="ui-search-wrap min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#2563EB] dark:text-indigo-400" />
            <input
              type="text"
              placeholder="Search concepts, equations, tags..."
              value={filters.search}
              onChange={(e) => onFilterChange({ ...filters, search: e.target.value })}
              className="ui-search-input"
            />
          </div>

          {/* Grouping Mode Selector */}
          <div className="flex items-center gap-1.5 rounded-full border border-[#DDE3FA] bg-white px-3 py-1.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-tabicon" />
            <span className="ui-label !text-[11px] shrink-0">Group By:</span>
            <StyledSelect
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as any)}
              className="!border-0 !bg-transparent !p-0 text-xs font-bold text-color2 focus:outline-none dark:text-indigo-300"
            >
              <option value="group_tag">Custom Group Tag</option>
              <option value="knowledge_level">Bloom&apos;s K-Level</option>
              <option value="topic">Syllabus Topic</option>
              <option value="marks">Marks Allocation</option>
              <option value="question_type">Question Type</option>
              <option value="none">Flat List (No Groups)</option>
            </StyledSelect>
          </div>

          {/* Topic Filter */}
          <StyledSelect
            value={selectedTopicFilter}
            onChange={(e) => setSelectedTopicFilter(e.target.value)}
            className="ui-select max-w-full sm:max-w-[180px]"
          >
            <option value="">All Topics</option>
            {distinctTopics.map((top) => (
              <option key={top} value={top}>
                {top}
              </option>
            ))}
          </StyledSelect>

          {/* Marks Filter */}
          <StyledSelect
            value={filters.marks !== null ? String(filters.marks) : ""}
            onChange={(e) =>
              onFilterChange({
                ...filters,
                marks: e.target.value ? Number(e.target.value) : null,
              })
            }
            className="ui-select"
          >
            <option value="">All Marks</option>
            <option value="2">2 Marks</option>
            <option value="4">4 Marks</option>
            <option value="5">5 Marks</option>
            <option value="8">8 Marks</option>
            <option value="10">10 Marks</option>
            <option value="15">15 Marks</option>
            <option value="16">16 Marks</option>
            <option value="20">20 Marks</option>
          </StyledSelect>

          {/* Bloom's K-Level */}
          <StyledSelect
            value={filters.bloom_level}
            onChange={(e) => onFilterChange({ ...filters, bloom_level: e.target.value })}
            className="ui-select"
          >
            {bloomOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </StyledSelect>

          {/* Unassigned Only */}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#DDE3FA] bg-white px-3.5 py-2 text-xs font-bold text-[#0F172A] shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <input
              type="checkbox"
              checked={filters.unassigned_only}
              onChange={(e) =>
                onFilterChange({ ...filters, unassigned_only: e.target.checked })
              }
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span>Unassigned only</span>
          </label>
        </div>
      </div>

      {/* ── 4. Questions List Grouped by Facets ──────────────────────────────── */}
      {displayedCandidates.length === 0 ? (
        <div className="ui-empty-state flex-1">
          <div className="ui-icon-badge !h-12 !w-12 mb-3">
            <HelpCircle className="h-6 w-6" />
          </div>
          <h3 className="section-ti">
            No Candidate Questions Found
          </h3>
          <p className="section-mini-cap mb-4 mt-1 max-w-sm">
            Try adjusting filters or generate candidate questions with AI based on syllabus topics.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onOpenAiGenerator}
              className="ui-btn-primary-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Generate with AI</span>
            </button>
            <button
              type="button"
              onClick={onOpenManualAuthor}
              className="ui-btn-secondary-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Author Question</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 space-y-5 overflow-y-auto pr-1 scrollbar-thin">
          {groupedQuestions.map((group) => {
            const isCollapsed = !!collapsedGroups[group.key];
            const allSelectedInGroup = group.questions.every((q) =>
              selectedQuestionIds.includes(q.id)
            );

            return (
              <div key={group.key} className="space-y-3">
                {/* Group Header Badge (Accordion Style) */}
                {groupBy !== "none" && (
                  <div className="ui-subcard flex items-center justify-between bg-[#f9faff] !px-3.5 !py-2 dark:bg-slate-800/60">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleGroupCollapse(group.key)}
                        className="text-slate-500 transition hover:text-color2"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectAllInGroup(group.questions)}
                        className="text-slate-400 transition hover:text-color2"
                        title={allSelectedInGroup ? "Deselect group" : "Select all in group"}
                      >
                        {allSelectedInGroup ? (
                          <CheckSquare className="h-4 w-4 text-color2" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>

                      <span className="section-ti-sec flex items-center gap-1.5 truncate !text-xs">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-color2" />
                        <span className="truncate">{group.label}</span>
                      </span>
                    </div>

                    <span className="ui-badge-code shrink-0">
                      {group.count}
                    </span>
                  </div>
                )}

                {/* Question Cards inside Group */}
                {!isCollapsed && (
                  <div className="space-y-3 pl-0.5 sm:pl-1">
                    {group.questions.map((q) => {
                      const isAssigned = !!q.is_assigned;
                      const marksMatch = activeSlot ? q.max_marks === activeSlot.max_marks : false;
                      const canAssign = activeSlot && !isAssigned && marksMatch;
                      const isSelected = selectedQuestionIds.includes(q.id);

                      return (
                        <div
                          key={q.id}
                          draggable={!isAssigned}
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "application/json",
                              JSON.stringify({
                                questionId: q.id,
                                maxMarks: q.max_marks,
                                questionText: q.question_text?.substring(0, 100),
                                courseOutcome: q.course_outcome || q.co_level,
                                bloomLevel: q.bloom_level || q.knowledge_level,
                              })
                            );
                            e.dataTransfer.effectAllowed = "copyMove";
                            setDraggedQuestionId(q.id);
                          }}
                          onDragEnd={() => {
                            setDraggedQuestionId(null);
                          }}
                          className={`ui-subcard relative p-3.5 transition-all duration-150 sm:p-4 ${
                            draggedQuestionId === q.id
                              ? "scale-[0.98] opacity-50 ring-2 ring-indigo-500"
                              : isSelected
                              ? "!border-indigo-500 !bg-[#EEF2FF]/30 ring-1 ring-indigo-500/30 dark:!border-indigo-500 dark:!bg-indigo-950/20"
                              : isAssigned
                              ? "!bg-[#f9faff] opacity-90 dark:!bg-slate-900/40"
                              : canAssign
                              ? "cursor-grab !border-indigo-300 hover:!border-indigo-500 hover:shadow-md dark:!border-indigo-700"
                              : "cursor-grab hover:border-indigo-200 dark:hover:border-slate-700"
                          }`}
                        >
                          {/* Card Header row: Checkbox, Badges, and Action Popover */}
                          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {/* Drag Handle */}
                              {!isAssigned && (
                                <div
                                  className="mr-0.5 cursor-grab text-slate-400 transition-colors hover:text-color2 active:cursor-grabbing"
                                  title="Drag and drop onto a blueprint slot to assign"
                                >
                                  <GripVertical className="h-4 w-4" />
                                </div>
                              )}

                              {/* Selection Checkbox */}
                              <button
                                type="button"
                                onClick={() => handleToggleSelectQuestion(q.id)}
                                className="mr-1 text-slate-400 transition-colors hover:text-color2"
                              >
                                {isSelected ? (
                                  <CheckSquare className="h-4 w-4 text-color2" />
                                ) : (
                                  <Square className="h-4 w-4" />
                                )}
                              </button>

                              {/* Marks Badge */}
                              <span className="ui-badge-code">
                                {q.max_marks} Marks
                              </span>

                              {/* Bloom's Level Badge */}
                              {(q.bloom_level || q.knowledge_level) && (
                                <span className="ui-badge-purple">
                                  {q.bloom_level || q.knowledge_level}
                                </span>
                              )}

                              {/* Static CO Badge only when assigned */}
                              {isAssigned && (q.co_level || q.course_outcome) && (
                                <span className="ui-badge-info">
                                  CO: {q.co_level || q.course_outcome}
                                </span>
                              )}

                              {/* Prominent Emerald Topic Badge */}
                              {(() => {
                                const topicName = q.primary_topic_name || (q.topic_names && q.topic_names[0]) || (q.topics && q.topics[0]);
                                if (!topicName) return null;
                                return (
                                  <span
                                    title={`Topic: ${topicName}`}
                                    className="ui-badge-success max-w-[220px] sm:max-w-[260px]"
                                  >
                                    <Bookmark className="h-3 w-3 shrink-0" />
                                    <span className="truncate">Topic: {topicName}</span>
                                  </span>
                                );
                              })()}

                              {/* Group Tag Badge / Inline Tag Editor */}
                              {q.group_tag ? (
                                <span
                                  onClick={() => {
                                    setEditingTagQuestionId(q.id);
                                    setSingleTagInput(q.group_tag || "");
                                  }}
                                  title="Click to edit group tag"
                                  className="ui-badge-info cursor-pointer"
                                >
                                  <Tag className="h-3 w-3" />
                                  <span>{q.group_tag}</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingTagQuestionId(q.id);
                                    setSingleTagInput("");
                                  }}
                                  className="inline-flex items-center gap-0.5 rounded-lg border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 transition hover:border-indigo-400 hover:text-color2 dark:border-slate-700"
                                >
                                  <Plus className="h-2.5 w-2.5" /> Tag
                                </button>
                              )}

                              {/* Question Type */}
                              {q.question_type && (
                                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {q.question_type.replace(/_/g, " ").toLowerCase()}
                                </span>
                              )}

                              {/* Assigned Lock Status */}
                              {isAssigned && (
                                <span
                                  title="Assigned to blueprint slot. Locked from editing and deletion."
                                  className="ui-badge-warning"
                                >
                                  <Lock className="h-3 w-3" />
                                  <span>Assigned</span>
                                </span>
                              )}
                            </div>

                            {/* Slot Assignment Actions */}
                            {!isAssigned && (
                              <div className="relative">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {/* Quick 1-Click Assign if Active Slot Matches Marks */}
                                  {activeSlot && marksMatch && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        activeSlot.id &&
                                        onAssignToSlot(activeSlot.id, q.id, activeSlot.sub_id)
                                      }
                                      disabled={
                                        actionLoadingId ===
                                        `slot-assign-${activeSlot.id}${
                                          activeSlot.sub_id ? `-${activeSlot.sub_id}` : ""
                                        }`
                                      }
                                      className="ui-btn-primary-sm"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>
                                        Assign to {activeSlot.sub_label || `Q${activeSlot.question_number}`}
                                      </span>
                                    </button>
                                  )}

                                  {/* Assign to Any Slot Dropdown Trigger */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenSlotMenuId(openSlotMenuId === q.id ? null : q.id)
                                    }
                                    disabled={actionLoadingId !== null}
                                    className="ui-btn-secondary-sm"
                                  >
                                    <Layers className="h-3.5 w-3.5" />
                                    <span>
                                      {activeSlot && marksMatch ? "Other Slots" : "Assign to Slot"}
                                    </span>
                                    <ChevronDown className="h-3 w-3" />
                                  </button>
                                </div>

                                {/* Slot Selection Dropdown Popover */}
                                {openSlotMenuId === q.id && (
                                  <>
                                    <div
                                      className="fixed inset-0 z-20"
                                      onClick={() => setOpenSlotMenuId(null)}
                                    />
                                    <div className="ui-subcard absolute right-0 top-full z-30 mt-1.5 w-72 max-w-[calc(100vw-2rem)] p-2 shadow-xl">
                                      <div className="mb-2 border-b border-slate-100 px-2 py-1 dark:border-slate-700">
                                        <span className="ui-muted-text !text-[10px] font-bold uppercase tracking-wider">
                                          Select Blueprint Slot ({q.max_marks} Marks)
                                        </span>
                                      </div>

                                      {allSlots.length === 0 ? (
                                        <div className="no-content-text p-3 text-center">
                                          No blueprint slots found in template.
                                        </div>
                                      ) : (
                                        <div className="max-h-56 space-y-1 overflow-y-auto scrollbar-thin">
                                          {allSlots.flatMap((slot) => {
                                            const isEitherOr =
                                              slot.question_type === "either_or" ||
                                              slot.sub_question_structure?.type === "either_or";
                                            const struct = slot.sub_question_structure;

                                            interface TargetItem {
                                              key: string;
                                              subId: string | null;
                                              label: string;
                                              marks: number;
                                              isAssigned: boolean;
                                            }

                                            let targets: TargetItem[] = [];

                                            if (isEitherOr) {
                                              const optASubs = struct?.option_a?.sub_questions || [];
                                              if (optASubs.length > 0) {
                                                optASubs.forEach((sq: any) => {
                                                  targets.push({
                                                    key: `${slot.id}-${sq.sub_id}`,
                                                    subId: sq.sub_id,
                                                    label: sq.label || `Q${slot.question_number}.${sq.sub_id}`,
                                                    marks: Number(sq.marks),
                                                    isAssigned: Boolean(sq.assigned_question_id),
                                                  });
                                                });
                                              } else {
                                                targets.push({
                                                  key: `${slot.id}-a`,
                                                  subId: "a",
                                                  label: `Q${slot.question_number}.a`,
                                                  marks: Number(slot.max_marks),
                                                  isAssigned: Boolean(slot.actual_question_id),
                                                });
                                              }

                                              const optBSubs = struct?.option_b?.sub_questions || [];
                                              if (optBSubs.length > 0) {
                                                optBSubs.forEach((sq: any) => {
                                                  targets.push({
                                                    key: `${slot.id}-${sq.sub_id}`,
                                                    subId: sq.sub_id,
                                                    label: sq.label || `Q${slot.question_number}.${sq.sub_id}`,
                                                    marks: Number(sq.marks),
                                                    isAssigned: Boolean(sq.assigned_question_id),
                                                  });
                                                });
                                              } else {
                                                targets.push({
                                                  key: `${slot.id}-b`,
                                                  subId: "b",
                                                  label: `Q${slot.question_number}.b`,
                                                  marks: Number(slot.max_marks),
                                                  isAssigned: false,
                                                });
                                              }
                                            } else if (struct?.sub_questions?.length > 0) {
                                              struct.sub_questions.forEach((sq: any) => {
                                                targets.push({
                                                  key: `${slot.id}-${sq.sub_id}`,
                                                  subId: sq.sub_id,
                                                  label: sq.label || `Q${slot.question_number}.${sq.sub_id}`,
                                                  marks: Number(sq.marks),
                                                  isAssigned: Boolean(sq.assigned_question_id),
                                                });
                                              });
                                            } else {
                                              targets.push({
                                                key: `${slot.id}-direct`,
                                                subId: null,
                                                label: `Q${slot.question_number}`,
                                                marks: Number(slot.max_marks),
                                                isAssigned: Boolean(slot.actual_question_id),
                                              });
                                            }

                                            return targets.map((target) => {
                                              const slotMatches = target.marks === q.max_marks;
                                              if (!slotMatches) {
                                                return (
                                                  <div
                                                    key={target.key}
                                                    className="flex cursor-not-allowed items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-slate-300 dark:text-slate-600"
                                                    title={`Slot requires ${target.marks} marks.`}
                                                  >
                                                    <div className="flex items-center gap-1.5">
                                                      <span className="font-bold">{target.label}</span>
                                                      <span className="text-[10px]">({slot.section_name})</span>
                                                    </div>
                                                    <span className="text-[10px] italic">
                                                      Needs {target.marks}M
                                                    </span>
                                                  </div>
                                                );
                                              }

                                              return (
                                                <button
                                                  key={target.key}
                                                  type="button"
                                                  onClick={() => {
                                                    setOpenSlotMenuId(null);
                                                    slot.id && onAssignToSlot(slot.id, q.id, target.subId);
                                                  }}
                                                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-[#EEF2FF] hover:text-color2 dark:text-slate-200 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
                                                >
                                                  <div className="flex items-center gap-1.5">
                                                    <span className="ui-badge-code !px-1.5 !py-0 !text-[11px]">
                                                      {target.label}
                                                    </span>
                                                    <span className="max-w-[90px] truncate">{slot.section_name || "Section"}</span>
                                                    <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                                                      {target.marks}M
                                                    </span>
                                                  </div>

                                                  <span
                                                    className={`text-[10px] font-bold ${
                                                      target.isAssigned
                                                        ? "text-amber-600 dark:text-amber-400"
                                                        : "text-emerald-600 dark:text-emerald-400"
                                                    }`}
                                                  >
                                                    {target.isAssigned ? "Replace" : "Empty"}
                                                  </span>
                                                </button>
                                              );
                                            });
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Inline Single Tag Quick Editor Popover */}
                          {editingTagQuestionId === q.id && (
                            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-[#EEF2FF]/60 p-2 text-xs dark:border-indigo-800 dark:bg-indigo-950/30">
                              <Tag className="h-3.5 w-3.5 text-tabicon" />
                              <input
                                type="text"
                                placeholder="Enter group tag (e.g. Numerical, Derivation)..."
                                value={singleTagInput}
                                onChange={(e) => setSingleTagInput(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && handleApplySingleTag(q.id)}
                                className="ui-input-sm min-w-[160px] flex-1"
                              />
                              <button
                                type="button"
                                onClick={() => handleApplySingleTag(q.id)}
                                className="ui-btn-primary-sm"
                              >
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTagQuestionId(null)}
                                className="ui-btn-icon !p-1"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          {/* Main Question Text with LaTeX & Math Formatting */}
                          <div className="ui-body-text !text-xs">
                            <FormattedMathText
                              text={q.question_text}
                              className="block whitespace-pre-wrap leading-relaxed"
                            />
                          </div>

                          {/* Sub Questions List with Math Formatting */}
                          {q.sub_questions && q.sub_questions.length > 0 && (
                            <div className="mt-2.5 space-y-1.5 rounded-xl border border-slate-100 bg-[#f9faff] p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                              <span className="ui-muted-text !text-[10px] font-bold uppercase tracking-wider">
                                Sub-Questions Breakdown:
                              </span>
                              {q.sub_questions.map((sub, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-start justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                                >
                                  <span className="leading-tight">
                                    <strong>({sub.sub_label || String.fromCharCode(97 + idx)})</strong>{" "}
                                    <FormattedMathText text={sub.text || sub.sub_text} />
                                  </span>
                                  <span className="ui-badge-code shrink-0 !text-[11px]">
                                    {sub.marks} Marks
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Choice / Either-Or Preview with Math Formatting */}
                          {(q.option_a || q.either_or_content?.option_a) &&
                            (q.option_b || q.either_or_content?.option_b) && (
                              <div className="mt-2.5 space-y-2 rounded-xl border border-slate-100 bg-[#f9faff] p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                                <div className="flex items-start justify-between gap-2">
                                  <span>
                                    <strong>Option A:</strong>{" "}
                                    <FormattedMathText
                                      text={q.option_a?.text || q.either_or_content?.option_a.text}
                                    />
                                  </span>
                                  <span className="ui-badge-code shrink-0">
                                    {q.option_a?.marks || q.either_or_content?.option_a.marks}M
                                  </span>
                                </div>
                                <div className="text-center text-[11px] font-bold text-tabicon">
                                  — OR —
                                </div>
                                <div className="flex items-start justify-between gap-2">
                                  <span>
                                    <strong>Option B:</strong>{" "}
                                    <FormattedMathText
                                      text={q.option_b?.text || q.either_or_content?.option_b.text}
                                    />
                                  </span>
                                  <span className="ui-badge-code shrink-0">
                                    {q.option_b?.marks || q.either_or_content?.option_b.marks}M
                                  </span>
                                </div>
                              </div>
                            )}

                          {/* Card Footer: Metadata, Edit & Delete */}
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                            <div className="ui-muted-text flex flex-wrap items-center gap-2 !text-[11px]">
                              <span>ID #{q.id}</span>
                              {q.topics?.length ? <span>• {q.topics.join(", ")}</span> : null}
                              {q.origin && <span>• {q.origin}</span>}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {/* Edit Question */}
                              <button
                                type="button"
                                onClick={() => onEditQuestion(q)}
                                disabled={isAssigned || actionLoadingId === `edit-question-${q.id}`}
                                title={
                                  isAssigned
                                    ? "Cannot edit an assigned question. Unassign from slot first."
                                    : "Edit Question"
                                }
                                className={
                                  isAssigned
                                    ? "rounded-full p-1.5 text-slate-300 cursor-not-allowed dark:text-slate-600"
                                    : "ui-btn-icon-edit"
                                }
                              >
                                <Edit className="h-3.5 w-3.5" />
                                <span className="sr-only">Edit</span>
                              </button>

                              {/* Delete button */}
                              <button
                                type="button"
                                onClick={() => handleDeleteClick(q)}
                                disabled={isAssigned || actionLoadingId === `delete-question-${q.id}`}
                                title={
                                  isAssigned
                                    ? "Cannot delete an assigned question. Unassign from slot first."
                                    : "Delete Question (Undo available for 5s)"
                                }
                                className={
                                  isAssigned
                                    ? "rounded-full p-1.5 text-slate-300 cursor-not-allowed dark:text-slate-600"
                                    : "ui-btn-icon-danger !p-1.5"
                                }
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span className="sr-only">Delete</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── 5. Floating Action Dock for Multi-Selection ──────────────────────── */}
      {selectedQuestionIds.length > 0 && (
        <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-6 sm:left-1/2 z-40 flex flex-wrap items-center justify-between sm:justify-center gap-3 sm:-translate-x-1/2 rounded-2xl border border-slate-700 bg-slate-900/95 px-4 sm:px-5 py-3 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#1D0EFF] text-xs font-black !text-white">
              {selectedQuestionIds.length}
            </span>
            <span className="text-xs font-bold !text-slate-100">
              Questions Selected
            </span>
          </div>

          <div className="flex items-center gap-2 border-l border-slate-700 pl-3">
            <button
              type="button"
              onClick={() => setIsBulkTagModalOpen(true)}
              className="ui-btn-primary-sm"
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Categorize / Assign Tag</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedQuestionIds([])}
              className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* ── 6. Bulk Tag Modal ────────────────────────────────────────────────── */}
      {isBulkTagModalOpen && (
        <div className="ui-modal-backdrop" onClick={() => setIsBulkTagModalOpen(false)}>
          <div className="ui-modal space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="ui-card-header">
              <h3 className="section-ti flex items-center gap-2">
                <Tag className="h-4 w-4 text-tabicon" />
                <span>Categorize {selectedQuestionIds.length} Questions</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsBulkTagModalOpen(false)}
                className="ui-btn-icon"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="section-mini-cap">
              Apply a category tag to classify these questions in the pool (e.g. Numerical, Derivation, Case Study).
            </p>

            {/* Existing Tag Suggestions */}
            {availableGroupTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {availableGroupTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setBulkTagInput(tag)}
                    className="ui-btn-pill-soft"
                  >
                    <span>{tag}</span>
                  </button>
                ))}
              </div>
            )}

            <input
              type="text"
              placeholder="e.g. Numerical Analysis"
              value={bulkTagInput}
              onChange={(e) => setBulkTagInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleApplyBulkTag()}
              className="ui-input"
            />

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setIsBulkTagModalOpen(false)}
                className="ui-btn-secondary-sm"
              >
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleApplyBulkTag}
                disabled={bulkTagLoading || !bulkTagInput.trim()}
                className="ui-btn-primary-sm"
              >
                <span>{bulkTagLoading ? "Applying..." : "Apply Tag"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 7. 5-Second Undo Floating Notification ───────────────────────────── */}
      {pendingDelete && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
              <Trash2 className="h-4 w-4" />
            </div>
            <div className="flex flex-col text-xs pr-1">
              <span className="font-bold !text-white">
                Question #{pendingDelete.id} deleted
              </span>
              <span className="max-w-[200px] truncate text-[11px] !text-slate-300">
                {pendingDelete.question.question_text}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 border-l border-slate-700 pl-2">
            <button
              type="button"
              onClick={handleUndoDelete}
              className="ui-btn-primary-sm"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Undo</span>
              <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] font-black">
                {pendingDelete.secondsLeft}s
              </span>
            </button>

            <button
              type="button"
              onClick={() => commitDeletion(pendingDelete.id)}
              title="Delete immediately without waiting"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default CandidatePoolPane;
