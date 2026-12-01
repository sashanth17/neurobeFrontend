import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  AlertCircle,
  Loader2,
  BookOpen,
  Check,
} from "lucide-react";
import { CandidateQuestion, SyllabusTopicItem } from "@/types/cia-test.types";
import CKEditorField from "@/components/FormFields/CKEditorField.component";
import LatexFormulaModal from "@/components/common-components/LatexFormulaModal";
import { renderMathInHtml } from "@/components/common-components/katexLoader";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface ManualQuestionModalProps {
  isOpen: boolean;
  questionToEdit?: CandidateQuestion | null;
  defaultMarks?: number | null;
  courseId?: string | number;
  availableCos?: string[];
  syllabusTopics?: SyllabusTopicItem[];
  onClose: () => void;
  onSave: (payload: any) => Promise<boolean>;
}

const isHtmlEmpty = (html: string) => {
  if (!html) return true;
  const stripped = html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();
  if (!stripped && !/<img\s/i.test(html)) return true;
  return false;
};

export const ManualQuestionModal: React.FC<ManualQuestionModalProps> = ({
  isOpen,
  questionToEdit,
  defaultMarks,
  syllabusTopics = [],
  onClose,
  onSave,
}) => {
  const [totalMarks, setTotalMarks] = useState<number>(defaultMarks || 10);
  const [bloomLevel, setBloomLevel] = useState<string>("K3");
  const [selectedUnit, setSelectedUnit] = useState<string>("");
  const [topicName, setTopicName] = useState<string>("");
  const [questionText, setQuestionText] = useState<string>("");

  // Group syllabus topics by Unit
  const unitsMap = useMemo(() => {
    return syllabusTopics.reduce((acc, t) => {
      const unitKey = t.unit_title || (t.unit_number ? `Unit ${t.unit_number}` : "General Topics");
      if (!acc[unitKey]) acc[unitKey] = [];
      acc[unitKey].push(t);
      return acc;
    }, {} as Record<string, SyllabusTopicItem[]>);
  }, [syllabusTopics]);

  // Preview state
  const [questionPreview, setQuestionPreview] = useState(false);

  // LaTeX Formula Modal State
  const [formulaModalState, setFormulaModalState] = useState<{
    open: boolean;
    target: string;
    targetLabel: string;
    initialFormula?: string;
  }>({
    open: false,
    target: "questionText",
    targetLabel: "Question Text",
    initialFormula: "",
  });

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Sync state if editing
  useEffect(() => {
    if (questionToEdit) {
      setQuestionText(questionToEdit.question_text || "");
      setTotalMarks(questionToEdit.max_marks || defaultMarks || 10);
      setBloomLevel(questionToEdit.knowledge_level || questionToEdit.bloom_level || "K3");
      const existingTopic =
        (questionToEdit as any).primary_topic_name ||
        questionToEdit.topic_names?.[0] ||
        "";
      setTopicName(existingTopic);
      if (existingTopic && syllabusTopics.length > 0) {
        const matched = syllabusTopics.find((t) => t.topic_name === existingTopic);
        if (matched) {
          const uKey = matched.unit_title || (matched.unit_number ? `Unit ${matched.unit_number}` : "");
          if (uKey) setSelectedUnit(uKey);
        }
      }
    } else {
      setQuestionText("");
      setTotalMarks(defaultMarks || 10);
      setBloomLevel("K3");
      setTopicName("");
      setSelectedUnit("");
    }
    setQuestionPreview(false);
    setErrorBanner(null);
  }, [questionToEdit, isOpen, defaultMarks, syllabusTopics]);

  const handleOpenFormula = (target: string, label: string) => {
    const currentText = questionText;
    const match = currentText.match(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);
    const lastFormula = match ? match[match.length - 1] : "";

    setFormulaModalState({
      open: true,
      target,
      targetLabel: label,
      initialFormula: lastFormula,
    });
  };

  const appendFormulaToHtml = (html: string, formula: string): string => {
    if (!html) return `<p>${formula}</p>`;
    const trimmed = html.trim();
    if (trimmed.endsWith("</p>")) {
      return trimmed.replace(/<\/p>$/, ` ${formula}</p>`);
    }
    return `${trimmed}<p>${formula}</p>`;
  };

  const handleFormulaInserted = (latexFormula: string) => {
    setQuestionText((prev) => appendFormulaToHtml(prev, latexFormula));
    setQuestionPreview(true);
  };

  if (!isOpen) return null;

  // Validation
  const validateForm = (): boolean => {
    setErrorBanner(null);

    if (totalMarks <= 0) {
      setErrorBanner("Total marks must be greater than zero.");
      return false;
    }

    if (isHtmlEmpty(questionText)) {
      setErrorBanner("Please enter the question text.");
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload: any = {
        question_text: questionText,
        max_marks: Number(totalMarks),
        bloom_level: bloomLevel,
        knowledge_level: bloomLevel,
        primary_topic_name: topicName.trim() || undefined,
        topic_names: topicName.trim() ? [topicName.trim()] : [],
        question_type: "direct",
      };

      const success = await onSave(payload);
      if (success) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ui-modal-backdrop overflow-y-auto" onClick={onClose}>
      <div
        className="ui-card max-h-[92vh] w-full max-w-3xl overflow-y-auto shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="ui-card-header mb-4 pb-3">
          <div>
            <h2 className="section-ti">
              {questionToEdit ? "Edit Candidate Question" : "Author New Question"}
            </h2>
            <p className="section-mini-cap">
              Formulate a direct candidate question aligned with syllabus topics and Bloom&apos;s Taxonomy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn-icon"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Error Alert */}
        {errorBanner && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorBanner}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Syllabus Topic Selector (Hierarchical: Unit -> Topic) */}
          <div className="ui-subcard space-y-2.5 bg-[#f9faff] p-3.5 dark:bg-slate-900/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="ui-label flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-tabicon" />
                <span>Syllabus Topic (Optional)</span>
              </label>
              {topicName && (
                <button
                  type="button"
                  onClick={() => setTopicName("")}
                  className="ui-btn-ghost !text-rose-600 hover:!bg-rose-50"
                >
                  Clear Selection
                </button>
              )}
            </div>

            {/* Currently Selected Topic Banner */}
            {topicName ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-[#EEF2FF] px-3 py-2 text-xs font-bold text-color2 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                <div className="flex items-center gap-2 min-w-0">
                  <Check className="h-4 w-4 shrink-0 text-color2 dark:text-indigo-400" />
                  <span className="truncate">
                    {selectedUnit ? <span className="mr-1 font-medium opacity-75">{selectedUnit} →</span> : null}
                    {topicName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTopicName("")}
                  className="ui-btn-icon !p-1"
                  title="Remove topic"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <p className="section-mini-cap !text-[11px]">
                Click a unit below to view and select from its specific syllabus topics.
              </p>
            )}

            {/* Step 1: Unit List */}
            {Object.keys(unitsMap).length > 0 ? (
              <div className="space-y-1.5 pt-1">
                <span className="ui-muted-text block !text-[10px] font-bold uppercase tracking-wider">
                  Step 1: Choose Unit
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(unitsMap).map(([unitKey, topics]) => {
                    const isUnitActive = selectedUnit === unitKey;
                    const hasSelectedTopic = topics.some((t) => t.topic_name === topicName);
                    return (
                      <button
                        type="button"
                        key={unitKey}
                        onClick={() => setSelectedUnit(isUnitActive ? "" : unitKey)}
                        className={`ui-tab-pill-2 ${
                          isUnitActive
                            ? "ui-tab-pill-2-active"
                            : hasSelectedTopic
                            ? "border border-indigo-300 bg-[#EEF2FF] text-[#2E24F6] dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                            : "ui-tab-pill-2-idle !bg-white dark:!bg-slate-800"
                        }`}
                      >
                        <span>{unitKey}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                            isUnitActive
                              ? "bg-white/20 !text-white"
                              : "bg-slate-100 !text-slate-600 dark:bg-slate-700 dark:!text-slate-300"
                          }`}
                        >
                          {topics.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {/* Step 2: Topics of the Clicked Unit */}
            {selectedUnit && unitsMap[selectedUnit] && (
              <div className="space-y-1.5 border-t border-slate-200/80 pt-2 dark:border-slate-700/80">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="ui-muted-text !text-[10px] font-bold uppercase tracking-wider">
                    Step 2: Select Topic from {selectedUnit}
                  </span>
                  <span className="ui-badge-code !px-1.5 !py-0 !text-[10px]">
                    {unitsMap[selectedUnit].length} Topics Available
                  </span>
                </div>
                <div className="max-h-44 space-y-1 overflow-y-auto pr-1 scrollbar-thin">
                  {unitsMap[selectedUnit].map((t) => {
                    const isSelected = topicName === t.topic_name;
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setTopicName(isSelected ? "" : t.topic_name)}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-all ${
                          isSelected
                            ? "ui-tab-pill-2-active font-bold"
                            : "border border-slate-200/70 bg-white font-medium text-slate-800 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        }`}
                      >
                        <span>{t.topic_name}</span>
                        {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Marks and Bloom's Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="ui-label block">
                Total Marks *
              </label>
              <input
                type="number"
                min="1"
                max="50"
                value={totalMarks}
                onChange={(e) => setTotalMarks(Number(e.target.value))}
                className="ui-input font-bold !text-color2 dark:!text-indigo-300"
              />
            </div>

            <div>
              <label className="ui-label block">
                Bloom&apos;s Level *
              </label>
              <StyledSelect
                value={bloomLevel}
                onChange={(e) => setBloomLevel(e.target.value)}
                className="ui-select mt-1 w-full !rounded-xl"
              >
                <option value="K1">K1 - Remember</option>
                <option value="K2">K2 - Understand</option>
                <option value="K3">K3 - Apply</option>
                <option value="K4">K4 - Analyze</option>
                <option value="K5">K5 - Evaluate</option>
                <option value="K6">K6 - Create</option>
              </StyledSelect>
            </div>
          </div>

          {/* Question Text Field with CKEditor */}
          <div>
            <CKEditorField
              title="Question Text *"
              placeholder="Enter complete question statement..."
              value={questionText}
              onChange={(val) => setQuestionText(val)}
              required
              minHeight="140px"
              badgeLabel="CKEditor"
              showImageUploadButton={true}
              showMathFormulaButton={true}
              onFormulaClick={() => handleOpenFormula("questionText", "Question Text")}
              showPreviewButton={true}
              isPreviewOpen={questionPreview}
              onTogglePreview={() => setQuestionPreview((prev) => !prev)}
              previewHtml={renderMathInHtml(questionText)}
              helperText="Supports rich text formatting, bullet points, numbered lists, blockquotes, tables, images, and LaTeX math formulas ($...$ or $$...$$)."
            />
          </div>

          {/* Form Actions */}
          <div className="ui-modal-footer">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary"
            >
              <span>Cancel</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="ui-btn-primary"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{questionToEdit ? "Update Question" : "Add to Candidate Pool"}</span>
              )}
            </button>
          </div>
        </form>

        <LatexFormulaModal
          open={formulaModalState.open}
          onClose={() => setFormulaModalState((prev) => ({ ...prev, open: false }))}
          onInsert={handleFormulaInserted}
          initialFormula={formulaModalState.initialFormula}
          targetLabel={formulaModalState.targetLabel}
        />
      </div>
    </div>
  );
};

export default ManualQuestionModal;
