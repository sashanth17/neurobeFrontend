import React, { useState, useEffect, useMemo } from "react";
import {
  Check,
  X,
  Search,
  Layers,
  Filter,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Target,
  Zap,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/router";
import Models from "@/imports/models.import";
import { Success, Failure, getAuthUser, getErrorMessage } from "@/utils/function.utils";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface CreateQuestionSetModalProps {
  open: boolean;
  onClose: () => void;
  courseId?: string | number;
  courseTitle?: string;
  availableQuestions: any[];
  preSelectedQuestionIds?: string[];
  units?: any[];
  onCreated?: (newSet: any) => void;
}

export const CreateQuestionSetModal: React.FC<CreateQuestionSetModalProps> = ({
  open,
  onClose,
  courseId,
  courseTitle = "Course",
  availableQuestions = [],
  preSelectedQuestionIds = [],
  units = [],
  onCreated,
}) => {
  const router = useRouter();
  const [setName, setSetName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedUnit, setSelectedUnit] = useState<string>("all");
  const [selectedKLevel, setSelectedKLevel] = useState<string>("all");
  const [selectedCO, setSelectedCO] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "approved">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedPreviewIds, setExpandedPreviewIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 5;
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize only when modal opens
  useEffect(() => {
    if (open) {
      setSetName(`Set ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })} - Practice`);
      setDescription("");
      setSelectedIds(preSelectedQuestionIds && preSelectedQuestionIds.length > 0 ? [...preSelectedQuestionIds] : []);
      setSearchTerm("");
      setSelectedUnit("all");
      setSelectedKLevel("all");
      setSelectedCO("all");
      setStatusFilter("all");
      setCurrentPage(1);
      setExpandedPreviewIds([]);
    }
  }, [open]);

  // Handlers that update filters and reset page to 1
  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    setCurrentPage(1);
  };

  const handleUnitChange = (val: string) => {
    setSelectedUnit(val);
    setCurrentPage(1);
  };

  const handleKLevelChange = (val: string) => {
    setSelectedKLevel(val);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (val: "all" | "approved") => {
    setStatusFilter(val);
    setCurrentPage(1);
  };

  // Filter pool inside modal
  const filteredQuestions = useMemo(() => {
    return availableQuestions.filter((q) => {
      // Status
      if (statusFilter === "approved" && (q.status || "").toLowerCase() !== "approved") return false;

      // Unit
      if (selectedUnit !== "all") {
        const uNum = String(q.unit_number || q.unit || "");
        if (!uNum.toLowerCase().includes(selectedUnit.toLowerCase())) return false;
      }

      // K-Level
      if (selectedKLevel !== "all") {
        const k = (q.level || q.knowledge_level || "").toUpperCase();
        if (k !== selectedKLevel.toUpperCase()) return false;
      }

      // Course Outcome (CO)
      if (selectedCO !== "all") {
        const c = (q.co || q.course_outcome || "").toUpperCase();
        if (!c.includes(selectedCO.toUpperCase())) return false;
      }

      // Search
      if (searchTerm) {
        const text = (q.text || q.question || "").toLowerCase();
        const code = (q.code || q.question_code || "").toLowerCase();
        const term = searchTerm.toLowerCase();
        if (!text.includes(term) && !code.includes(term)) return false;
      }

      return true;
    });
  }, [availableQuestions, statusFilter, selectedUnit, selectedKLevel, selectedCO, searchTerm]);

  // Total pages and safe active page
  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedQuestions = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredQuestions.slice(start, start + pageSize);
  }, [filteredQuestions, safeCurrentPage, pageSize]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const togglePreview = (id: string) => {
    setExpandedPreviewIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const selectAllCurrentPage = () => {
    const pageIds = paginatedQuestions.map((q) => q.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const totalMarks = useMemo(() => {
    return availableQuestions
      .filter((q) => selectedIds.includes(q.id))
      .reduce((sum, q) => sum + (Number(q.marks) || 2), 0);
  }, [availableQuestions, selectedIds]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setName.trim()) {
      Failure("Please enter a name for the Question Set.");
      return;
    }
    if (selectedIds.length === 0) {
      Failure("Please select at least one question for the set.");
      return;
    }

    const uniqueSelectedIds = Array.from(new Set(selectedIds.filter(Boolean)));
    if (uniqueSelectedIds.length === 0) {
      Failure("Please select at least one question for the set.");
      return;
    }

    setIsSubmitting(true);
    try {
      const user = getAuthUser();

      const foundSyllabusId = availableQuestions.find(
        (q) => uniqueSelectedIds.includes(q.id) && (q.syllabus_id || q.syllabusId)
      )?.syllabus_id || availableQuestions.find((q) => q.syllabus_id || q.syllabusId)?.syllabus_id;

      const parsedUnit =
        selectedUnit !== "all" ? Number(selectedUnit.replace(/[^0-9]/g, "")) : NaN;

      const payload = {
        name: setName.trim(),
        description: description.trim() || undefined,
        course_id: courseId ? String(courseId) : undefined,
        syllabus_id: foundSyllabusId && !Number.isNaN(Number(foundSyllabusId)) ? Number(foundSyllabusId) : undefined,
        unit_number: !Number.isNaN(parsedUnit) && selectedUnit !== "all" ? parsedUnit : undefined,
        question_ids: uniqueSelectedIds,
        user_id: user?.id || 1,
        user_role: "faculty",
      };

      const res: any = await Models.mcq.create_set(payload);
      if (!res || !res.id) {
        throw new Error("Question Set was not returned by the server.");
      }
      Success("Question Set created successfully!");
      if (onCreated) await onCreated(res);
      onClose();
    } catch (err: any) {
      console.error("Create Question Set error:", err);
      Failure(getErrorMessage(err, "Failed to create Question Set."));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="ui-modal-backdrop animate-in fade-in duration-200">
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#DDE3FA] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="ui-modal-header !mb-0 !gap-4 border-b border-[#DDE3FA] bg-[#f9faff] px-6 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="ui-icon-badge !h-10 !w-10 shrink-0 rounded-xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
              <Layers className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="section-ti !text-base truncate">
                Create New Question Set
              </h2>
              <p className="ui-muted-text !text-xs truncate">
                {courseTitle} • Select questions with dynamic filters and pagination
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Redirect to MCQ Generation Page */}
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push(courseId ? `/neurobe/mcq-generation?course_id=${courseId}` : "/neurobe/mcq-generation");
              }}
              className="ui-btn-secondary-sm whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#2E24F6]" />
              <span>Generate MCQs with AI</span>
            </button>

            {/* Live Selected Counter Badge */}
            <div className="ui-badge-code !flex !items-center !gap-2 !rounded-full !px-3 !py-1.5 !text-xs !font-bold whitespace-nowrap">
              <span className="flex h-2 w-2 rounded-full bg-[#2E24F6] animate-pulse" />
              <span>{selectedIds.length} Questions Selected</span>
              <span className="text-indigo-400">•</span>
              <span>{totalMarks} Marks</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-400 transition hover:bg-[#EEF2FF] hover:text-[#2E24F6] dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto bg-[#F8F9FD] p-6 space-y-4 dark:bg-slate-950/50">
          {/* Row 1: Name and Description */}
          <div className="ui-card grid grid-cols-1 sm:grid-cols-2 gap-4 !p-4">
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Question Set Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                placeholder="e.g. CIA-1 Question Paper, Unit 1 Practice"
                className="ui-input !h-10 !text-xs !font-semibold"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Description / Scope (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. 15 Questions for Semester Midterm Test"
                className="ui-input !h-10 !text-xs !font-semibold"
              />
            </div>
          </div>

          {/* Row 2: Comprehensive Filters */}
          <div className="ui-card !p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                <Filter className="h-3.5 w-3.5 text-[#2E24F6]" />
                Filter Available Course Questions ({filteredQuestions.length} Matches)
              </span>

              {/* Select All on Current Page button */}
              <button
                type="button"
                onClick={selectAllCurrentPage}
                className="ui-btn-secondary-sm"
              >
                {paginatedQuestions.length > 0 && paginatedQuestions.every((q) => selectedIds.includes(q.id))
                  ? "Deselect Current Page"
                  : "Select Current Page"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
              {/* Search */}
              <div className="ui-search-wrap sm:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search question statement or code..."
                  className="ui-search-input !h-9 !pl-9 !text-xs"
                />
              </div>

              {/* Unit Filter */}
              <StyledSelect
                value={selectedUnit}
                onChange={(e) => handleUnitChange(e.target.value)}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 w-full"
              >
                <option value="all">All Units</option>
                {(units.length > 0 ? units : [1, 2, 3, 4, 5]).map((u: any, idx: number) => {
                  const val = typeof u === "object" ? String(u.unitId || idx + 1) : String(u);
                  const label = typeof u === "object" ? u.label || `Unit ${val}` : `Unit ${val}`;
                  return (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  );
                })}
              </StyledSelect>

              {/* Bloom's Level Filter */}
              <StyledSelect
                value={selectedKLevel}
                onChange={(e) => handleKLevelChange(e.target.value)}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 w-full"
              >
                <option value="all">All Bloom's (K1-K6)</option>
                <option value="K1">K1 - Remember</option>
                <option value="K2">K2 - Understand</option>
                <option value="K3">K3 - Apply</option>
                <option value="K4">K4 - Analyze</option>
                <option value="K5">K5 - Evaluate</option>
                <option value="K6">K6 - Create</option>
              </StyledSelect>

              {/* Status Filter */}
              <StyledSelect
                value={statusFilter}
                onChange={(e) => handleStatusFilterChange(e.target.value as any)}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 w-full"
              >
                <option value="all">All Statuses</option>
                <option value="approved">Approved Only</option>
              </StyledSelect>
            </div>
          </div>

          {/* Row 3: Questions List with Select Checkboxes */}
          <div className="space-y-3">
            {paginatedQuestions.length === 0 ? (
              <div className="ui-empty-state">
                <Search className="mb-2 h-7 w-7 text-slate-300 dark:text-slate-600" />
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  No questions match your current filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedUnit("all");
                    setSelectedKLevel("all");
                    setSelectedCO("all");
                    setStatusFilter("all");
                    setCurrentPage(1);
                  }}
                  className="ui-btn-secondary-sm mt-3"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              paginatedQuestions.map((q, idx) => {
                const isSelected = selectedIds.includes(q.id);
                const isExpanded = expandedPreviewIds.includes(q.id);
                const globalIdx = (safeCurrentPage - 1) * pageSize + idx + 1;

                return (
                  <div
                    key={q.id}
                    className={`ui-subcard !p-4 transition-all duration-150 ${
                      isSelected
                        ? "!border-2 !border-[#1D0EFF] !bg-[#EEF2FF]/45 shadow-xs dark:!border-indigo-500 dark:!bg-indigo-950/30"
                        : "hover:!border-[#8472FF]/50"
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      {/* Checkbox */}
                      <button
                        type="button"
                        onClick={() => toggleSelect(q.id)}
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                          isSelected
                            ? "border-[#1D0EFF] bg-[#1D0EFF] text-white"
                            : "border-slate-300 bg-white hover:border-[#2E24F6] dark:border-slate-700 dark:bg-slate-800"
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </button>

                      <div className="flex-1 min-w-0">
                        {/* Header Badges */}
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-900 text-[10px] font-black text-white dark:bg-slate-100 dark:text-slate-900">
                            #{globalIdx}
                          </span>
                          <span className="ui-table-code">
                            {q.code || q.question_code}
                          </span>
                          {q.level && (
                            <span className="ui-badge-code !inline-flex !items-center !gap-1 !rounded-full !bg-purple-50 !text-purple-700 !border-purple-200 dark:!bg-purple-950/40 dark:!text-purple-300">
                              <Zap className="h-2.5 w-2.5" />
                              {q.level}
                            </span>
                          )}
                          {q.co && (
                            <span className="ui-badge-code !inline-flex !items-center !gap-1 !rounded-full">
                              <Target className="h-2.5 w-2.5" />
                              {q.co}
                            </span>
                          )}
                          {q.unit && (
                            <span className="ui-badge-neutral !inline-flex !items-center !gap-1 !rounded-full !bg-blue-50 !text-blue-700 !border-blue-200 dark:!bg-blue-950/40 dark:!text-blue-300">
                              <BookOpen className="h-2.5 w-2.5" />
                              {q.unit}
                            </span>
                          )}
                          <span className="ui-badge-neutral !rounded-full">
                            {q.marks || 2} M
                          </span>
                          <span
                            className={`!rounded-full ${
                              (q.status || "").toLowerCase() === "approved"
                                ? "ui-badge-success"
                                : "ui-badge-warning"
                            }`}
                          >
                            {(q.status || "").toLowerCase() === "approved" ? "Approved" : "Draft"}
                          </span>
                        </div>

                        {/* Question Text */}
                        {(q.question || q.text || "").includes("<") ? (
                          <div
                            onClick={() => toggleSelect(q.id)}
                            className="rich-text-content block text-xs sm:text-sm font-bold text-slate-900 dark:text-white cursor-pointer hover:text-[#2E24F6] transition-colors leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: q.question || q.text }}
                          />
                        ) : (
                          <p
                            onClick={() => toggleSelect(q.id)}
                            className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white cursor-pointer hover:text-[#2E24F6] transition-colors leading-relaxed"
                          >
                            {q.question || q.text}
                          </p>
                        )}

                        {/* Collapsible preview toggle */}
                        <div className="mt-2.5 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => togglePreview(q.id)}
                            className="flex items-center gap-1 text-[11px] font-bold text-[#2E24F6] hover:underline dark:text-indigo-400 cursor-pointer"
                          >
                            <span>{isExpanded ? "Hide Preview" : "Preview Options & Rationale"}</span>
                            <ChevronDown
                              className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSelect(q.id)}
                            className={`text-xs font-bold cursor-pointer ${isSelected ? "text-rose-600 hover:underline" : "text-[#2E24F6] hover:underline"}`}
                          >
                            {isSelected ? "Remove from Set" : "+ Select"}
                          </button>
                        </div>

                        {/* Expanded Preview Details */}
                        {isExpanded && (
                          <div className="ui-subcard mt-3 !bg-[#f9faff] !p-3.5 text-xs dark:!bg-slate-900/60 space-y-2.5">
                            {/* Options */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {(q.options || []).map((opt: any, oIdx: number) => {
                                const isCorrect = opt.isCorrect === true || opt.is_correct === true;
                                const key = opt.key || (oIdx === 0 ? "A" : oIdx === 1 ? "B" : oIdx === 2 ? "C" : "D");
                                return (
                                  <div
                                    key={oIdx}
                                    className={`flex items-center gap-2 rounded-lg p-2.5 text-xs ${
                                      isCorrect
                                        ? "border border-emerald-400 bg-emerald-50 font-bold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                                        : "border border-[#DDE3FA] bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
                                    }`}
                                  >
                                    <span
                                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-black ${
                                        isCorrect ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                                      }`}
                                    >
                                      {key}
                                    </span>
                                    {(opt.text || opt.option || "").includes("<") ? (
                                      <div
                                        className="rich-text-content flex-1 leading-snug"
                                        dangerouslySetInnerHTML={{ __html: opt.text || opt.option }}
                                      />
                                    ) : (
                                      <span className="flex-1 leading-snug">{opt.text || opt.option}</span>
                                    )}
                                    {isCorrect && <Check className="h-3 w-3 text-emerald-600 shrink-0" />}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Rationale */}
                            {q.explanation && (
                              <div className="flex items-start gap-2 rounded-lg border border-indigo-200/80 bg-[#EEF2FF]/60 p-2.5 text-[11px] text-indigo-950 dark:border-indigo-900/50 dark:bg-indigo-950/20 dark:text-indigo-200">
                                <Sparkles className="h-3.5 w-3.5 text-[#2E24F6] shrink-0 mt-0.5" />
                                <div className="flex-1">
                                  <strong>Rationale: </strong>
                                  {(q.explanation || "").includes("<") ? (
                                    <span
                                      className="rich-text-content inline"
                                      dangerouslySetInnerHTML={{ __html: q.explanation }}
                                    />
                                  ) : (
                                    <span>{q.explanation}</span>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Row 4: Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE3FA] pt-3 dark:border-slate-800">
              <span className="ui-muted-text !text-xs">
                Showing {(safeCurrentPage - 1) * pageSize + 1}–
                {Math.min(safeCurrentPage * pageSize, filteredQuestions.length)} of {filteredQuestions.length} questions
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeCurrentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="ui-btn-secondary-sm !px-2 !py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {Array.from({ length: totalPages }).map((_, i) => {
                  const pNum = i + 1;
                  if (
                    pNum === 1 ||
                    pNum === totalPages ||
                    (pNum >= safeCurrentPage - 1 && pNum <= safeCurrentPage + 1)
                  ) {
                    return (
                      <button
                        key={pNum}
                        type="button"
                        onClick={() => setCurrentPage(pNum)}
                        className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-bold transition cursor-pointer ${
                          safeCurrentPage === pNum
                            ? "btn-bg text-white shadow-xs"
                            : "border border-[#DDE3FA] bg-white text-slate-700 hover:bg-[#EEF2FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {pNum}
                      </button>
                    );
                  }
                  if (pNum === safeCurrentPage - 2 || pNum === safeCurrentPage + 2) {
                    return (
                      <span key={pNum} className="text-xs text-slate-400 px-1">
                        ...
                      </span>
                    );
                  }
                  return null;
                })}

                <button
                  type="button"
                  disabled={safeCurrentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="ui-btn-secondary-sm !px-2 !py-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="ui-modal-footer !mt-0 !justify-between bg-[#f9faff] px-6 py-4 dark:bg-slate-800/40">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
            {selectedIds.length > 0 ? (
              <span className="text-[#2E24F6] dark:text-indigo-400 font-bold">
                ✓ Ready to create set with {selectedIds.length} questions ({totalMarks} marks)
              </span>
            ) : (
              <span>Select at least 1 question to enable creation</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isSubmitting || selectedIds.length === 0 || !setName.trim()}
              onClick={handleCreate}
              className="ui-btn-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isSubmitting ? "Creating Set..." : `Create Question Set (${selectedIds.length})`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateQuestionSetModal;
