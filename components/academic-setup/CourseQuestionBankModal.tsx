import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  X,
  Search,
  Layers,
  RefreshCw,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Sparkles,
  BookOpen,
} from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import FormattedMathText from "@/components/common-components/FormattedMathText";
import { getErrorMessage } from "@/utils/function.utils";

interface CourseQuestionBankModalProps {
  isOpen: boolean;
  courseId: number | string;
  initialTab?: "all" | "cia" | "mcq";
  onClose: () => void;
  onNavigateToTab?: (tab: string) => void;
}

interface CiaGeneratedQuestion {
  id: number;
  template_id?: number | null;
  template_name?: string | null;
  origin?: string | null;
  question_type?: string | null;
  max_marks?: number | null;
  co_level?: string | null;
  knowledge_level?: string | null;
  primary_topic_name?: string | null;
  topic_names?: string[] | null;
  group_tag?: string | null;
  question_text: string;
  diagram_url?: string | null;
  sub_questions?: any[] | null;
  either_or_content?: any | null;
  answer_guidelines?: string | null;
  status?: string | null;
  is_assigned?: boolean | null;
}

interface McqGeneratedQuestion {
  id: string;
  question_code?: string | null;
  text: string;
  options?: any[] | string | null;
  explanation?: string | null;
  knowledge_level?: string | null;
  difficulty?: string | null;
  unit_number?: number | null;
  unit_title?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  course_outcome?: string | null;
  marks?: number | null;
  status?: string | null;
}

interface QuestionBankPayload {
  course_id: number;
  course_code?: string;
  course_title?: string;
  cia_total: number;
  mcq_total: number;
  total_questions: number;
  cia_questions: CiaGeneratedQuestion[];
  mcq_questions: McqGeneratedQuestion[];
}

type UnifiedQuestionItem =
  | { kind: "cia"; key: string; data: CiaGeneratedQuestion }
  | { kind: "mcq"; key: string; data: McqGeneratedQuestion };

