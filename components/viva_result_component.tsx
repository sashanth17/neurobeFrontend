import React from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Target,
  MessageSquare,
  Download,
  ChevronLeft,
  Sparkles,
  BookOpen,
  Award,
  Brain,
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface TopicAnalysisItem {
  topic: string;
  understanding_level: "strong" | "moderate" | "weak" | string;
  depth?: string;
  mcq_interview_consistency?: string;
  feedback?: string;
  knowledge_gaps: string[];
  misconceptions: string[];
  mcq_questions_asked?: number;
  mcq_questions_correct?: number;
}

export interface VivaReportData {
  final_summary?: string;
  key_strengths?: string[];
  priority_improvement_areas?: string[];
  topic_analysis?: TopicAnalysisItem[];
  session_metrics?: {
    total_questions_asked?: number;
    total_answered_correctly?: number;
    total_topics?: number;
    mcq_score_pct?: number;
    viva_score?: number;
  };
  reasoning_profile?: {
    summary?: string;
    reasoning_depth?: string;
  };
  assessment_summary?: {
    summary?: string;
    overall_understanding?: "strong" | "moderate" | "weak" | string;
    communication_skills?: {
      confidence?: string;
      articulation?: string;
    };
  };
  dialogue_history?: Array<{
    id?: string | number;
    role?: string;
    speaker?: string;
    sender?: string;
    content?: string;
    text?: string;
    timestamp?: string;
    evaluation?: {
      accuracy?: number;
      reasoning?: string;
    };
  }>;
}

export interface VivaResultComponentProps {
  report: VivaReportData | any;
  loading?: boolean;
  handleRetake?: () => void;
  onBackToDashboard?: () => void;
  testDetails?: {
    title?: string;
    secure_code?: string;
    passcode?: string;
    test_id?: string;
    topics?: string[];
  };
  studentEmail?: string;
  dialogueMessages?: any[];
  mode?: "dark" | "adaptive";
  showHeaderCard?: boolean;
  showFooterActions?: boolean;
  detailedReviewSlot?: React.ReactNode;
  children?: React.ReactNode;
}

