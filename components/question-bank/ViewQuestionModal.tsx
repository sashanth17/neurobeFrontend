import React, { useEffect } from "react";
import { X, Check, SquarePen, Eye, Sparkles, BookOpen, Target, Zap } from "lucide-react";
import { renderMathInHtml } from "@/components/common-components/katexLoader";

export interface ViewQuestionData {
  id: string | number;
  code?: string;
  status?: string;
  aiVersion?: string;
  unit?: string;
  topic?: string;
  subtopic?: string;
  co?: string;
  level?: string;
  questionType?: string;
  marks?: string | number;
  difficulty?: string;
  question?: string;
  text?: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer?: string; // "A" | "B" | "C" | "D"
  explanation?: string;
  course?: string;
  approvedBy?: string;
  approvedDate?: string;
}

interface ViewQuestionModalProps {
  open: boolean;
  onClose: () => void;
  question: ViewQuestionData | null;
  onCreateDraft?: () => void;
}

const getCleanQuestionTitle = (raw: string, maxLen = 85) => {
  if (!raw) return "Question Details";
  const text = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "Question Statement & Formula";
  return text.length > maxLen ? `${text.slice(0, maxLen)}...` : text;
};

const OPTION_KEYS = ["A", "B", "C", "D"] as const;

const OptionCell = ({
  letter,
  text,
  isCorrect,
}: {
  letter: string;
  text: string;
  isCorrect: boolean;
}) => (
  <div
    className={`flex items-center gap-3 rounded-xl border p-3.5 transition-all ${
      isCorrect
        ? "border-2 border-emerald-500 bg-gradient-to-r from-emerald-50 to-teal-50/50 shadow-xs dark:border-emerald-500 dark:from-emerald-950/40 dark:to-teal-950/20"
        : "border-[#DDE3FA] bg-[#f9faff] dark:border-slate-800 dark:bg-slate-800/40"
    }`}
  >
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${
        isCorrect
          ? "bg-emerald-600 text-white shadow-xs"
          : "border border-[#DDE3FA] bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
      }`}
    >
      {letter}
    </span>
    <span
      className={`rich-text-content katex-rendered flex-1 text-xs sm:text-sm leading-snug ${
        isCorrect ? "font-bold text-emerald-950 dark:text-emerald-100" : "font-medium text-slate-700 dark:text-slate-300"
      }`}
      dangerouslySetInnerHTML={{ __html: renderMathInHtml(text || "") }}
    />
    {isCorrect && (
      <span className="!inline-flex !items-center !gap-1 rounded-full border border-emerald-600 bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold !text-white shadow-xs shrink-0">
        <Check className="h-3 w-3 stroke-[3] !text-white" />
        <span className="!text-white">Correct</span>
      </span>
    )}
  </div>
);

const ViewQuestionModal: React.FC<ViewQuestionModalProps> = ({
  open,
  onClose,
  question,
  onCreateDraft,
}) => {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open || !question) return null;

  const questionHtml = question.question || question.text || "";
  const isApproved = (question.status || "").toLowerCase() === "approved";

  const options: Record<string, string | undefined> = {
    A: question.optionA,
    B: question.optionB,
    C: question.optionC,
    D: question.optionD,
  };

  return (
    <div className="ui-modal-backdrop animate-in fade-in duration-200">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DDE3FA] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Sticky Modal Header */}
        <div className="ui-modal-header shrink-0 !mb-0 border-b border-[#DDE3FA] bg-[#f9faff] px-6 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="ui-icon-badge !h-10 !w-10 shrink-0 rounded-xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
              <Eye className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="section-ti !text-base">Question Details</h2>
                <span className="ui-table-code">
                  {question.code || question.id}
                </span>
                {isApproved && (
                  <span className="ui-badge-success !inline-flex !items-center !gap-1 !rounded-full">
                    <Check className="h-3 w-3" /> Approved
                  </span>
                )}
                {question.aiVersion && (
                  <span className="ui-badge-neutral !rounded-full">
                    {question.aiVersion}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-[#2E24F6] dark:text-indigo-400">
                {question.unit}
                {question.topic && (
                  <>
                    {" "}
                    › <span>{question.topic}</span>
                  </>
                )}
                {question.subtopic && (
                  <>
                    {" "}
                    › <span>{question.subtopic}</span>
                  </>
                )}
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

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto bg-[#F8F9FD] p-6 space-y-4 dark:bg-slate-950/50">
          {/* Summary & Meta Badges */}
          <div className="ui-card !p-4 space-y-3">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
              {getCleanQuestionTitle(questionHtml)}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {question.co && (
                <span className="ui-badge-code !inline-flex !items-center !gap-1 !rounded-full">
                  <Target className="h-3 w-3" />
                  Outcome: {question.co}
                </span>
              )}
              {question.level && (
                <span className="ui-badge-code !inline-flex !items-center !gap-1 !rounded-full !bg-purple-50 !text-purple-700 !border-purple-200 dark:!bg-purple-950/40 dark:!text-purple-300">
                  <Zap className="h-3 w-3" />
                  Level: {question.level}
                </span>
              )}
              {question.questionType && (
                <span className="ui-badge-info !rounded-full">
                  {question.questionType}
                </span>
              )}
              {question.marks && (
                <span className="ui-badge-neutral !rounded-full">
                  {question.marks} Marks
                </span>
              )}
              {question.difficulty && (
                <span
                  className={`!rounded-full ${
                    question.difficulty.toLowerCase() === "easy"
                      ? "ui-badge-success"
                      : question.difficulty.toLowerCase() === "hard"
                      ? "ui-badge-danger"
                      : "ui-badge-warning"
                  }`}
                >
                  Difficulty: {question.difficulty}
                </span>
              )}
            </div>
          </div>

          {/* Question Statement */}
          <div className="ui-card !p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="ui-icon-badge !h-6 !w-6 rounded-md bg-[#D9DDFF] text-[#2E24F6]">
                <BookOpen className="h-3.5 w-3.5" />
              </span>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Question Statement
              </p>
            </div>
            <div className="ui-subcard !bg-[#f9faff] !p-4 text-sm font-semibold text-slate-900 dark:!bg-slate-800/70 dark:text-slate-100">
              <div
                className="rich-text-content katex-rendered leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderMathInHtml(questionHtml) }}
              />
            </div>
          </div>

          {/* Answer Options */}
          {(question.optionA ||
            question.optionB ||
            question.optionC ||
            question.optionD) && (
            <div className="ui-card !p-4 space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Answer Options & Key
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {OPTION_KEYS.map((key) =>
                  options[key] ? (
                    <OptionCell
                      key={key}
                      letter={key}
                      text={options[key]!}
                      isCorrect={question.correctAnswer === key}
                    />
                  ) : null
                )}
              </div>
            </div>
          )}

          {/* Explanation */}
          {question.explanation && (
            <div className="ui-card !p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="ui-icon-badge !h-6 !w-6 rounded-md bg-[#D9DDFF] text-[#2E24F6]">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2E24F6] dark:text-indigo-400">
                  Solution & Explanation
                </p>
              </div>
              <div className="ui-subcard !border-[#DDE3FA] !bg-[#EEF2FF]/55 !p-4 text-sm text-slate-800 dark:!border-indigo-900/50 dark:!bg-indigo-950/20 dark:text-slate-200">
                <div
                  className="rich-text-content katex-rendered leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: renderMathInHtml(question.explanation || "") }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Fixed Modal Footer */}
        <div className="ui-modal-footer !mt-0 !justify-between shrink-0 bg-[#f9faff] px-6 py-4 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            {question.course && (
              <span>
                Course:{" "}
                <strong className="font-bold text-slate-800 dark:text-slate-200">
                  {question.course}
                </strong>
              </span>
            )}
            {question.approvedBy && (
              <span>
                Approved by:{" "}
                <strong className="font-bold text-slate-800 dark:text-slate-200">
                  {question.approvedBy} {question.approvedDate}
                </strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {onCreateDraft && (
              <button
                type="button"
                onClick={onCreateDraft}
                className="ui-btn-secondary"
              >
                <SquarePen className="h-4 w-4" />
                <span>Create New Draft Version</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-primary"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ViewQuestionModal;
