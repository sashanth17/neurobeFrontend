import React from "react";
import {
  Layers,
  Plus,
  BookOpen,
  Calendar,
  ChevronRight,
  Trash2,
  FileCheck2,
  Sparkles,
  Edit3,
} from "lucide-react";

export interface QuestionSetItem {
  id: string;
  name: string;
  title?: string;
  description?: string;
  unit_number?: number;
  question_ids?: string[];
  questions?: any[];
  total_marks?: number;
  created_at?: string;
}

interface QuestionSetsListProps {
  sets: QuestionSetItem[];
  loading?: boolean;
  onOpenSet: (set: QuestionSetItem) => void;
  onCreateNew: () => void;
  onDeleteSet: (setId: string) => void;
  onEditSet?: (set: QuestionSetItem) => void;
}

export const QuestionSetsList: React.FC<QuestionSetsListProps> = ({
  sets = [],
  loading = false,
  onOpenSet,
  onCreateNew,
  onDeleteSet,
  onEditSet,
}) => {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent mb-3" />
        <p className="text-xs font-bold text-slate-500">Loading course question sets...</p>
      </div>
    );
  }

  if (sets.length === 0) {
    return (
      <div className="ui-card">
        <div className="ui-empty-state">
          <div className="ui-icon-badge !h-14 !w-14 rounded-2xl bg-[#D9DDFF] text-[#2E24F6] mb-4">
            <Layers className="h-7 w-7" />
          </div>
          <h3 className="section-ti">
            No MCQ Question Sets Created Yet
          </h3>
          <p className="section-mini-cap mt-1.5 max-w-md">
            MCQ Question Sets group curated questions together for quizzes, MCQ assessments, or unit-wise practice tests.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="ui-btn-primary mt-5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create First MCQ Question Set</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="ui-card space-y-4">
      <div className="ui-card-header">
        <div className="flex items-center gap-2.5">
          <div className="ui-icon-badge">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h3 className="section-ti">
              Curated Course MCQ Question Sets
            </h3>
            <p className="section-mini-cap">
              Select an MCQ question set to review assigned questions, add items, or attach to MCQ tests.
            </p>
          </div>
        </div>
        <span className="ui-badge-code">
          {sets.length} {sets.length === 1 ? "Set" : "Sets"}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {sets.map((set) => {
          const qCount = Array.isArray(set.question_ids)
            ? set.question_ids.length
            : Array.isArray(set.questions)
            ? set.questions.length
            : 0;

          const dateStr = set.created_at
            ? new Date(set.created_at).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : "Active";

          return (
            <div
              key={set.id}
              onClick={() => onOpenSet(set)}
              className="ui-subcard group flex flex-col justify-between cursor-pointer transition-all duration-200 hover:border-indigo-300 hover:shadow-md hover:ring-2 hover:ring-indigo-500/15"
            >
              <div className="space-y-2.5">
                {/* Card Header Pills */}
                <div className="flex items-center justify-between gap-2">
                  <span className="ui-badge-purple uppercase">
                    <Layers className="h-3 w-3" />
                    <span>Question Set</span>
                  </span>

                  <span className="ui-badge-code">
                    {dateStr}
                  </span>
                </div>

                {/* Set Title */}
                <h4 className="card-ti font-bold text-slate-900 dark:text-white line-clamp-1 group-hover:text-[#1D0EFF] transition-colors">
                  {set.name || set.title || "Untitled Question Set"}
                </h4>

                {/* Description */}
                {set.description && (
                  <p className="ui-body-text !text-xs text-slate-600 line-clamp-2 dark:text-slate-400">
                    {set.description}
                  </p>
                )}

                {/* Metrics Box */}
                <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-50/90 p-3 text-xs dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Questions
                    </span>
                    <span className="text-sm font-black text-slate-900 dark:text-white mt-0.5 block">
                      {qCount} {qCount === 1 ? "Question" : "Questions"}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Total Marks
                    </span>
                    <span className="text-sm font-black text-[#1D0EFF] dark:text-indigo-400 mt-0.5 block">
                      {set.total_marks || qCount * 2} Marks
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenSet(set);
                  }}
                  className="ui-btn-primary-sm cursor-pointer"
                >
                  <span>Open &amp; View</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                <div className="flex items-center gap-1.5">
                  {onEditSet && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditSet(set);
                      }}
                      className="ui-btn-icon-edit cursor-pointer"
                      title="Edit / Rename Question Set"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm(`Are you sure you want to delete the question set "${set.name}"?`)) {
                        onDeleteSet(set.id);
                      }
                    }}
                    className="ui-btn-icon-danger !p-1.5 cursor-pointer"
                    title="Delete Question Set"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default QuestionSetsList;
