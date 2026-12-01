import React, { useState, useMemo } from "react";
import { X, Plus, Search, Check, Layers, Zap } from "lucide-react";
import { QuestionSetItem } from "./QuestionSetsList";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface AddQuestionsToSetModalProps {
  open: boolean;
  onClose: () => void;
  set: QuestionSetItem | null;
  availableQuestions: any[];
  onAddQuestions: (setId: string, questionIds: string[]) => Promise<void> | void;
}

export const AddQuestionsToSetModal: React.FC<AddQuestionsToSetModalProps> = ({
  open,
  onClose,
  set,
  availableQuestions = [],
  onAddQuestions,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [submitting, setSubmitting] = useState(false);

  // Existing question IDs in this set
  const existingSetQIds = useMemo(() => {
    if (!set) return new Set<string>();
    const qIds = Array.isArray(set.question_ids)
      ? set.question_ids
      : Array.isArray(set.questions)
      ? set.questions.map((q: any) => q.id || q)
      : [];
    return new Set<string>(qIds.map((id) => String(id)));
  }, [set]);

  // Questions available to add (not yet in set)
  const candidateQuestions = useMemo(() => {
    return availableQuestions.filter((q) => !existingSetQIds.has(String(q.id)));
  }, [availableQuestions, existingSetQIds]);

  // Filtered candidate questions based on search & tags
  const filteredCandidates = useMemo(() => {
    return candidateQuestions.filter((q) => {
      if (levelFilter !== "all" && (q.level || q.knowledge_level || "").toUpperCase() !== levelFilter.toUpperCase()) {
        return false;
      }
      if (
        difficultyFilter !== "all" &&
        (q.difficulty || "").toLowerCase() !== difficultyFilter.toLowerCase()
      ) {
        return false;
      }
      if (search) {
        const text = (q.question || q.text || "").toLowerCase();
        const code = (q.code || q.question_code || "").toLowerCase();
        const term = search.toLowerCase();
        if (!text.includes(term) && !code.includes(term)) return false;
      }
      return true;
    });
  }, [candidateQuestions, levelFilter, difficultyFilter, search]);

  if (!open || !set) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const selectAllFiltered = () => {
    const filteredIds = filteredCandidates.map((q) => String(q.id));
    const allSelected = filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleConfirm = async () => {
    if (selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      await onAddQuestions(set.id, selectedIds);
      setSelectedIds([]);
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ui-modal-backdrop animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative flex w-full max-w-4xl max-h-[88vh] flex-col overflow-hidden rounded-2xl border border-[#DDE3FA] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 transition-all">
        {/* Header */}
        <div className="ui-modal-header !mb-0 !gap-4 shrink-0 border-b border-[#DDE3FA] bg-[#f9faff] px-6 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="ui-icon-badge !h-10 !w-10 shrink-0 rounded-xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
              <Plus className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="section-ti !text-base truncate">
                Add Questions to "{set.name || set.title}"
              </h3>
              <p className="ui-muted-text !text-xs truncate">
                Pick approved or drafted questions from the question bank to append to this set.
              </p>
            </div>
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

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-[#DDE3FA] bg-white px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="ui-search-wrap flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question code or text..."
              className="ui-search-input !h-9 !pl-9 !text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StyledSelect
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5"
            >
              <option value="all">All Levels</option>
              <option value="K1">K1 Remember</option>
              <option value="K2">K2 Understand</option>
              <option value="K3">K3 Apply</option>
              <option value="K4">K4 Analyze</option>
            </StyledSelect>

            <StyledSelect
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </StyledSelect>

            <button
              type="button"
              onClick={selectAllFiltered}
              className="ui-btn-secondary-sm"
            >
              Toggle Page
            </button>
          </div>
        </div>

        {/* Questions Candidate List */}
        <div className="flex-1 overflow-y-auto bg-[#F8F9FD] p-5 space-y-2.5 dark:bg-slate-950/50">
          {filteredCandidates.length === 0 ? (
            <div className="ui-empty-state">
              <Layers className="mb-2 h-9 w-9 text-slate-300 dark:text-slate-600" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                No available questions to add
              </p>
              <p className="ui-muted-text mt-1 !text-xs">
                All questions in this course are either already in this set or match no filter.
              </p>
            </div>
          ) : (
            filteredCandidates.map((q, idx) => {
              const qId = String(q.id);
              const isSelected = selectedIds.includes(qId);
              const difficulty = (q.difficulty || "Medium").toLowerCase();
              return (
                <div
                  key={qId}
                  onClick={() => toggleSelect(qId)}
                  className={`ui-subcard flex items-start gap-3.5 !p-4 cursor-pointer transition-all ${
                    isSelected
                      ? "!border-2 !border-[#1D0EFF] !bg-[#EEF2FF]/45 shadow-xs dark:!border-indigo-500 dark:!bg-indigo-950/25"
                      : "hover:!border-[#8472FF]/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(qId);
                    }}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#1D0EFF] bg-[#1D0EFF] text-white"
                        : "border-slate-300 bg-white hover:border-[#2E24F6] dark:border-slate-700 dark:bg-slate-800"
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="ui-table-code">
                        {q.code || q.question_code || `#${idx + 1}`}
                      </span>
                      <span className="ui-badge-code !inline-flex !items-center !gap-1 !rounded-full !bg-purple-50 !text-purple-700 !border-purple-200 dark:!bg-purple-950/40 dark:!text-purple-300">
                        <Zap className="h-2.5 w-2.5" />
                        {q.level || q.knowledge_level || "K2"}
                      </span>
                      <span
                        className={`!rounded-full ${
                          difficulty === "easy"
                            ? "ui-badge-success"
                            : difficulty === "hard"
                            ? "ui-badge-danger"
                            : "ui-badge-warning"
                        }`}
                      >
                        {q.difficulty || "Medium"}
                      </span>
                      <span className="ui-badge-neutral !rounded-full">
                        {q.marks || "2"} Marks
                      </span>
                    </div>
                    {(q.question || q.text || "").includes("<") ? (
                      <div
                        className="rich-text-content block text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: q.question || q.text }}
                      />
                    ) : (
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                        {q.question || q.text}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="ui-modal-footer !mt-0 !justify-between shrink-0 bg-[#f9faff] px-6 py-4 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <span className="ui-badge-code !rounded-full !px-3 !py-1 !text-xs !font-bold">
              {selectedIds.length} Questions Selected
            </span>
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
              onClick={handleConfirm}
              disabled={selectedIds.length === 0 || submitting}
              className="ui-btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Check className="h-4 w-4" />
              <span>{submitting ? "Adding..." : `Add ${selectedIds.length} to Set`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddQuestionsToSetModal;
