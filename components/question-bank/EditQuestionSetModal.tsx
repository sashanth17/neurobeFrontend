import React, { useState, useEffect } from "react";
import { X, Edit3, Check, Layers } from "lucide-react";
import { QuestionSetItem } from "./QuestionSetsList";

interface EditQuestionSetModalProps {
  open: boolean;
  onClose: () => void;
  set: QuestionSetItem | null;
  onSave: (setId: string, newName: string) => Promise<void> | void;
}

export const EditQuestionSetModal: React.FC<EditQuestionSetModalProps> = ({
  open,
  onClose,
  set,
  onSave,
}) => {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (set) {
      setName(set.name || set.title || "");
      setError("");
    }
  }, [set]);

  if (!open || !set) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Question set name cannot be empty.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(set.id, trimmed);
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to update question set name.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ui-modal-backdrop animate-in fade-in duration-200">
      <div className="ui-modal relative w-full !max-w-md transition-all">
        {/* Header */}
        <div className="ui-modal-header !mb-0 border-b border-[#DDE3FA] pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="ui-icon-badge !h-10 !w-10 rounded-xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
              <Edit3 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="section-ti !text-base">
                Edit Question Set Name
              </h3>
              <p className="ui-muted-text !text-xs">
                Rename this curriculum assessment set.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-400 transition hover:bg-[#EEF2FF] hover:text-[#2E24F6] dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Question Set Title / Name
            </label>
            <div className="relative">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Unit 1 Practice Assessment"
                className="ui-input !h-10 !text-sm !font-semibold"
                autoFocus
              />
            </div>
            {error && <p className="mt-1.5 text-xs font-semibold text-rose-500">{error}</p>}
          </div>

          <div className="ui-subcard flex items-center gap-2.5 !bg-[#f9faff] !p-3 text-xs text-slate-600 dark:!bg-slate-800/60 dark:text-slate-400">
            <Layers className="h-4 w-4 shrink-0 text-[#2E24F6] dark:text-indigo-400" />
            <span>
              Contains <strong className="font-bold text-slate-900 dark:text-white">{set.question_ids?.length || set.questions?.length || 0} questions</strong>. Renaming will not affect the linked questions.
            </span>
          </div>

          {/* Footer Actions */}
          <div className="ui-modal-footer !mt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="ui-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="ui-btn-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>{saving ? "Saving..." : "Save Changes"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditQuestionSetModal;
