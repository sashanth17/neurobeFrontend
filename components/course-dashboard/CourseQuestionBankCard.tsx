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
      <div className="ui-card flex flex-col">
        <div className="ui-card-header mb-4">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Layers />
            </div>
            <h3 className="section-ti">
              Question Bank Summary
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5">
              <button
                type="button"
                onClick={() => setTab("cia")}
                className={`ui-tab-pill cursor-pointer !px-3 !py-1 !text-xs ${
                  tab === "cia" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <span>CIA Questions</span>
              </button>
              <button
                type="button"
                onClick={() => setTab("mcq")}
                className={`ui-tab-pill cursor-pointer !px-3 !py-1 !text-xs ${
                  tab === "mcq" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <span>MCQ Questions</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="ui-btn-secondary-sm cursor-pointer inline-flex items-center gap-1"
            >
              <span>View Bank</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            <div className="stat-card stat-card-indigo !min-h-[76px] !py-3 !px-3.5 flex-col !items-start !gap-1">
              <p className="stat-value">{active.total_questions || 0}</p>
              <p className="stat-label">Total Questions</p>
            </div>
            <div className="stat-card stat-card-cyan !min-h-[76px] !py-3 !px-3.5 flex-col !items-start !gap-1">
              <p className="stat-value">{active.total_marks || 0}</p>
              <p className="stat-label">Total Marks</p>
            </div>
            {K_CODES.map((k) => {
              const st = active.by_knowledge_level?.[k] || { questions: 0, marks: 0 };
              return (
                <div
                  key={k}
                  className="ui-subcard flex flex-col justify-center"
                >
                  <div className="ui-muted-text font-bold">{k}</div>
                  <div className="text-base font-bold text-color1 dark:text-slate-100">
                    {st.questions} Qs
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {st.marks} Marks
                  </div>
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
