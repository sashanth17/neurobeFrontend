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
    <div className="ui-card !p-3.5 flex flex-col space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Lightbulb className="w-4 h-4 text-amber-500 flex-shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
              Key Insights &amp; Suggestions / Remedies
            </h3>
            {currentItem?.created_at && (
              <p className="text-[10px] text-slate-400">
                Generated {new Date(currentItem.created_at).toLocaleString()}
                {historyIndex === 0 ? " (Latest)" : " (Archived)"}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {quota && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              {quota.coordinator_limit != null
                ? `My Quota: ${quota.coordinator_used}/${quota.coordinator_limit}`
                : `Used: ${quota.coordinator_used}`}
              {quota.org_limit != null ? ` • Org: ${quota.org_used}/${quota.org_limit}` : ""}
            </span>
          )}

          {history.length > 1 && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold">
              <button
                type="button"
                disabled={!canGoBack}
                onClick={() => setHistoryIndex((i) => Math.min(history.length - 1, i + 1))}
                title="Older Generation"
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 text-slate-600 dark:text-slate-300">
                {history.length - historyIndex} / {history.length}
              </span>
              <button
                type="button"
                disabled={!canGoFront}
                onClick={() => setHistoryIndex((i) => Math.max(0, i - 1))}
                title="Newer Generation"
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-1 rounded-lg bg-[#2E24F6] hover:bg-[#2319d4] disabled:opacity-60 text-white px-3 py-1 text-[11px] font-bold cursor-pointer transition"
          >
            {generating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            {generating ? "Generating..." : "Generate Insights"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loadingHistory ? (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        </div>
      ) : !activeData ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 py-8 px-4 text-center space-y-1.5">
          <Sparkles className="w-6 h-6 text-amber-400 mx-auto" />
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
            No Insights Generated Yet
          </p>
          <p className="text-[11px] text-slate-400">
            Click &quot;Generate Insights&quot; when you want to create and save an AI analysis for this course.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
            {insights.map((ins: any, idx: number) => (
              <div
                key={idx}
                className={`rounded-lg border p-3 text-xs ${
                  ins.status === "warning"
                    ? "bg-amber-50/60 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800"
                    : ins.status === "success"
                    ? "bg-emerald-50/60 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800"
                    : "bg-slate-50/70 border-slate-200 dark:bg-slate-800/50 dark:border-slate-700"
                }`}
              >
                <div className="font-bold text-slate-800 dark:text-slate-100 leading-snug">
                  {ins.title}
                </div>
                <div className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed break-words">
                  {ins.description}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 content-start">
            {suggestions.map((sug: any, idx: number) => (
              <div
                key={idx}
                className="rounded-lg border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/30 dark:bg-indigo-950/20 p-3 text-xs flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="font-bold text-slate-800 dark:text-slate-100 leading-snug flex items-start gap-1">
                      <Sparkles className="w-3 h-3 text-amber-500 flex-shrink-0 mt-0.5" />
                      <span>{sug.title}</span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold flex-shrink-0 ${
                        sug.priority === "High"
                          ? "bg-rose-100 text-rose-700"
                          : sug.priority === "Medium"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      {sug.priority}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed break-words">
                    {sug.action}
                  </p>
                </div>
                {sug.timeline && (
                  <div className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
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
