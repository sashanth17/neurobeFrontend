import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import FormattedMathText from "@/components/common-components/FormattedMathText";
import { getErrorMessage } from "@/utils/function.utils";

export interface CiaGeneratedQuestion {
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

interface CiaQuestionCardProps {
  question: CiaGeneratedQuestion;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  showTypeTag?: boolean;
}

export const CiaQuestionCard: React.FC<CiaQuestionCardProps> = ({
  question: q,
  index,
  isExpanded,
  onToggleExpand,
  showTypeTag = false,
}) => {
  const topicLabel =
    q.primary_topic_name ||
    (Array.isArray(q.topic_names) && q.topic_names.length > 0 ? q.topic_names[0] : null);
  const subQs = Array.isArray(q.sub_questions) ? q.sub_questions : [];
  const optionA = q.either_or_content?.option_a;
  const optionB = q.either_or_content?.option_b;

  return (
    <div className="ui-subcard space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="ui-badge-code">
            #{index + 1}
            {showTypeTag ? " • CIA" : ""}
          </span>
          {q.knowledge_level && <span className="ui-badge-purple">{q.knowledge_level}</span>}
          {q.co_level && <span className="ui-badge-info">{q.co_level}</span>}
          <span className="ui-badge-code">{q.max_marks ?? 0} Marks</span>
          {q.template_name && <span className="ui-badge-warning">{q.template_name}</span>}
          {q.group_tag && <span className="ui-badge-code">{q.group_tag}</span>}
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
              {sq.marks != null && <span className="ui-badge-code shrink-0">{sq.marks}M</span>}
            </div>
          ))}
        </div>
      )}

      {optionA && optionB && (
        <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white/70 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900/50">
          <div className="flex items-start justify-between gap-2">
            <span>
              <strong>Option A:</strong> <FormattedMathText text={optionA.text || ""} />
            </span>
            {optionA.marks != null && <span className="ui-badge-code shrink-0">{optionA.marks}M</span>}
          </div>
          <div className="text-center text-[11px] font-bold text-tabicon">— OR —</div>
          <div className="flex items-start justify-between gap-2">
            <span>
              <strong>Option B:</strong> <FormattedMathText text={optionB.text || ""} />
            </span>
            {optionB.marks != null && <span className="ui-badge-code shrink-0">{optionB.marks}M</span>}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
        <span className="ui-muted-text">
          {topicLabel ? `Topic: ${topicLabel}` : q.origin === "manual" ? "Manual Question" : "AI Generated"}
        </span>
        {q.answer_guidelines && (
          <button
            type="button"
            onClick={onToggleExpand}
            className="ui-btn-ghost !py-0.5 text-[11px]"
          >
            <span>{isExpanded ? "Hide Answer Key" : "Show Answer Key"}</span>
            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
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
};

interface CiaQuestionBankViewProps {
  courseId: number | string;
  courseCode: string;
  courseTitle: string;
  onBack?: () => void;
}

export const CiaQuestionBankView: React.FC<CiaQuestionBankViewProps> = ({
  courseId,
  courseCode,
  courseTitle,
  onBack,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<CiaGeneratedQuestion[]>([]);

  const [search, setSearch] = useState("");
  const [kFilter, setKFilter] = useState("ALL");
  const [coFilter, setCoFilter] = useState("ALL");
  const [blueprintFilter, setBlueprintFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

  const fetchCiaQuestions = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError(null);
    try {
      const res: any = await Models.course.course_question_bank(courseId);
      setQuestions(Array.isArray(res?.cia_questions) ? res.cia_questions : []);
    } catch (err: any) {
      setError(getErrorMessage(err, "Failed to load CIA question bank"));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchCiaQuestions();
  }, [fetchCiaQuestions]);

  const availableCos = useMemo(() => {
    const set = new Set<string>();
    questions.forEach((q) => {
      if (q.co_level) set.add(q.co_level.toUpperCase());
    });
    return Array.from(set).sort();
  }, [questions]);

  const availableBlueprints = useMemo(() => {
    const set = new Set<string>();
    questions.forEach((q) => {
      if (q.template_name) set.add(q.template_name);
    });
    return Array.from(set).sort();
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (kFilter !== "ALL" && (q.knowledge_level || "").toUpperCase() !== kFilter) return false;
      if (coFilter !== "ALL" && (q.co_level || "").toUpperCase() !== coFilter) return false;
      if (blueprintFilter !== "ALL" && (q.template_name || "") !== blueprintFilter) return false;
      if (statusFilter !== "ALL") {
        const st = (q.status || "candidate").toLowerCase();
        if (statusFilter === "assigned" && !q.is_assigned && st !== "assigned") return false;
        if (statusFilter !== "assigned" && st !== statusFilter) return false;
      }
      if (qLower) {
        const haystack = `${q.question_text} ${q.primary_topic_name || ""} ${q.template_name || ""} ${q.group_tag || ""}`.toLowerCase();
        if (!haystack.includes(qLower)) return false;
      }
      return true;
    });
  }, [questions, search, kFilter, coFilter, blueprintFilter, statusFilter]);

  const stats = useMemo(() => {
    const totalMarks = questions.reduce((sum, q) => sum + (Number(q.max_marks) || 0), 0);
    const assignedCount = questions.filter((q) => q.is_assigned || q.status === "assigned").length;
    const kCounts: Record<string, number> = { K1: 0, K2: 0, K3: 0, K4: 0 };
    questions.forEach((q) => {
      const k = (q.knowledge_level || "K1").toUpperCase();
      kCounts[k] = (kCounts[k] || 0) + 1;
    });
    return { totalMarks, assignedCount, kCounts };
  }, [questions]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    kFilter !== "ALL" ||
    coFilter !== "ALL" ||
    blueprintFilter !== "ALL" ||
    statusFilter !== "ALL";

  const clearFilters = () => {
    setSearch("");
    setKFilter("ALL");
    setCoFilter("ALL");
    setBlueprintFilter("ALL");
    setStatusFilter("ALL");
  };

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="ui-card flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="ui-btn-secondary-sm mt-0.5 shrink-0"
              title="Back to CIA Assessment"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-ti">CIA Question Bank</h2>
              <span className="ui-badge-code">{courseCode}</span>
            </div>
            <p className="section-mini-cap mt-0.5">
              All CIA questions generated for {courseTitle} across all blueprints.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchCiaQuestions}
          disabled={loading}
          className="ui-btn-secondary-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stat-card stat-card-indigo">
          <FileText className="h-7 w-7 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <p className="stat-value">{questions.length}</p>
            <p className="stat-label">Total CIA Questions</p>
          </div>
        </div>

        <div className="stat-card stat-card-cyan">
          <Award className="h-7 w-7 shrink-0 text-cyan-600 dark:text-cyan-400" />
          <div>
            <p className="stat-value">{Math.round(stats.totalMarks * 10) / 10}</p>
            <p className="stat-label">Total Marks Pool</p>
          </div>
        </div>

        <div className="stat-card stat-card-emerald">
          <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="stat-value">{stats.assignedCount}</p>
            <p className="stat-label">Assigned to Papers</p>
          </div>
        </div>

        <div className="stat-card stat-card-purple">
          <Sparkles className="h-7 w-7 shrink-0 text-purple-600 dark:text-purple-400" />
          <div>
            <p className="stat-value !text-base">
              K1:{stats.kCounts.K1 || 0} • K2:{stats.kCounts.K2 || 0} • K3:{stats.kCounts.K3 || 0}
            </p>
            <p className="stat-label">Bloom&apos;s Breakdown</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="ui-card space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
          <div className="ui-search-wrap lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search CIA questions, topic, blueprint..."
              className="ui-search-input w-full"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 text-slate-400 hover:text-slate-600"
                title="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-2">
            <StyledSelect
              value={kFilter}
              onChange={(e) => setKFilter(e.target.value)}
              className="ui-select w-full"
            >
              <option value="ALL">All K-Levels</option>
              <option value="K1">K1 - Remember</option>
              <option value="K2">K2 - Understand</option>
              <option value="K3">K3 - Apply</option>
              <option value="K4">K4 - Analyze</option>
              <option value="K5">K5 - Evaluate</option>
              <option value="K6">K6 - Create</option>
            </StyledSelect>
          </div>

          <div className="lg:col-span-2">
            <StyledSelect
              value={coFilter}
              onChange={(e) => setCoFilter(e.target.value)}
              className="ui-select w-full"
            >
              <option value="ALL">All COs</option>
              {availableCos.map((co) => (
                <option key={co} value={co}>
                  {co}
                </option>
              ))}
            </StyledSelect>
          </div>

          <div className="lg:col-span-2">
            <StyledSelect
              value={blueprintFilter}
              onChange={(e) => setBlueprintFilter(e.target.value)}
              className="ui-select w-full"
            >
              <option value="ALL">All Blueprints</option>
              {availableBlueprints.map((bp) => (
                <option key={bp} value={bp}>
                  {bp}
                </option>
              ))}
            </StyledSelect>
          </div>

          <div className="lg:col-span-2">
            <StyledSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="ui-select w-full"
            >
              <option value="ALL">All Statuses</option>
              <option value="candidate">Candidate</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="assigned">Assigned</option>
            </StyledSelect>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="ui-muted-text">
            Showing <strong>{filteredQuestions.length}</strong> of{" "}
            <strong>{questions.length}</strong> CIA questions
          </span>
          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="ui-btn-ghost text-xs">
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Question List */}
      {loading ? (
        <div className="ui-card flex h-56 flex-col items-center justify-center gap-3">
          <RefreshCw className="h-6 w-6 animate-spin text-tabicon" />
          <p className="ui-muted-text">Loading CIA questions...</p>
        </div>
      ) : error ? (
        <div className="ui-card border-rose-200 bg-rose-50/70 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </div>
      ) : filteredQuestions.length === 0 ? (
        <div className="ui-empty-state">
          <div className="ui-icon-badge mb-3">
            <Layers className="h-5 w-5" />
          </div>
          <h3 className="section-ti">No CIA Questions Found</h3>
          <p className="section-mini-cap mt-1 max-w-md">
            {hasActiveFilters
              ? "No CIA questions match your active filters."
              : "No CIA questions have been generated for this course yet. Open a blueprint and assemble questions to populate the bank."}
          </p>
          {hasActiveFilters && (
            <button type="button" onClick={clearFilters} className="ui-btn-secondary-sm mt-3">
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.map((q, idx) => (
            <CiaQuestionCard
              key={q.id}
              question={q}
              index={idx}
              isExpanded={Boolean(expandedIds[q.id])}
              onToggleExpand={() =>
                setExpandedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
              }
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default CiaQuestionBankView;
