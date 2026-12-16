import React, { useEffect, useState } from "react";
import { ChevronRight, Layers, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";
import CourseQuestionBankModal from "@/components/academic-setup/CourseQuestionBankModal";

interface CourseQuestionBankCardProps {
  courseId: number | string;
}

const K_CODES = ["K1", "K2", "K3", "K4", "K5", "K6"];

export default function CourseQuestionBankCard({ courseId }: CourseQuestionBankCardProps) {
  const [tab, setTab] = useState<"cia" | "mcq">("cia");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    Models.course
      .analytics_question_bank(courseId)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch question bank analytics", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  const active = data?.[tab] || { total_questions: 0, total_marks: 0, by_knowledge_level: {} };

  return (
    <>
      <div className="ui-card !p-3.5 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#2E24F6]" />
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Question Bank Summary
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setTab("cia")}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                  tab === "cia" ? "bg-[#2E24F6] text-white" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                CIA Questions
              </button>
              <button
                type="button"
                onClick={() => setTab("mcq")}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                  tab === "mcq" ? "bg-[#6E33F9] text-white" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                MCQ Questions
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="ui-btn-secondary-sm cursor-pointer inline-flex items-center gap-1"
            >
              <span>View Bank</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-2.5">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Total Questions</div>
              <div className="text-base font-extrabold text-[#2E24F6] dark:text-indigo-400">
                {active.total_questions || 0}
              </div>
            </div>
            <div className="rounded-lg border border-cyan-200/80 dark:border-cyan-900 bg-cyan-50/50 dark:bg-cyan-950/30 p-2.5">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Total Marks</div>
              <div className="text-base font-extrabold text-cyan-700 dark:text-cyan-400">
                {active.total_marks || 0}
              </div>
            </div>
            {K_CODES.map((k) => {
              const st = active.by_knowledge_level?.[k] || { questions: 0, marks: 0 };
              return (
                <div
                  key={k}
                  className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5"
                >
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{k}</div>
                  <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                    {st.questions} Qs
                  </div>
                  <div className="text-[10px] text-slate-400">{st.marks} Marks</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <CourseQuestionBankModal
          courseId={courseId}
          isOpen={showModal}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  );
}
