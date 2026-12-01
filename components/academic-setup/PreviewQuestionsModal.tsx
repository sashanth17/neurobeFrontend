import React, { useEffect } from "react";
import { X, Check, HelpCircle, BookOpen, Sparkles } from "lucide-react";

interface OptionItem {
  key?: string;
  text?: string;
  option_key?: string;
  option_text?: string;
  is_correct?: boolean;
}

interface QuestionItem {
  id?: string | number;
  questionNumber?: number;
  question_code?: string;
  code?: string;
  text?: string;
  question?: string;
  options?: OptionItem[];
  explanation?: string;
  knowledge_level?: string;
  level?: string;
  difficulty?: string;
  marks?: number | string;
  unit_number?: number;
  unit?: string;
  topic?: string;
}

export interface PreviewQuestionsModalProps {
  open: boolean;
  onClose: () => void;
  testTitle?: string;
  testCode?: string;
  unitLabel?: string;
  questionSetName?: string;
  questions?: QuestionItem[];
}

export const PreviewQuestionsModal: React.FC<PreviewQuestionsModalProps> = ({
  open,
  onClose,
  testTitle,
  testCode,
  unitLabel,
  questionSetName,
  questions = [],
}) => {
  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="ui-modal-backdrop animate-fadeIn">
      {/* Backdrop */}
      <div
        className="absolute inset-0"
        onClick={onClose}
      />

      {/* Modal Dialog Box */}
      <div className="relative w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden rounded-2xl border border-[#DDE3FA] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-slideUp">
        {/* Header */}
        <div className="ui-modal-header !mb-0 !gap-4 shrink-0 border-b border-[#DDE3FA] bg-[#f9faff] px-6 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="ui-icon-badge !h-10 !w-10 shrink-0 rounded-xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="section-ti !text-base truncate">
                  {testTitle || "Preview Test Questions"}
                </h3>
                <span className="ui-table-code">
                  {testCode || "MCQ TEST"}
                </span>
                {questionSetName && (
                  <span className="ui-badge-code !rounded-full">
                    Set: {questionSetName}
                  </span>
                )}
              </div>
              <p className="ui-muted-text !text-xs truncate">
                {unitLabel ? `${unitLabel} • ` : ""}{questions.length} Questions in this assessment
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-400 transition hover:bg-[#EEF2FF] hover:text-[#2E24F6] dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Questions Body */}
        <div className="flex-1 overflow-y-auto bg-[#F8F9FD] p-6 space-y-4 dark:bg-slate-950/50">
          {questions.length === 0 ? (
            <div className="ui-empty-state">
              <HelpCircle className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                No questions assigned to this test yet.
              </p>
              <p className="ui-muted-text mt-1 !text-xs">
                Select a Question Set or configure question pool in test settings.
              </p>
            </div>
          ) : (
            questions.map((q, idx) => {
              const qNum = q.questionNumber || idx + 1;
              const qText = q.text || q.question || "Question Text";
              const qLevel = q.knowledge_level || q.level || "K2";
              const qDiff = q.difficulty || "Medium";
              const qMarks = q.marks || 2;
              const qOptions = q.options || [];

              return (
                <div
                  key={q.id || idx}
                  className="ui-card !p-4 space-y-3"
                >
                  {/* Top badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDE3FA]/70 pb-2.5 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-900 text-xs font-black text-white dark:bg-slate-100 dark:text-slate-900">
                        {qNum}
                      </span>
                      {q.question_code && (
                        <span className="ui-table-code">
                          {q.question_code}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="ui-badge-code !rounded-full !bg-purple-50 !text-purple-700 !border-purple-200 dark:!bg-purple-950/40 dark:!text-purple-300">
                        {qLevel}
                      </span>
                      <span
                        className={`!rounded-full capitalize ${
                          qDiff.toLowerCase() === "easy"
                            ? "ui-badge-success"
                            : qDiff.toLowerCase() === "hard"
                            ? "ui-badge-danger"
                            : "ui-badge-warning"
                        }`}
                      >
                        {qDiff}
                      </span>
                      <span className="ui-badge-neutral !rounded-full">
                        {qMarks} Marks
                      </span>
                    </div>
                  </div>

                  {/* Question Text */}
                  {qText.includes("<") ? (
                    <div
                      className="rich-text-content block text-sm font-bold text-slate-900 dark:text-white leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: qText }}
                    />
                  ) : (
                    <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
                      {qText}
                    </p>
                  )}

                  {/* Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {qOptions.map((opt, oIdx) => {
                      const optKey = opt.key || opt.option_key || String.fromCharCode(65 + oIdx);
                      const optText = opt.text || opt.option_text || String(opt);
                      const isCorrect = Boolean(opt.is_correct);

                      return (
                        <div
                          key={oIdx}
                          className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors ${
                            isCorrect
                              ? "border-2 border-emerald-500 bg-gradient-to-r from-emerald-50 to-teal-50/50 text-emerald-950 font-semibold dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200"
                              : "border-[#DDE3FA] bg-[#f9faff] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-bold text-[11px] ${
                              isCorrect
                                ? "bg-emerald-600 !text-white"
                                : "border border-[#DDE3FA] bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {optKey}
                          </span>
                          {optText.includes("<") ? (
                            <div
                              className="rich-text-content flex-1 min-w-0 pt-0.5"
                              dangerouslySetInnerHTML={{ __html: optText }}
                            />
                          ) : (
                            <span className="flex-1 min-w-0 pt-0.5">{optText}</span>
                          )}
                          {isCorrect && (
                            <span className="!inline-flex !items-center !gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold !text-white shrink-0">
                              <Check className="h-3 w-3 stroke-[3] !text-white" />
                              <span className="!text-white">Correct</span>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation if present */}
                  {q.explanation && (
                    <div className="ui-subcard mt-2 flex items-start gap-2 !border-[#DDE3FA] !bg-[#EEF2FF]/60 !p-3 text-xs text-slate-800 dark:!border-indigo-900/50 dark:!bg-indigo-950/25 dark:text-indigo-200">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#2E24F6] mt-0.5" />
                      <div>
                        <span className="font-bold text-[#2E24F6] dark:text-indigo-300">Explanation: </span>
                        <span>{q.explanation}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="ui-modal-footer !mt-0 !justify-between shrink-0 bg-[#f9faff] px-6 py-4 dark:bg-slate-900">
          <span className="ui-badge-code !rounded-full !px-3 !py-1 !text-xs !font-bold">
            Total {questions.length} questions in this set
          </span>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn-primary"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
};

export default PreviewQuestionsModal;