// Helper to concatenate CSS class strings
function cn(...classes: any[]) {
  return classes.filter(Boolean).join(" ");
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export const VivaResultComponent: React.FC<VivaResultComponentProps> = ({
  report: propReport,
  loading = false,
  handleRetake: propHandleRetake,
  onBackToDashboard,
  testDetails,
  studentEmail,
  dialogueMessages,
  mode = "adaptive",
  showHeaderCard = false,
  showFooterActions = false,
  detailedReviewSlot,
  children,
}) => {
  const handleRetake = propHandleRetake || onBackToDashboard || (() => {});

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-full min-h-[60vh] py-16">
        <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-surface font-mono animate-pulse">Synthesizing your assessment report...</p>
      </div>
    );
  }

  // Normalize report
  let report: any = propReport;
  if (typeof report === "string") {
    try {
      report = JSON.parse(report);
    } catch {
      report = null;
    }
  }
  if (report && typeof report === "object" && report.report) {
    report = report.report;
  }

  if (!report) return null;

  if (!report.assessment_summary) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-full min-h-[60vh] p-6 text-center">
        <h2 className="text-xl text-error font-bold mb-4">Report format invalid or unavailable</h2>
        <pre className="bg-surface/10 p-4 rounded-xl text-surface/70 text-xs overflow-auto max-w-2xl w-full text-left font-mono">
          {JSON.stringify(report, null, 2)}
        </pre>
        <button
          type="button"
          onClick={handleRetake}
          className="mt-8 px-8 py-3 bg-accent hover:bg-accent/90 text-white font-bold rounded-full transition-all cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  const {
    session_metrics,
    assessment_summary,
    reasoning_profile,
    key_strengths = [],
    priority_improvement_areas = [],
    final_summary,
  } = report;

  // Safe topic analysis normalization
  const rawTopics = Array.isArray(report.topic_analysis) ? report.topic_analysis : [];
  const topic_analysis: TopicAnalysisItem[] = rawTopics.map((t: any) => ({
    topic: t.topic || "Core Subject Mechanics",
    understanding_level: t.understanding_level || "moderate",
    depth: t.depth || "Standard",
    mcq_interview_consistency: t.mcq_interview_consistency || "High",
    feedback: t.feedback || "",
    knowledge_gaps: Array.isArray(t.knowledge_gaps) ? t.knowledge_gaps : [],
    misconceptions: Array.isArray(t.misconceptions) ? t.misconceptions : [],
    mcq_questions_asked: t.mcq_questions_asked,
    mcq_questions_correct: t.mcq_questions_correct,
  }));

  // Normalized dialogue messages
  const rawMessages = dialogueMessages || report.dialogue_history || [];
  const messagesList = Array.isArray(rawMessages)
    ? rawMessages
        .map((msg: any, idx: number) => {
          const role = (msg.role || msg.speaker || msg.sender || "").toLowerCase();
          if (role === "system") return null;
          const isAi = role === "ai" || role === "assistant" || role === "examiner";
          const text = msg.text || msg.content || "";
          if (!text) return null;
          return {
            id: msg.id ?? idx,
            isAi,
            text,
            timestamp: msg.timestamp || "",
            evaluation: msg.evaluation,
          };
        })
        .filter(Boolean)
    : [];

  const getUnderstandingColor = (level?: string) => {
    switch ((level || "").toLowerCase()) {
      case "strong":
      case "high":
      case "excellent":
        return "ui-badge-success";
      case "moderate":
      case "adequate":
      case "average":
        return "ui-badge-info";
      case "weak":
      case "low":
        return "ui-badge-danger";
      default:
        return "ui-badge-warning";
    }
  };

  const isAdaptive = mode !== "dark";
  const cardCls = isAdaptive
    ? "ui-card text-slate-800 dark:text-slate-100"
    : "bg-surface/5 border border-surface/10 rounded-2xl p-6";
  const titleCls = isAdaptive
    ? "section-ti flex items-center gap-2 border-b border-slate-200/70 pb-3 mb-4 dark:border-slate-800"
    : "font-serif text-xl mb-4 border-b border-surface/10 pb-2 text-surface";
  const bodyTextCls = isAdaptive ? "ui-muted-text !text-[13px] leading-relaxed !text-slate-600 dark:!text-slate-300" : "text-surface/80 text-sm leading-relaxed";

  return (
    <div className="flex-1 w-full pb-4">
      {showHeaderCard && (
        <div className="ui-card mb-4">
          <span className="ui-badge-code mb-2">
            Assessment & AI Evaluation
          </span>
          <h1 className="section-ti !text-xl sm:!text-2xl">
            Interview & Viva Voce Report
          </h1>
          {testDetails?.title && (
            <p className="ui-muted-text mt-1">
              {testDetails.title}
              {studentEmail ? ` • Candidate: ${studentEmail}` : ""}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Summary */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {session_metrics && (
            <div className={cardCls}>
              <h3 className={titleCls}>
                <Award className="h-4 w-4 text-[#2E24F6]" />
                <span>MCQ Summary</span>
              </h3>

              <div className="space-y-3">
                <div className={isAdaptive ? "ui-subcard flex items-center justify-between !px-4 !py-3" : "flex justify-between items-center"}>
                  <span className={isAdaptive ? "text-xs sm:text-sm text-slate-600 font-semibold" : "text-sm text-surface/80"}>
                    Total Questions Correct
                  </span>
                  <p className="text-2xl font-mono leading-none">
                    <span className="text-emerald-600 font-bold">
                      {session_metrics.total_answered_correctly ?? 0}
                    </span>
                    <span className={isAdaptive ? "text-slate-300 mx-1.5" : "text-surface/30 mx-2"}>/</span>
                    <span className={isAdaptive ? "text-slate-500 text-lg" : "text-surface/60 text-xl"}>
                      {session_metrics.total_questions_asked ?? 0}
                    </span>
                  </p>
                </div>

                {Boolean(session_metrics.total_topics) && (
                  <div className={isAdaptive ? "ui-subcard flex items-center justify-between !px-4 !py-3" : "flex justify-between items-center border-t border-surface/5 pt-3"}>
                    <span className={isAdaptive ? "text-xs sm:text-sm text-slate-600 font-semibold" : "text-sm text-surface/80"}>
                      Total Topics Evaluated
                    </span>
                    <span className="ui-badge-code font-mono !text-sm !px-3 !py-1">
                      {session_metrics.total_topics}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {assessment_summary && (
            <div className={cardCls}>
              <h3 className={titleCls}>
                <Brain className="h-4 w-4 text-[#2E24F6]" />
                <span>Overall Understanding</span>
              </h3>
              <div className="mb-3">
                <span
                  className={cn(
                    "uppercase tracking-wider !px-3.5 !py-1 !text-xs",
                    getUnderstandingColor(assessment_summary.overall_understanding)
                  )}
                >
                  {(assessment_summary.overall_understanding || "Standard").replace(/_/g, " ")}
                </span>
              </div>
              <div className={isAdaptive ? "ui-subcard !p-3.5" : ""}>
                <p className={bodyTextCls}>{assessment_summary.summary}</p>
              </div>
            </div>
          )}

          {assessment_summary?.communication_skills && (
            <div className={cardCls}>
              <h3 className={titleCls}>
                <MessageSquare className="h-4 w-4 text-[#2E24F6]" />
                <span>Communication Skills</span>
              </h3>
              <div className="space-y-3">
                {assessment_summary.communication_skills.articulation && (
                  <div className={isAdaptive ? "ui-subcard !p-3.5" : ""}>
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#1D0EFF] mb-1">
                      Articulation
                    </h4>
                    <p className={bodyTextCls}>
                      {assessment_summary.communication_skills.articulation}
                    </p>
                  </div>
                )}
                {assessment_summary.communication_skills.confidence && (
                  <div className={isAdaptive ? "ui-subcard !p-3.5" : ""}>
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 mb-1">
                      Confidence
                    </h4>
                    <p className={bodyTextCls}>
                      {assessment_summary.communication_skills.confidence}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {reasoning_profile && (
            <div className={cardCls}>
              <h3 className={titleCls}>
                <Sparkles className="h-4 w-4 text-[#2E24F6]" />
                <span>Reasoning Profile</span>
              </h3>
              <div className="mb-3">
                <span className="ui-badge-code !rounded-full !px-3.5 !py-1 uppercase tracking-wider">
                  Depth: {reasoning_profile.reasoning_depth || "Standard"}
                </span>
              </div>
              <div className={isAdaptive ? "ui-subcard !p-3.5" : ""}>
                <p className={bodyTextCls}>{reasoning_profile.summary}</p>
              </div>
            </div>
          )}

          {key_strengths && key_strengths.length > 0 && (
            <div className={cardCls}>
              <h3 className={titleCls}>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Key Strengths</span>
              </h3>
              <ul className="space-y-2.5">
                {key_strengths.map((s: string, i: number) => (
                  <li
                    key={i}
                    className={
                      isAdaptive
                        ? "ui-subcard !border-emerald-200/70 !p-3 text-xs sm:text-[13px] text-slate-700 flex items-start gap-2.5"
                        : "text-sm text-surface/80 flex items-start gap-2"
                    }
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {priority_improvement_areas && priority_improvement_areas.length > 0 && (
            <div className={cardCls}>
              <h3 className={titleCls}>
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Priority Improvements</span>
              </h3>
              <ul className="space-y-2.5">
                {priority_improvement_areas.map((p: string, i: number) => (
                  <li
                    key={i}
                    className={
                      isAdaptive
                        ? "ui-subcard !border-amber-200/80 !p-3 text-xs sm:text-[13px] text-slate-700 flex items-start gap-2.5"
                        : "text-sm text-surface/80 flex items-start gap-2"
                    }
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right Column: Topic Breakdown */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {final_summary && (
            <div className={cardCls}>
              <h3 className={titleCls}>
                <Target className="h-4 w-4 text-[#2E24F6]" />
                <span>Final Conclusion</span>
              </h3>
              <div className={isAdaptive ? "ui-subcard !border-indigo-200/80 !bg-[#EEF2FF]/45 !p-4" : ""}>
                <p className={isAdaptive ? "text-[#111044] italic text-xs sm:text-sm leading-relaxed" : "text-surface/90 italic font-serif text-lg leading-relaxed"}>
                  "{final_summary}"
                </p>
              </div>
            </div>
          )}

          <div className={cardCls}>
            <h3 className={titleCls}>
              <BookOpen className="h-4 w-4 text-[#2E24F6]" />
              <span>Topic Analysis</span>
            </h3>

            <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1 custom-scrollbar">
              {topic_analysis.map((topic, idx) => (
                <div
                  key={idx}
                  className={
                    isAdaptive
                      ? "ui-subcard !p-4 sm:!p-5 relative overflow-hidden"
                      : "bg-surface/5 border border-surface/10 rounded-2xl p-6 relative overflow-hidden group hover:border-surface/20 transition-colors"
                  }
                >
                  <div className="absolute top-0 left-0 w-1 h-full bg-[#1D0EFF]" />
                  <h4 className={isAdaptive ? "section-ti-sec !text-sm sm:!text-base mb-2.5 pl-1" : "text-xl font-medium mb-3 text-surface"}>
                    {topic.topic}
                  </h4>
                  <div className="flex flex-wrap gap-1.5 mb-3 pl-1">
                    <span
                      className={cn(
                        "uppercase tracking-wider",
                        getUnderstandingColor(topic.understanding_level)
                      )}
                    >
                      Level: {topic.understanding_level.replace(/_/g, " ")}
                    </span>
                    <span className={isAdaptive ? "ui-badge-code !rounded-full uppercase tracking-wider !text-[11px]" : "px-3 py-1 rounded-md text-xs font-semibold uppercase tracking-wider border text-surface/60 border-surface/20 bg-surface/10"}>
                      Depth: {topic.depth}
                    </span>
                    <span className={isAdaptive ? "ui-badge-pill !py-0.5 !px-2.5 !text-[11px] uppercase tracking-wider" : "px-3 py-1 rounded-md text-xs font-semibold uppercase tracking-wider border text-surface/60 border-surface/20 bg-surface/10"}>
                      Consistency: {topic.mcq_interview_consistency.replace(/_/g, " ")}
                    </span>
                    {topic.mcq_questions_asked !== undefined && (
                      <span className="ui-badge-success uppercase tracking-wider">
                        MCQ: {topic.mcq_questions_correct} / {topic.mcq_questions_asked} Correct
                      </span>
                    )}
                  </div>
                  <p className={isAdaptive ? "text-xs sm:text-[13px] text-slate-600 mb-3 pl-1 leading-relaxed" : "text-sm text-surface/80 mb-6 leading-relaxed"}>
                    {topic.feedback}
                  </p>

                  {(topic.knowledge_gaps.length > 0 || topic.misconceptions.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200/70 pl-1">
                      {topic.knowledge_gaps.length > 0 && (
                        <div className={isAdaptive ? "rounded-xl border border-rose-200/80 bg-rose-50/50 p-3" : ""}>
                          <h5 className="text-xs font-bold text-rose-700 mb-1.5">Knowledge Gaps</h5>
                          <ul className="space-y-1">
                            {topic.knowledge_gaps.map((g, i) => (
                              <li key={i} className={isAdaptive ? "text-xs text-slate-700 flex items-start gap-1.5" : "text-xs text-surface/70 flex items-start gap-1.5"}>
                                <span className="text-rose-500 mt-0.5">•</span>
                                <span>{g}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {topic.misconceptions.length > 0 && (
                        <div className={isAdaptive ? "rounded-xl border border-amber-200/80 bg-amber-50/50 p-3" : ""}>
                          <h5 className="text-xs font-bold text-amber-700 mb-1.5">Misconceptions</h5>
                          <ul className="space-y-1">
                            {topic.misconceptions.map((m, i) => (
                              <li key={i} className={isAdaptive ? "text-xs text-slate-700 flex items-start gap-1.5" : "text-xs text-surface/70 flex items-start gap-1.5"}>
                                <span className="text-amber-500 mt-0.5">•</span>
                                <span>{m}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Dialogue History Transcript (if messages exist) */}
          {messagesList.length > 0 && (
            <div className={cardCls}>
              <h3 className={titleCls + " justify-between"}>
                <span className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#2E24F6]" />
                  <span>Viva Voce Dialogue History</span>
                </span>
              </h3>

              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
                {messagesList.map((msg: any) => {
                  const isAi = msg.isAi;
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "ui-subcard !p-3.5 text-xs leading-relaxed transition-colors",
                        isAi
                          ? isAdaptive
                            ? "!bg-white text-slate-800"
                            : "bg-surface/5 border-surface/10 text-surface/90"
                          : isAdaptive
                            ? "!bg-[#EEF2FF]/70 !border-indigo-200 text-[#111044] ml-4"
                            : "bg-accent/10 border-accent/30 text-surface ml-4"
                      )}
                    >
                      <div className="flex items-center justify-between mb-1.5 text-[11px] font-bold">
                        <span className={isAi ? "text-[#1D0EFF] font-semibold" : "text-emerald-700 font-semibold"}>
                          {isAi ? "AI Examiner Question" : "Candidate Response"}
                        </span>
                        {msg.timestamp && <span className={isAdaptive ? "text-slate-400 font-normal" : "text-surface/50"}>{msg.timestamp}</span>}
                      </div>
                      <p className="leading-relaxed">{msg.text}</p>

                      {msg.evaluation && typeof msg.evaluation.accuracy === "number" && (
                        <div
                          className={cn(
                            "mt-2 !rounded-xl !px-2.5 !py-1.5 !text-[11px] flex w-full justify-start",
                            msg.evaluation.accuracy >= 0.6 ? "ui-badge-success" : "ui-badge-danger"
                          )}
                        >
                          Accuracy: {Math.round(msg.evaluation.accuracy * 100)}%
                          {msg.evaluation.reasoning ? ` — ${msg.evaluation.reasoning}` : ""}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Detailed Question Review Slot */}
          {detailedReviewSlot}
          {children}
        </div>
      </div>

      {/* Footer Actions */}
      {showFooterActions && (
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-end gap-3 border-t border-slate-200/80 pt-5">
          <button
            type="button"
            onClick={handleRetake}
            className="ui-btn-secondary w-full sm:w-auto !px-5 !py-2.5 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="ui-btn-primary w-full sm:w-auto !px-5 !py-2.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download & Save Report</span>
          </button>
        </div>
      )}
    </div>
  );
};

export const viva_result_component = VivaResultComponent;
export default VivaResultComponent;