const parseOptions = (raw: any): Array<{ text: string; is_correct: boolean }> => {
  let list = raw;
  if (typeof raw === "string") {
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list.map((opt: any) => {
    if (typeof opt === "string") return { text: opt, is_correct: false };
    return {
      text: opt?.text || opt?.option_text || opt?.label || String(opt ?? ""),
      is_correct: Boolean(opt?.is_correct || opt?.correct || opt?.isCorrect),
    };
  });
};

export const CourseQuestionBankModal: React.FC<CourseQuestionBankModalProps> = ({
  isOpen,
  courseId,
  initialTab = "cia",
  onClose,
  onNavigateToTab,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<QuestionBankPayload | null>(null);

  const [sourceTab, setSourceTab] = useState<"all" | "cia" | "mcq">(initialTab);
  const [search, setSearch] = useState("");
  const [kFilter, setKFilter] = useState("ALL");
  const [coFilter, setCoFilter] = useState("ALL");
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      setSourceTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const fetchBank = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res: any = await Models.course.course_question_bank(courseId);
      setData(res);
    } catch (err: any) {
      setError(getErrorMessage(err, "Failed to load generated questions for this course"));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    if (isOpen && courseId) {
      fetchBank();
    }
  }, [isOpen, courseId, fetchBank]);

  const allItems = useMemo<UnifiedQuestionItem[]>(() => {
    const ciaItems: UnifiedQuestionItem[] = (data?.cia_questions || []).map((q) => ({
      kind: "cia",
      key: `cia-${q.id}`,
      data: q,
    }));
    const mcqItems: UnifiedQuestionItem[] = (data?.mcq_questions || []).map((q) => ({
      kind: "mcq",
      key: `mcq-${q.id}`,
      data: q,
    }));
    if (sourceTab === "cia") return ciaItems;
    if (sourceTab === "mcq") return mcqItems;
    return [...ciaItems, ...mcqItems];
  }, [data, sourceTab]);

  const availableCos = useMemo(() => {
    const set = new Set<string>();
    (data?.cia_questions || []).forEach((q) => {
      if (q.co_level) set.add(q.co_level.toUpperCase());
    });
    (data?.mcq_questions || []).forEach((q) => {
      if (q.course_outcome) set.add(q.course_outcome.toUpperCase());
    });
    return Array.from(set).sort();
  }, [data]);

  const filteredItems = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return allItems.filter((item) => {
      const kVal = (item.data.knowledge_level || "").toUpperCase();
      const coVal = (
        item.kind === "cia" ? item.data.co_level || "" : item.data.course_outcome || ""
      ).toUpperCase();

      if (kFilter !== "ALL" && kVal !== kFilter) return false;
      if (coFilter !== "ALL" && coVal !== coFilter) return false;

      if (qLower) {
        const text =
          item.kind === "cia"
            ? `${item.data.question_text} ${item.data.primary_topic_name || ""} ${item.data.template_name || ""}`
            : `${item.data.text} ${item.data.topic || ""} ${item.data.unit_title || ""} ${item.data.question_code || ""}`;
        if (!text.toLowerCase().includes(qLower)) return false;
      }
      return true;
    });
  }, [allItems, search, kFilter, coFilter]);

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!isOpen) return null;

  return (
    <div className="ui-modal-backdrop !p-3 sm:!p-6" onClick={onClose}>
      <div
        className="ui-modal-xl !h-[90vh] !w-[94vw] !max-w-[1440px] p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <div className="ui-icon-badge mt-0.5 shrink-0">
              <Layers />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="section-ti">Course Generated Question Bank</h3>
                {data?.course_code && <span className="ui-badge-code">{data.course_code}</span>}
              </div>
              <p className="section-mini-cap mt-0.5 truncate">
                {data?.course_title || "All CIA and MCQ questions generated for this course"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={fetchBank}
              disabled={loading}
              className="ui-btn-secondary-sm"
              title="Refresh Questions"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-icon"
              title="Close"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Source Tabs & Filters */}
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSourceTab("cia")}
                className={`ui-tab-pill-2 ${
                  sourceTab === "cia" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>CIA Questions ({data?.cia_total ?? 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceTab("mcq")}
                className={`ui-tab-pill-2 ${
                  sourceTab === "mcq" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>MCQ Questions ({data?.mcq_total ?? 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceTab("all")}
                className={`ui-tab-pill-2 ${
                  sourceTab === "all" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>All ({data?.total_questions ?? 0})</span>
              </button>
            </div>

            {onNavigateToTab && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateToTab(sourceTab === "mcq" ? "mcq_generation" : "cia");
                }}
                className="ui-btn-ghost text-xs"
              >
                <span>
                  {sourceTab === "mcq" ? "Go to 5. MCQ & Viva →" : "Go to 6. CIA Assessment →"}
                </span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="ui-search-wrap sm:col-span-6">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search question text, topic, or blueprint..."
                className="ui-search-input w-full"
              />
            </div>

            <div className="sm:col-span-3">
              <StyledSelect
                value={kFilter}
                onChange={(e) => setKFilter(e.target.value)}
                className="ui-select w-full"
              >
                <option value="ALL">All K-Levels</option>
                <option value="K1">K1 - Remembering</option>
                <option value="K2">K2 - Understanding</option>
                <option value="K3">K3 - Applying</option>
                <option value="K4">K4 - Analyzing</option>
                <option value="K5">K5 - Evaluating</option>
                <option value="K6">K6 - Creating</option>
              </StyledSelect>
            </div>

            <div className="sm:col-span-3">
              <StyledSelect
                value={coFilter}
                onChange={(e) => setCoFilter(e.target.value)}
                className="ui-select w-full"
              >
                <option value="ALL">All Course Outcomes</option>
                {availableCos.map((co) => (
                  <option key={co} value={co}>
                    {co}
                  </option>
                ))}
              </StyledSelect>
            </div>
          </div>
        </div>

        {/* Questions List */}
        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {loading ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2">
              <RefreshCw className="h-6 w-6 animate-spin text-tabicon" />
              <p className="ui-muted-text">Loading generated questions...</p>
            </div>
          ) : error ? (
            <div className="ui-card border-rose-200 bg-rose-50/70 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300">
              {error}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="ui-empty-state">
              <p className="no-content-text">No generated questions match the current filters.</p>
              <p className="section-mini-cap mt-1">
                Try clearing filters or generate questions from Section 5 (MCQ) or Section 6 (CIA Assessment).
              </p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isExpanded = Boolean(expandedKeys[item.key]);
              if (item.kind === "cia") {
                const q = item.data;
                const topicLabel =
                  q.primary_topic_name ||
                  (Array.isArray(q.topic_names) && q.topic_names.length > 0 ? q.topic_names[0] : null);
                const subQs = Array.isArray(q.sub_questions) ? q.sub_questions : [];

                return (
                  <div key={item.key} className="ui-subcard space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="ui-badge-code">#{idx + 1} • CIA</span>
                        {q.knowledge_level && (
                          <span className="ui-badge-purple">{q.knowledge_level}</span>
                        )}
                        {q.co_level && <span className="ui-badge-info">{q.co_level}</span>}
                        <span className="ui-badge-code">{q.max_marks ?? 0} Marks</span>
                        {q.template_name && (
                          <span className="ui-badge-warning">{q.template_name}</span>
                        )}
                      </div>
                      <span className="ui-muted-text text-[11px] capitalize">
                        {q.status || "candidate"}
                        {q.is_assigned ? " • Assigned" : ""}
                      </span>
                    </div>

                    <div className="ui-body-text text-sm font-medium text-slate-800 dark:text-slate-100">
                      <FormattedMathText text={q.question_text} asBlock />
                    </div>

                    {q.diagram_url && (
                      <div className="rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                        <img
                          src={q.diagram_url}
                          alt="Question diagram"
                          className="max-h-48 w-auto rounded object-contain"
                        />
                      </div>
                    )}

                    {subQs.length > 0 && (
                      <div className="space-y-1.5 rounded-lg border border-slate-200/80 bg-white/70 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900/50">
                        {subQs.map((sq: any, sIdx: number) => (
                          <div key={sIdx} className="flex items-start justify-between gap-2">
                            <span className="text-slate-700 dark:text-slate-200">
                              <strong>({sq.label || sIdx + 1})</strong>{" "}
                              <FormattedMathText text={sq.question_text || sq.text || ""} />
                            </span>
                            {sq.marks != null && (
                              <span className="ui-badge-code shrink-0">{sq.marks}M</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                      <span className="ui-muted-text">
                        {topicLabel ? `Topic: ${topicLabel}` : q.origin || "CIA Question Pool"}
                      </span>
                      {q.answer_guidelines && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(item.key)}
                          className="ui-btn-ghost !py-0.5 text-[11px]"
                        >
                          <span>{isExpanded ? "Hide Answer Key" : "Show Answer Key"}</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>

                    {isExpanded && q.answer_guidelines && (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 text-xs text-slate-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-slate-200">
                        <strong className="block text-emerald-700 dark:text-emerald-300">
                          Answer Guidelines:
                        </strong>
                        <FormattedMathText text={q.answer_guidelines} asBlock />
                      </div>
                    )}
                  </div>
                );
              }

              const m = item.data;
              const opts = parseOptions(m.options);

              return (
                <div key={item.key} className="ui-subcard space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="ui-badge-info">#{idx + 1} • MCQ</span>
                      {m.question_code && <span className="ui-badge-code">{m.question_code}</span>}
                      {m.knowledge_level && (
                        <span className="ui-badge-purple">{m.knowledge_level}</span>
                      )}
                      {m.course_outcome && <span className="ui-badge-code">{m.course_outcome}</span>}
                      <span className="ui-badge-code">{m.marks ?? 1} Marks</span>
                      {m.difficulty && (
                        <span className="ui-badge-warning capitalize">{m.difficulty}</span>
                      )}
                    </div>
                    <span className="ui-muted-text text-[11px] capitalize">
                      {m.status || "Draft"}
                    </span>
                  </div>

                  <div className="ui-body-text text-sm font-medium text-slate-800 dark:text-slate-100">
                    <FormattedMathText text={m.text} asBlock />
                  </div>

                  {opts.length > 0 && (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {opts.map((opt, oIdx) => (
                        <div
                          key={oIdx}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                            opt.is_correct
                              ? "border-emerald-300 bg-emerald-50/70 font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                              : "border-slate-200/80 bg-white/70 text-slate-700 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-300"
                          }`}
                        >
                          <span className="font-bold">{String.fromCharCode(65 + oIdx)}.</span>
                          <span className="flex-1">
                            <FormattedMathText text={opt.text} />
                          </span>
                          {opt.is_correct && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                    <span className="ui-muted-text">
                      {m.unit_number ? `Unit ${m.unit_number}` : ""}
                      {m.topic ? `${m.unit_number ? " • " : ""}${m.topic}` : ""}
                    </span>
                    {m.explanation && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(item.key)}
                        className="ui-btn-ghost !py-0.5 text-[11px]"
                      >
                        <span>{isExpanded ? "Hide Explanation" : "Show Explanation"}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>

                  {isExpanded && m.explanation && (
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-2.5 text-xs text-slate-700 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-slate-200">
                      <strong className="block text-indigo-700 dark:text-indigo-300">
                        Explanation:
                      </strong>
                      <FormattedMathText text={m.explanation} asBlock />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="ui-modal-footer mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="ui-muted-text text-xs">
            Showing <strong>{filteredItems.length}</strong> of{" "}
            <strong>{allItems.length}</strong> questions
          </span>
          <button type="button" onClick={onClose} className="ui-btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default CourseQuestionBankModal;
