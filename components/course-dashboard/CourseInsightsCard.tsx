import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Loader2,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import Models from "@/imports/models.import";

interface CourseInsightsCardProps {
  courseId: number | string;
  selectedInstanceIds: (number | string)[] | undefined;
  ciaKThreshold: number;
  mcqKThreshold: number;
}

export default function CourseInsightsCard({
  courseId,
  selectedInstanceIds,
  ciaKThreshold,
  mcqKThreshold,
}: CourseInsightsCardProps) {
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [quota, setQuota] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoadingHistory(true);
    Models.course
      .analytics_insights_history(courseId)
      .then((res) => {
        if (cancelled) return;
        setHistory(res?.history || []);
        setQuota(res?.quota || null);
        setHistoryIndex(0);
      })
      .catch((err) => {
        console.error("Failed to load course insights history", err);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  const handleGenerate = useCallback(async () => {
    if (!courseId) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const res = await Models.course.analytics_insights(courseId, {
        instance_ids: selectedInstanceIds,
        cia_k_threshold: ciaKThreshold,
        mcq_k_threshold: mcqKThreshold,
      });
      if (res?.history_item) {
        setHistory((prev) => [res.history_item, ...prev]);
        setHistoryIndex(0);
      } else {
        const fallbackItem = {
          id: Date.now(),
          created_at: res?.generated_at || new Date().toISOString(),
          data: {
            generated_at: res?.generated_at,
            key_insights: res?.key_insights || [],
            suggestions: res?.suggestions || [],
          },
        };
        setHistory((prev) => [fallbackItem, ...prev]);
        setHistoryIndex(0);
      }
      if (res?.quota) setQuota(res.quota);
    } catch (err: any) {
      setErrorMsg(typeof err === "string" ? err : err?.message || "Failed to generate insights.");
    } finally {
      setGenerating(false);
    }
  }, [courseId, selectedInstanceIds, ciaKThreshold, mcqKThreshold]);

  const currentItem = history[historyIndex] || null;
  const activeData = currentItem?.data || null;
  const insights = activeData?.key_insights || [];
  const suggestions = activeData?.suggestions || [];

  const canGoBack = historyIndex < history.length - 1; // Older
  const canGoFront = historyIndex > 0; // Newer

  return (
    <div className="ui-card flex flex-col space-y-3">
      <div className="ui-card-header">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <Lightbulb className="text-amber-500" />
          </div>
          <div className="min-w-0">
            <h3 className="section-ti truncate">
              Key Insights &amp; Suggestions / Remedies
            </h3>
            {currentItem?.created_at && (
              <p className="ui-muted-text">
                Generated {new Date(currentItem.created_at).toLocaleString()}
                {historyIndex === 0 ? " (Latest)" : " (Archived)"}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {quota && (
            <span className="ui-badge-pill">
              {quota.coordinator_limit != null
                ? `My Quota: ${quota.coordinator_used}/${quota.coordinator_limit}`
                : `Used: ${quota.coordinator_used}`}
              {quota.org_limit != null ? ` • Org: ${quota.org_used}/${quota.org_limit}` : ""}
            </span>
          )}

          {history.length > 1 && (
            <div className="ui-tab-bar-in !flex-nowrap !gap-1 !px-1.5 !py-0.5 text-xs font-bold">
              <button
                type="button"
                disabled={!canGoBack}
                onClick={() => setHistoryIndex((i) => Math.min(history.length - 1, i + 1))}
                title="Older Generation"
                className="p-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                {history.length - historyIndex} / {history.length}
              </span>
              <button
                type="button"
                disabled={!canGoFront}
                onClick={() => setHistoryIndex((i) => Math.max(0, i - 1))}
                title="Newer Generation"
                className="p-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="ui-btn-primary-sm cursor-pointer"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? "Generating..." : "Generate Insights"}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loadingHistory ? (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        </div>
      ) : !activeData ? (
        <div className="ui-empty-state space-y-1.5">
          <Sparkles className="w-6 h-6 text-amber-400 mx-auto" />
          <p className="section-ti-sec">
            No Insights Generated Yet
          </p>
          <p className="ui-muted-text">
            Click &quot;Generate Insights&quot; when you want to create and save an AI analysis for this course.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            {insights.map((ins: any, idx: number) => (
              <div
                key={idx}
                className={`ui-subcard ${
                  ins.status === "warning"
                    ? "!bg-amber-50/60 !border-amber-200 dark:!bg-amber-950/20 dark:!border-amber-800"
                    : ins.status === "success"
                    ? "!bg-emerald-50/60 !border-emerald-200 dark:!bg-emerald-950/20 dark:!border-emerald-800"
                    : ""
                }`}
              >
                <div className="section-ti-sec leading-snug">
                  {ins.title}
                </div>
                <p className="ui-muted-text mt-1 leading-relaxed break-words">
                  {ins.description}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 content-start">
            {suggestions.map((sug: any, idx: number) => (
              <div
                key={idx}
                className="ui-subcard !border-indigo-200/70 dark:!border-indigo-900/60 !bg-indigo-50/30 dark:!bg-indigo-950/20 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="section-ti-sec leading-snug flex items-start gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                      <span>{sug.title}</span>
                    </span>
                    <span
                      className={`flex-shrink-0 !text-[10px] !py-0.5 !px-2 ${
                        sug.priority === "High"
                          ? "ui-badge-danger"
                          : sug.priority === "Medium"
                          ? "ui-badge-warning"
                          : "ui-badge-success"
                      }`}
                    >
                      {sug.priority}
                    </span>
                  </div>
                  <p className="ui-muted-text mt-1.5 leading-relaxed break-words">
                    {sug.action}
                  </p>
                </div>
                {sug.timeline && (
                  <div className="text-xs font-semibold text-color2 dark:text-indigo-400">
                    {sug.timeline}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
