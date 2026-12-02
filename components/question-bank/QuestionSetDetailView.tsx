import React, { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Layers,
  Sparkles,
  Zap,
  Target,
  ChevronDown,
  Check,
  Edit3,
  Eye,
  Trash2,
  FileCheck2,
  Plus,
} from "lucide-react";
import { QuestionSetItem } from "./QuestionSetsList";

interface QuestionSetDetailViewProps {
  set: QuestionSetItem;
  questions: any[];
  onBack: () => void;
  onEditQuestion: (question: any) => void;
  onViewQuestion: (question: any) => void;
  onRemoveQuestionFromSet?: (questionId: string) => void;
  onEditSetName?: (set: QuestionSetItem) => void;
  onOpenAddQuestions?: () => void;
  onDeleteSet?: (setId: string) => void;
}

export const QuestionSetDetailView: React.FC<QuestionSetDetailViewProps> = ({
  set,
  questions = [],
  onBack,
  onEditQuestion,
  onViewQuestion,
  onRemoveQuestionFromSet,
  onEditSetName,
  onOpenAddQuestions,
  onDeleteSet,
}) => {
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleExpandAll = () => {
    if (expandedIds.length === questions.length) {
      setExpandedIds([]);
    } else {
      setExpandedIds(questions.map((q) => q.id));
    }
  };

  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 2), 0);

  return (
    <div className="space-y-4">
      {/* Top Navigation & Set Banner (ui-card-compact) */}
      <div className="ui-card-compact">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <button
              type="button"
              onClick={onBack}
              className="ui-btn-icon mt-0.5 cursor-pointer"
              title="Back to Question Sets"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="ui-badge-success">
                  {questions.length} {questions.length === 1 ? "Question" : "Questions"}
                </span>

                <span className="ui-badge-code">
                  {totalMarks} Marks Total
                </span>
              </div>

              <div className="flex items-center gap-2">
                <h2 className="section-ti">
                  {set.name || set.title || "Question Set"}
                </h2>
                {onEditSetName && (
                  <button
                    type="button"
                    onClick={() => onEditSetName(set)}
                    className="ui-btn-icon-edit cursor-pointer"
                    title="Rename Question Set"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {set.description && (
                <p className="section-mini-cap mt-1 max-w-2xl">
                  {set.description}
                </p>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {onOpenAddQuestions && (
              <button
                type="button"
                onClick={onOpenAddQuestions}
                className="ui-btn-primary cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Questions</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleExpandAll}
              className="ui-btn-secondary cursor-pointer"
            >
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expandedIds.length === questions.length && questions.length > 0 ? "rotate-180" : ""}`} />
              <span>{expandedIds.length === questions.length && questions.length > 0 ? "Collapse All" : "Expand All"}</span>
            </button>

            {onDeleteSet && (
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Are you sure you want to delete the question set "${set.name || set.title}"?`)) {
                    onDeleteSet(set.id);
                  }
                }}
                className="ui-btn-icon-danger cursor-pointer"
                title="Delete Question Set"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Questions List wrapped in ui-card */}
      <div className="ui-card space-y-4">
        <div className="ui-card-header">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <FileCheck2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="section-ti">
                Assigned Questions in &ldquo;{set.name || set.title || "Set"}&rdquo;
              </h3>
              <p className="section-mini-cap">
                Click any question or &ldquo;View Options &amp; Rationale&rdquo; to inspect choices, answer key, and explanation.
              </p>
            </div>
          </div>
          <span className="ui-badge-code">
            {questions.length} {questions.length === 1 ? "Question" : "Questions"} • {totalMarks} Marks
          </span>
        </div>

        {questions.length === 0 ? (
          <div className="ui-empty-state">
            <FileCheck2 className="h-10 w-10 text-slate-300 mb-3" />
            <h3 className="section-ti">
              No questions linked to this set
            </h3>
            <p className="section-mini-cap mt-1 max-w-sm">
              Questions might have been deleted or not yet assigned.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q, idx) => {
              const isExpanded = expandedIds.includes(q.id);
              const isApproved = (q.status || "").toLowerCase() === "approved";
              const options: any[] = q.options || [];

              return (
                <div
                  key={q.id}
                  className="ui-subcard !p-4 sm:!p-5 transition-all duration-200 hover:border-indigo-300 hover:shadow-md"
                >
                  {/* Collapsed / Summary Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Question Number in set */}
                      <span className="flex h-7 w-7 items-center justify-center rounded-xl btn-bg text-xs font-black text-white shadow-2xs">
                        #{idx + 1}
                      </span>

                      {/* Question Code */}
                      <span className="ui-badge-code font-mono">
                        {q.code || q.question_code}
                      </span>

                      {/* Knowledge Level */}
                      {q.level && (
                        <span className="ui-badge-purple">
                          <Zap className="h-3 w-3" />
                          {q.level}
                        </span>
                      )}

                      {/* Course Outcome */}
                      {q.co && (
                        <span className="ui-badge-code">
                          <Target className="h-3 w-3 mr-1" />
                          {q.co}
                        </span>
                      )}

                      {/* Unit */}
                      {q.unit && (
                        <span className="ui-badge-info">
                          <BookOpen className="h-3 w-3 shrink-0" />
                          <span>{q.unit}</span>
                        </span>
                      )}

                      {/* Subunit / Topic if available */}
                      {q.topic && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 border border-slate-200/70 dark:bg-slate-800 dark:text-slate-300">
                          <span>{q.topic}</span>
                          {q.subtopic && (
                            <>
                              <span className="text-slate-400">›</span>
                              <span className="text-slate-600 dark:text-slate-400">{q.subtopic}</span>
                            </>
                          )}
                        </span>
                      )}

                      {/* Marks */}
                      <span className="ui-badge-code">
                        {q.marks || 2} Marks
                      </span>
                    </div>

                    {/* Right: Status & Dropdown toggle button */}
                    <div className="flex items-center gap-2.5">
                      <span className={isApproved ? "ui-badge-success" : "ui-badge-warning"}>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            isApproved ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                          }`}
                        />
                        {isApproved ? "Approved" : "Draft"}
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleExpand(q.id)}
                        className={isExpanded ? "ui-btn-primary-sm cursor-pointer" : "ui-btn-secondary-sm cursor-pointer"}
                      >
                        <span>{isExpanded ? "Hide Details" : "View Options & Rationale"}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform duration-200 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Question Statement */}
                  <div className="mt-3.5 cursor-pointer" onClick={() => toggleExpand(q.id)}>
                    {(q.question || q.text || "").includes("<") ? (
                      <div
                        className="rich-text-content block text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed hover:text-[#1D0EFF] transition-colors"
                        dangerouslySetInnerHTML={{ __html: q.question || q.text }}
                      />
                    ) : (
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed hover:text-[#1D0EFF] transition-colors">
                        {q.question || q.text}
                      </h3>
                    )}
                  </div>

                  {/* Expanded Options, Explanation, Actions */}
                  {isExpanded && (
                    <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800 space-y-4">
                      {/* Options Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {options.map((opt: any, oIdx: number) => {
                          const isCorrect = opt.isCorrect === true || opt.is_correct === true;
                          const key = opt.key || (oIdx === 0 ? "A" : oIdx === 1 ? "B" : oIdx === 2 ? "C" : "D");

                          return (
                            <div
                              key={oIdx}
                              className={`flex items-center gap-3.5 rounded-xl p-3.5 transition-all ${
                                isCorrect
                                  ? "border-2 border-emerald-500 bg-gradient-to-r from-emerald-50 to-teal-50/50 shadow-xs dark:from-emerald-950/40 dark:to-teal-950/20"
                                  : "border border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-800/30"
                              }`}
                            >
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${
                                  isCorrect
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                }`}
                              >
                                {key}
                              </span>
                              {(opt.text || opt.option || "").includes("<") ? (
                                <div
                                  className={`rich-text-content flex-1 text-xs sm:text-sm ${
                                    isCorrect
                                      ? "font-bold text-emerald-950 dark:text-emerald-100"
                                      : "font-medium text-slate-700 dark:text-slate-300"
                                  }`}
                                  dangerouslySetInnerHTML={{ __html: opt.text || opt.option }}
                                />
                              ) : (
                                <span
                                  className={`flex-1 text-xs sm:text-sm ${
                                    isCorrect
                                      ? "font-bold text-emerald-950 dark:text-emerald-100"
                                      : "font-medium text-slate-700 dark:text-slate-300"
                                  }`}
                                >
                                  {opt.text || opt.option}
                                </span>
                              )}
                              {isCorrect && (
                                <span className="ui-badge-success shrink-0">
                                  <Check className="h-3 w-3 stroke-[3]" />
                                  <span>Correct</span>
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Explanation */}
                      {q.explanation && (
                        <div className="flex items-start gap-3 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-sky-50/40 to-white p-4 dark:border-indigo-900/40 dark:bg-indigo-950/20">
                          <div className="ui-icon-badge !h-7 !w-7 rounded-lg bg-[#D9DDFF] text-[#2E24F6] shrink-0">
                            <Sparkles className="h-3.5 w-3.5" />
                          </div>
                          <div className="space-y-0.5 flex-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D0EFF] dark:text-indigo-300 block">
                              Explanation &amp; Rationale
                            </span>
                            {(q.explanation || "").includes("<") ? (
                              <div
                                className="rich-text-content text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed font-normal"
                                dangerouslySetInnerHTML={{ __html: q.explanation }}
                              />
                            ) : (
                              <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                                {q.explanation}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Action Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEditQuestion(q)}
                            className="ui-btn-secondary-sm cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>Edit Question</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onViewQuestion(q)}
                            className="ui-btn-secondary-sm cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View Details</span>
                          </button>
                        </div>

                        {onRemoveQuestionFromSet && (
                          <button
                            type="button"
                            onClick={() => onRemoveQuestionFromSet(q.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove from Set</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuestionSetDetailView;
