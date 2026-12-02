import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Sparkles,
  X,
  AlertCircle,
  Loader2,
  BookOpen,
  Check,
} from "lucide-react";
import { AiGenerationJobPayload, SyllabusTopicItem } from "@/types/cia-test.types";
import { isLimitExhaustion } from "@/utils/function.utils";
import { toast } from "react-toastify";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface AiGeneratorDrawerProps {
  isOpen: boolean;
  isGenerating: boolean;
  jobProgress: number;
  statusMessage: string;
  generationError: string | null;
  defaultMarks?: number | null;
  syllabusTopics?: SyllabusTopicItem[];
  topicsLoading?: boolean;
  onClose: () => void;
  onGenerate: (payload: AiGenerationJobPayload) => Promise<any>;
  onCancelGeneration?: () => Promise<any>;
  cancellingJob?: boolean;
}

export const AiGeneratorDrawer: React.FC<AiGeneratorDrawerProps> = ({
  isOpen,
  isGenerating,
  jobProgress,
  statusMessage,
  generationError,
  defaultMarks,
  syllabusTopics = [],
  topicsLoading = false,
  onClose,
  onGenerate,
  onCancelGeneration,
  cancellingJob = false,
}) => {
  const [selectedTopicIds, setSelectedTopicIds] = useState<number[]>([]);
  const [knowledgeLevel, setKnowledgeLevel] = useState<string>("K2");
  const [maxMarks, setMaxMarks] = useState<number>(defaultMarks || 10);
  const [numQuestions, setNumQuestions] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<string>("medium");
  const [customPrompt, setCustomPrompt] = useState<string>("");

  // Auto-select first topic when syllabusTopics loads (up to 3 max)
  useEffect(() => {
    if (syllabusTopics.length > 0 && selectedTopicIds.length === 0) {
      setSelectedTopicIds([syllabusTopics[0].id]);
    }
  }, [syllabusTopics, selectedTopicIds.length]);

  if (!isOpen) return null;

  const toggleTopic = (id: number) => {
    setSelectedTopicIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // Keep at least one selected
        return prev.filter((t) => t !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (selectedTopicIds.length === 0) {
      toast.warning("Please select at least 1 topic.");
      return;
    }

    const selectedTopicNames = selectedTopicIds
      .map((id) => syllabusTopics.find((t) => t.id === id)?.topic_name)
      .filter(Boolean) as string[];

    const payload: AiGenerationJobPayload = {
      topic_ids: selectedTopicIds,
      topic_names: selectedTopicNames,
      knowledge_level: knowledgeLevel,
      max_marks: Number(maxMarks),
      num_questions: Math.min(20, Math.max(1, Number(numQuestions) || 5)),
      difficulty,
      is_either_or: false,
      has_sub_questions: false,
      num_sub_questions: null,
      sub_question_marks: null,
      custom_instructions: customPrompt.trim() || null,
      bloom_level: knowledgeLevel,
      question_type: "direct",
    };

    try {
      await onGenerate(payload);
      // Close drawer once queued so user can freely interact with other screens in the UI
      onClose();
    } catch (err) {
      // Handled by hook error banner
    }
  };

  // Group topics by unit
  const unitsMap = syllabusTopics.reduce((acc, t) => {
    const unitKey = t.unit_title || `Unit ${t.unit_number || 1}`;
    if (!acc[unitKey]) acc[unitKey] = [];
    acc[unitKey].push(t);
    return acc;
  }, {} as Record<string, SyllabusTopicItem[]>);

  const drawerContent = (
    <div
      className="fixed inset-0 z-[60] flex items-stretch justify-end bg-black/50 p-0 backdrop-blur-sm overscroll-contain"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col justify-between overflow-y-auto overscroll-contain border-l border-[#eceffb] bg-[#f9faff] p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          {/* Header */}
          <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <div className="ui-icon-badge mt-0.5 shrink-0">
                <Sparkles />
              </div>
              <div className="min-w-0">
                <h2 className="section-ti">
                  AI Question Generator Studio
                </h2>
                <p className="section-mini-cap">
                  Async AI synthesis powered by syllabus topics &amp; Bloom&apos;s Taxonomy.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="ui-btn-icon shrink-0"
              title="Close"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Background Async Progress Indicator */}
          {isGenerating && (
            <div className="ui-subcard mb-5 space-y-2.5 border-indigo-200 bg-[#EEF2FF]/70 p-4 dark:border-indigo-800 dark:bg-indigo-950/40">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="section-ti-sec flex items-center gap-2 !text-xs">
                  <Loader2 className="h-4 w-4 animate-spin text-color2" />
                  <span>{statusMessage || "AI is synthesizing questions..."}</span>
                </span>
                <span className="ui-badge-code">{jobProgress}%</span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-800">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${jobProgress}%`,
                    background: "linear-gradient(90deg, #1D0EFF 0%, #6E33F9 100%)",
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p className="ui-muted-text !text-[11px]">
                  Generation is non-blocking. You can close this drawer and continue working.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {onCancelGeneration && (
                    <button
                      type="button"
                      onClick={onCancelGeneration}
                      disabled={cancellingJob}
                      className="ui-btn-secondary-sm !border-rose-200 hover:!bg-rose-50 dark:!border-rose-800"
                    >
                      <span className="!text-rose-600 dark:!text-rose-400">
                        {cancellingJob ? "Cancelling..." : "Cancel Job"}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="ui-btn-primary-sm"
                  >
                    <span>Continue in Background</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {generationError && !isGenerating && (
            <div
              className={`mb-5 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                isLimitExhaustion(generationError)
                  ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                  : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
              }`}
            >
              <AlertCircle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  isLimitExhaustion(generationError) ? "text-amber-600 dark:text-amber-400" : "text-rose-600"
                }`}
              />
              <div>
                <strong className="font-bold">
                  {isLimitExhaustion(generationError) ? "Generation Limit Exhausted: " : "Generation Failed: "}
                </strong>
                <span>{generationError}</span>
                {isLimitExhaustion(generationError) && (
                  <p className="mt-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    Solution: Ask your admin to request for more generations.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Syllabus Topic Selector */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="ui-label flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-tabicon" />
                  <span>Syllabus Topics *</span>
                </label>
                <span className="ui-badge-code">
                  {selectedTopicIds.length} Selected
                </span>
              </div>
              <p className="section-mini-cap mb-2 !text-[11px]">
                Select your desired syllabus topics. AI will intelligently select 1 to 3 balanced topics for synthesis.
              </p>

              {topicsLoading ? (
                <div className="no-content-text py-4 text-center">Loading syllabus topics...</div>
              ) : syllabusTopics.length === 0 ? (
                <div className="ui-subcard text-xs text-slate-500">
                  <span>Using default syllabus units (Topic #1).</span>
                </div>
              ) : (
                <div className="ui-subcard max-h-52 space-y-2.5 overflow-y-auto bg-[#f9faff] p-3 dark:bg-slate-900 scrollbar-thin">
                  {Object.entries(unitsMap).map(([unitTitle, topics]) => {
                    const unitTopicIds = topics.map((t) => t.id);
                    const isAllUnitSelected = unitTopicIds.length > 0 && unitTopicIds.every((id) => selectedTopicIds.includes(id));

                    const toggleSelectAllUnit = () => {
                      if (isAllUnitSelected) {
                        setSelectedTopicIds((prev) => {
                          const remaining = prev.filter((id) => !unitTopicIds.includes(id));
                          return remaining.length > 0 ? remaining : prev;
                        });
                      } else {
                        setSelectedTopicIds((prev) => Array.from(new Set([...prev, ...unitTopicIds])));
                      }
                    };

                    return (
                      <div key={unitTitle} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="section-mini-cap !text-[10px] font-bold uppercase tracking-wider">
                            {unitTitle}
                          </span>
                          <button
                            type="button"
                            onClick={toggleSelectAllUnit}
                            className="ui-btn-ghost !py-0.5 !text-[10px]"
                          >
                            {isAllUnitSelected ? "Deselect Unit" : "Select Unit"}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {topics.map((t) => {
                            const isSelected = selectedTopicIds.includes(t.id);
                            return (
                              <button
                                type="button"
                                key={t.id}
                                onClick={() => toggleTopic(t.id)}
                                title={t.topic_name}
                                className={`ui-tab-pill-2 !px-2.5 !py-1 !text-[11px] ${
                                  isSelected
                                    ? "ui-tab-pill-2-active"
                                    : "ui-tab-pill-2-idle !bg-white dark:!bg-slate-800"
                                }`}
                              >
                                {isSelected && <Check className="h-3 w-3" />}
                                <span>{t.topic_name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Target Marks & Question Count Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="ui-label block">
                  Target Marks *
                </label>
                <StyledSelect
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(Number(e.target.value))}
                  disabled={isGenerating}
                  className="ui-select mt-1 w-full !rounded-xl"
                >
                  <option value="2">2 Marks (Short)</option>
                  <option value="4">4 Marks</option>
                  <option value="5">5 Marks</option>
                  <option value="8">8 Marks</option>
                  <option value="10">10 Marks (Analytical)</option>
                  <option value="12">12 Marks</option>
                  <option value="13">13 Marks</option>
                  <option value="15">15 Marks</option>
                  <option value="16">16 Marks (Comprehensive)</option>
                  <option value="20">20 Marks</option>
                </StyledSelect>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="ui-label">
                    Count *
                  </label>
                  <span className="ui-badge-code !px-1.5 !py-0 !text-[10px]">Max: 20</span>
                </div>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={numQuestions}
                  onChange={(e) =>
                    setNumQuestions(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                  }
                  disabled={isGenerating}
                  className="ui-input font-bold"
                />
              </div>
            </div>

            {/* Bloom's Level & Difficulty Row */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="ui-label block">
                  Bloom&apos;s Level *
                </label>
                <StyledSelect
                  value={knowledgeLevel}
                  onChange={(e) => setKnowledgeLevel(e.target.value)}
                  disabled={isGenerating}
                  className="ui-select mt-1 w-full !rounded-xl"
                >
                  <option value="K1">K1 — Remember</option>
                  <option value="K2">K2 — Understand</option>
                  <option value="K3">K3 — Apply</option>
                  <option value="K4">K4 — Analyze</option>
                  <option value="K5">K5 — Evaluate</option>
                  <option value="K6">K6 — Create</option>
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label block">
                  Difficulty Level
                </label>
                <StyledSelect
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  disabled={isGenerating}
                  className="ui-select mt-1 w-full !rounded-xl capitalize"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </StyledSelect>
              </div>
            </div>

            {/* Prompt Specific / Custom Instructions Field */}
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <label className="ui-label">
                  Prompt Specific (Optional)
                </label>
                <span className="ui-muted-text !text-[10px]">e.g. Include real-world scenario, numerical problem</span>
              </div>
              <textarea
                rows={2}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                disabled={isGenerating}
                placeholder="Add specific instructions or guidance for question generation..."
                className="ui-input resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {isGenerating ? (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="ui-btn-secondary flex-1"
                  >
                    <span>Access Other Screens</span>
                  </button>
                  {onCancelGeneration && (
                    <button
                      type="button"
                      onClick={onCancelGeneration}
                      disabled={cancellingJob}
                      className="ui-btn-secondary flex-1 !border-rose-200 hover:!bg-rose-50 dark:!border-rose-800"
                    >
                      <span className="!text-rose-600 dark:!text-rose-400">
                        {cancellingJob ? "Cancelling..." : "Cancel Generation"}
                      </span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="submit"
                  disabled={selectedTopicIds.length === 0}
                  className="ui-btn-primary w-full !py-2.5"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    Generate {numQuestions} Questions ({maxMarks}M each)
                  </span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="ui-muted-text mt-5 border-t border-slate-100 pt-3 !text-[11px] dark:border-slate-800">
          Generated candidate questions are placed in the pool and are ready to be mapped into question paper slots.
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(drawerContent, document.body)
    : drawerContent;
};

export default AiGeneratorDrawer;
