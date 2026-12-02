import React from "react";
import {
  Sparkles,
  Zap,
  Target,
  BookOpen,
  ChevronDown,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  Archive,
  Trash2,
  Plus,
  FileCheck2,
  X,
} from "lucide-react";
import { MCQQuestion, normalizeMCQ } from "./types";
import { renderMathInHtml } from "@/components/common-components/katexLoader";

interface QuestionReviewPoolProps {
  currentQuestions: MCQQuestion[];
  displayedQuestions: MCQQuestion[];
  selectedBannerFilter: string;
  onSelectBannerFilter: (filter: any) => void;
  recentQuestionIds: string[];
  expandedQuestionIds: string[];
  onToggleExpandOne: (id: string) => void;
  onToggleExpandAll: () => void;
  onToggleApprove?: (id: string) => void;
  onToggleArchive?: (id: string) => void;
  onEditQuestion?: (q: MCQQuestion) => void;
  onViewQuestion?: (q: MCQQuestion) => void;
  onDeleteQuestion?: (id: string) => void;
  onApproveAll?: () => void;
  onCreateQuestionSet?: () => void;
  onAuthorManually?: () => void;
  onGenerateAI?: () => void;
  isGeneratingAI?: boolean;
}

export const QuestionReviewPool: React.FC<QuestionReviewPoolProps> = ({
  currentQuestions,
  displayedQuestions,
  selectedBannerFilter,
  onSelectBannerFilter,
  recentQuestionIds,
  expandedQuestionIds,
  onToggleExpandOne,
  onToggleExpandAll,
  onToggleApprove,
  onToggleArchive,
  onEditQuestion,
  onViewQuestion,
  onDeleteQuestion,
  onApproveAll,
  onCreateQuestionSet,
  onAuthorManually,
  onGenerateAI,
  isGeneratingAI,
}) => {
  const isAllExpanded =
    (expandedQuestionIds || []).length === displayedQuestions.length && displayedQuestions.length > 0;

  return (
    <div id="questions-section" className="space-y-4">
      {/* Sleek Toolbar */}
      <div className="ui-card-header !mb-0 border-b border-[#DDE3FA] pb-3.5 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="ui-icon-badge !h-8 !w-8 rounded-lg bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="section-ti !text-sm sm:!text-base">
              Question Studio & Review Pool
            </h3>
            <span className="ui-badge-code !rounded-full">
              {displayedQuestions.length} Questions
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Recent vs All Quick Toggle */}
          <div className="ui-tab-bar-in !p-1">
            <button
              type="button"
              onClick={() => onSelectBannerFilter("recent")}
              className={`ui-tab-pill !px-3 !py-1 !text-xs ${
                selectedBannerFilter === "recent" ? "ui-tab-pill-active" : "ui-tab-pill-inactive"
              }`}
            >
              ⚡ Recent ({recentQuestionIds?.length > 0 ? recentQuestionIds.length : Math.min(10, currentQuestions.length)})
            </button>
            <button
              type="button"
              onClick={() => onSelectBannerFilter("all")}
              className={`ui-tab-pill !px-3 !py-1 !text-xs ${
                selectedBannerFilter === "all" ? "ui-tab-pill-active" : "ui-tab-pill-inactive"
              }`}
            >
              📚 All ({currentQuestions.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleExpandAll}
            className="ui-btn-secondary-sm"
          >
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isAllExpanded ? "rotate-180" : ""}`} />
            <span>{isAllExpanded ? "Collapse" : "Expand All"}</span>
          </button>

          {selectedBannerFilter !== "recent" && selectedBannerFilter !== "all" && (
            <button
              type="button"
              onClick={() => onSelectBannerFilter("all")}
              className="ui-badge-warning !inline-flex !items-center !gap-1 !px-2.5 !py-1 cursor-pointer"
            >
              <span>Reset ({selectedBannerFilter})</span>
              <X className="h-3 w-3" />
            </button>
          )}

          {onGenerateAI && (
            <button
              type="button"
              onClick={onGenerateAI}
              className="ui-btn-primary-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Generate with AI</span>
            </button>
          )}

          {onAuthorManually && (
            <button
              type="button"
              onClick={onAuthorManually}
              className="ui-btn-secondary-sm"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Author Manual</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCreateQuestionSet}
            className="ui-btn-secondary-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Set</span>
          </button>

          <button
            type="button"
            onClick={onApproveAll}
            className="ui-badge-success !inline-flex !items-center !gap-1 !rounded-lg !px-3 !py-1.5 !text-xs !font-bold cursor-pointer hover:opacity-90"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Approve All</span>
          </button>
        </div>
      </div>

      {displayedQuestions.length === 0 ? (
        <div className="ui-empty-state">
          <FileCheck2 className="mb-2 h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            No questions found matching "{selectedBannerFilter}".
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {onGenerateAI && (
              <button
                type="button"
                onClick={onGenerateAI}
                className="ui-btn-primary-sm"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Generate Questions using AI</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectBannerFilter("all")}
              className="ui-btn-secondary-sm"
            >
              Show All Course Questions ({currentQuestions.length})
            </button>
            {onAuthorManually && (
              <button
                type="button"
                onClick={onAuthorManually}
                className="ui-btn-secondary-sm"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Author Manually</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedQuestions.map((q, idx) => {
            const question = normalizeMCQ(q, idx);
            const isApproved = (question.status || "").toLowerCase() === "approved";
            const isArchived = (question.status || "").toLowerCase() === "archived";
            const isDraft =
              (question.status || "").toLowerCase() === "draft" ||
              (question.status || "").toLowerCase() === "drafted";
            const isExpanded = (expandedQuestionIds || []).includes(question.id);

            return (
              <div
                key={question.id}
                className={`ui-subcard group relative overflow-hidden !p-0 transition-all hover:shadow-sm ${
                  isArchived ? "!border-purple-300 !bg-purple-50/20 dark:!border-purple-800/80 dark:!bg-purple-950/10" : ""
                }`}
              >
                {/* Left vertical accent bar */}
                <div
                  className={`absolute left-0 top-0 bottom-0 w-1 transition-colors ${
                    isApproved ? "bg-emerald-500" : isArchived ? "bg-purple-600" : "bg-amber-500"
                  }`}
                />

                {/* Summary Header */}
                <div className="p-4 pl-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE3FA]/70 pb-3 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Question Number */}
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-black text-white shadow-xs dark:bg-slate-100 dark:text-slate-900">
                        #{idx + 1}
                      </span>

                      {/* Question Code */}
                      <span className="ui-table-code">
                        {question.code}
                      </span>

                      {/* Knowledge Level */}
                      <span className="ui-badge-code !inline-flex !items-center !gap-1.5 !bg-purple-50 !text-purple-700 !border-purple-200 dark:!bg-purple-950/40 dark:!text-purple-300">
                        <Zap className="h-3 w-3 text-purple-500" />
                        {question.level}
                      </span>

                      {/* Course Outcome */}
                      <span className="ui-badge-code !inline-flex !items-center !gap-1.5">
                        <Target className="h-3 w-3 text-[#2E24F6]" />
                        {question.co}
                      </span>

                      {/* Unit Name */}
                      <span className="ui-badge-neutral !inline-flex !items-center !gap-1.5 !bg-blue-50 !text-blue-700 !border-blue-200 dark:!bg-blue-950/40 dark:!text-blue-300">
                        <BookOpen className="h-3 w-3 shrink-0 text-blue-500" />
                        <span>{question.unit}</span>
                      </span>

                      {/* Subunit / Topic Name */}
                      {question.topic && (
                        <span className="ui-badge-neutral !inline-flex !items-center !gap-1">
                          <span>{question.topic}</span>
                          {question.subtopic && (
                            <>
                              <span className="text-slate-400">›</span>
                              <span className="text-slate-600 dark:text-slate-400">{question.subtopic}</span>
                            </>
                          )}
                        </span>
                      )}

                      {/* Marks */}
                      <span className="ui-badge-neutral">
                        {question.marks} {Number(question.marks) === 1 ? "Mark" : "Marks"}
                      </span>

                      {/* Difficulty with color dot */}
                      <span
                        className={`!inline-flex !items-center !gap-1.5 ${
                          (question.difficulty || "").toLowerCase() === "easy"
                            ? "ui-badge-success"
                            : (question.difficulty || "").toLowerCase() === "hard"
                            ? "ui-badge-danger"
                            : "ui-badge-warning"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            (question.difficulty || "").toLowerCase() === "easy"
                              ? "bg-emerald-500"
                              : (question.difficulty || "").toLowerCase() === "hard"
                              ? "bg-rose-500"
                              : "bg-amber-500"
                          }`}
                        />
                        {question.difficulty}
                      </span>
                    </div>

                    {/* Right: Status badge & Dropdown chevron toggle button */}
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`!inline-flex !items-center !gap-1.5 !rounded-full ${
                          isApproved
                            ? "ui-badge-success"
                            : isArchived
                            ? "ui-badge-code !bg-purple-100 !text-purple-800 !border-purple-300"
                            : isDraft
                            ? "ui-badge-warning"
                            : "ui-badge-code"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isApproved
                              ? "bg-emerald-500 animate-pulse"
                              : isArchived
                              ? "bg-purple-600"
                              : isDraft
                              ? "bg-amber-500"
                              : "bg-[#2E24F6]"
                          }`}
                        />
                        {isApproved
                          ? "Approved"
                          : isArchived
                          ? "Archived"
                          : isDraft
                          ? "Drafted"
                          : "Need Review"}
                      </span>

                      <button
                        type="button"
                        onClick={() => onToggleExpandOne(question.id)}
                        className={isExpanded ? "ui-btn-primary-sm" : "ui-btn-secondary-sm"}
                      >
                        <span>{isExpanded ? "Hide Details" : "View Options & Rationale"}</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Question Statement */}
                  <div className="mt-3.5 cursor-pointer" onClick={() => onToggleExpandOne(question.id)}>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed tracking-tight hover:text-[#2E24F6] transition-colors">
                      <span
                        className="rich-text-content katex-rendered block"
                        dangerouslySetInnerHTML={{
                          __html: renderMathInHtml(question.question || question.text || ""),
                        }}
                      />
                    </h3>
                  </div>

                  {/* Expanded Dropdown Content */}
                  {isExpanded && (
                    <div className="mt-4 border-t border-[#DDE3FA]/70 pt-4 dark:border-slate-800">
                      {/* Options Grid */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {question.options.map((opt) => (
                          <div
                            key={opt.key}
                            className={`relative flex items-center gap-3 rounded-xl p-3 transition-all duration-150 ${
                              opt.isCorrect
                                ? "border-2 border-emerald-500 bg-gradient-to-r from-emerald-50 to-teal-50/50 shadow-xs dark:from-emerald-950/40 dark:to-teal-950/20 dark:border-emerald-500"
                                : "border border-[#DDE3FA] bg-[#f9faff] hover:border-[#8472FF]/50 dark:border-slate-800 dark:bg-slate-800/30"
                            }`}
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black transition-colors ${
                                opt.isCorrect
                                ? "bg-emerald-600 text-white shadow-xs"
                                : "border border-[#DDE3FA] bg-white text-slate-700 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              }`}
                            >
                              {opt.key}
                            </span>
                            <span
                              className={`rich-text-content katex-rendered flex-1 text-xs sm:text-sm leading-snug ${
                                opt.isCorrect
                                  ? "font-bold text-emerald-950 dark:text-emerald-100"
                                  : "font-medium text-slate-700 dark:text-slate-300"
                              }`}
                              dangerouslySetInnerHTML={{ __html: renderMathInHtml(opt.text || "") }}
                            />
                            {opt.isCorrect && (
                              <span className="!inline-flex !items-center !gap-1 rounded-full border border-emerald-600 bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold !text-white shadow-xs shrink-0">
                                <Check className="h-3 w-3 stroke-[3] !text-white" />
                                <span className="!text-white">Correct</span>
                              </span>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Explanation & Rationale */}
                      {question.explanation && (
                        <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#DDE3FA] bg-[#EEF2FF]/60 p-4 dark:border-indigo-900/40 dark:bg-indigo-950/20">
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-900/50 dark:text-indigo-300">
                            <Sparkles className="h-3.5 w-3.5" />
                          </div>
                          <div className="space-y-0.5 flex-1">
                            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#2E24F6] dark:text-indigo-300">
                              Explanation & Rationale
                            </span>
                            <div
                              className="rich-text-content katex-rendered text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed font-normal"
                              dangerouslySetInnerHTML={{
                                __html: renderMathInHtml(question.explanation || ""),
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Action Footer */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE3FA]/70 pt-3.5 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleApprove?.(question.id)}
                            className={
                              isApproved
                                ? "ui-btn-secondary-sm !border-amber-300 !bg-amber-50 !text-amber-700"
                                : "ui-btn-secondary-sm !border-emerald-300 !bg-emerald-50 !text-emerald-700"
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isApproved ? "Move to Draft" : "Approve to Bank"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditQuestion?.(question)}
                            className="ui-btn-secondary-sm"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit Question</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onViewQuestion?.(question)}
                            className="ui-btn-secondary-sm"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View Details</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleArchive?.(question.id)}
                            className={`ui-btn-secondary-sm ${
                              isArchived
                                ? "!bg-purple-600 !text-white !border-purple-600"
                                : "!border-purple-300 !bg-purple-50 !text-purple-700"
                            }`}
                          >
                            <Archive className="h-3.5 w-3.5" />
                            <span>{isArchived ? "Unarchive" : "Archive Question"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteQuestion?.(question.id)}
                            className="ui-btn-icon-danger cursor-pointer"
                            title="Delete Question"
                            aria-label="Delete Question"
                          >
                            <Trash2 className="h-4 w-4 text-rose-600" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {currentQuestions.length === 0 && !isGeneratingAI && (
        <div className="ui-empty-state mt-4">
          <div className="ui-icon-badge mb-3 !h-12 !w-12 rounded-2xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/40">
            <Sparkles className="h-6 w-6" />
          </div>
          <h4 className="section-ti !text-sm">No questions generated yet</h4>
          <p className="ui-muted-text mt-1 max-w-xs !text-xs">
            Select your topics and configure the Bloom's matrix above, then click{" "}
            <strong>Generate Questions Now</strong>.
          </p>
        </div>
      )}
    </div>
  );
};

export default QuestionReviewPool;
