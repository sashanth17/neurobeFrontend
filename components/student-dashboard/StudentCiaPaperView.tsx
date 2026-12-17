import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  Loader2,
  Lock,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Models from "@/imports/models.import";
import { MarkExtractionService } from "@/services/markExtraction.service";

interface StudentCiaPaperViewProps {
  courseInstanceId: number;
}

const CO_CARD_THEMES = [
  { cardClass: "stat-card-indigo", progressColor: "#714AFF", accentText: "text-[#1D0EFF]" },
  { cardClass: "stat-card-cyan", progressColor: "#0EA5E9", accentText: "text-cyan-700" },
  { cardClass: "stat-card-emerald", progressColor: "#10B981", accentText: "text-emerald-700" },
  { cardClass: "stat-card-purple", progressColor: "#8B5CF6", accentText: "text-violet-700" },
  { cardClass: "stat-card-amber", progressColor: "#F59E0B", accentText: "text-amber-700" },
  { cardClass: "stat-card-rose", progressColor: "#EC4899", accentText: "text-rose-700" },
] as const;

export default function StudentCiaPaperView({
  courseInstanceId,
}: StudentCiaPaperViewProps) {
  const [loading, setLoading] = useState(true);
  const [papers, setPapers] = useState<any[]>([]);
  const [selectedPaper, setSelectedPaper] = useState<any>(null);

  const [activePage, setActivePage] = useState<number>(1);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [fitMode, setFitMode] = useState<"width" | "page">("width");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getCourseCiaPapers(courseInstanceId)
      .then((res) => {
        if (cancelled) return;
        const list = res?.papers || [];
        setPapers(list);
        if (list.length > 0) {
          setSelectedPaper(list[0]);
          const firstPage = list[0].source_pages?.[0] || 1;
          setActivePage(firstPage);
        } else {
          setSelectedPaper(null);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch student CIA papers", err);
        if (!cancelled) {
          setPapers([]);
          setSelectedPaper(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseInstanceId]);

  const handleSelectPaper = (paper: any) => {
    setSelectedPaper(paper);
    setActivePage(paper?.source_pages?.[0] || 1);
    setZoomLevel(1);
    setRotation(0);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-[#2E24F6]" />
      </div>
    );
  }

  if (papers.length === 0) {
    return (
      <div className="ui-card !p-10 text-center space-y-2">
        <FileText className="w-10 h-10 text-slate-300 mx-auto" />
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
          No CIA Answer Papers Submitted Yet
        </p>
        <p className="text-xs text-slate-400">
          Once your evaluated CIA answer scripts are published for this course, they will appear here.
        </p>
      </div>
    );
  }

  const pages: number[] = selectedPaper?.source_pages || [];
  const coEntries = Object.entries(selectedPaper?.co_marks || {}) as Array<
    [string, { obtained: number; max_mark: number; percentage: number }]
  >;
  const qMarks: any[] = selectedPaper?.question_marks || [];

  return (
    <div className="space-y-3">
      {/* Paper Selector Strip */}
      <div className="ui-card !p-2.5 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-1">
          Submitted CIA Papers ({papers.length}):
        </span>
        {papers.map((p) => {
          const isSelected = selectedPaper?.cia_test_id === p.cia_test_id;
          return (
            <button
              key={p.cia_test_id}
              type="button"
              onClick={() => handleSelectPaper(p)}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                isSelected
                  ? "bg-[#2E24F6] text-white border-[#2E24F6] shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{p.test_name}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded ${
                  isSelected ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600"
                }`}
              >
                {p.total_obtained}/{p.max_marks}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Split View (Left: Answer Script PDF/Pages, Right: Read-only CO & Mark Splits) */}
      {selectedPaper && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-[calc(100vh-170px)] min-h-[620px]">
          {/* Left Column: Answer Script Viewer */}
          <div className="lg:col-span-6 bg-gray-950 rounded-xl border border-gray-800 shadow-sm flex flex-col overflow-hidden h-full min-h-0">
            <div className="px-3 py-1.5 bg-gray-900/90 border-b border-gray-800 flex items-center justify-between text-xs text-gray-300 flex-shrink-0">
              <div className="flex items-center gap-2 truncate">
                <FileText className="h-4 w-4 text-violet-400 flex-shrink-0" />
                <span className="font-mono text-[11px] text-gray-200 truncate max-w-[180px]">
                  {selectedPaper.student_reg_number
                    ? `Ans_${selectedPaper.student_reg_number}.pdf`
                    : "Answer Script"}
                </span>
              </div>

              {pages.length > 0 && (
                <div className="flex items-center space-x-2 bg-gray-800 px-2 py-0.5 rounded-lg border border-gray-700 text-[11px]">
                  <button
                    type="button"
                    disabled={pages.indexOf(activePage) <= 0}
                    onClick={() => {
                      const idx = pages.indexOf(activePage);
                      if (idx > 0) setActivePage(pages[idx - 1]);
                    }}
                    className="hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <span>
                    Page {pages.indexOf(activePage) >= 0 ? pages.indexOf(activePage) + 1 : 1} of{" "}
                    {pages.length}
                  </span>
                  <button
                    type="button"
                    disabled={pages.indexOf(activePage) >= pages.length - 1}
                    onClick={() => {
                      const idx = pages.indexOf(activePage);
                      if (idx >= 0 && idx < pages.length - 1) setActivePage(pages[idx + 1]);
                    }}
                    className="hover:text-white disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              )}

              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => setFitMode((m) => (m === "width" ? "page" : "width"))}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition ${
                    fitMode === "width"
                      ? "bg-violet-600 text-white"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  {fitMode === "width" ? "Fit Width" : "Fit Box"}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                  className="p-1 hover:text-white text-gray-400"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomLevel(1);
                    setFitMode("width");
                    setRotation(0);
                  }}
                  className="font-mono text-[11px] hover:text-white text-gray-300 px-1"
                >
                  {Math.round(zoomLevel * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                  className="p-1 hover:text-white text-gray-400"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-1 hover:text-white text-gray-400"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-auto bg-gray-950 p-4">
              {selectedPaper.image_base_url && pages.length > 0 ? (
                <div className="min-w-full flex flex-col items-center justify-start py-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={MarkExtractionService.resolvePageImageUrl(
                      selectedPaper.image_base_url,
                      activePage
                    )}
                    alt="Evaluated Answer Script"
                    style={{
                      width: fitMode === "width" ? `${Math.round(zoomLevel * 100)}%` : "auto",
                      maxWidth: fitMode === "width" ? (zoomLevel <= 1 ? "920px" : "none") : "none",
                      maxHeight: fitMode === "page" ? "100%" : "none",
                      transform: rotation ? `rotate(${rotation}deg)` : undefined,
                      transformOrigin: "top center",
                    }}
                    className="h-auto object-contain bg-white rounded-lg shadow-2xl border border-gray-800 mb-8"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "/images/placeholder-document.svg";
                    }}
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-gray-500 h-full py-20">
                  <FileText className="h-10 w-10 mb-2 text-violet-400/30" />
                  <p className="text-xs font-medium">
                    Scanned answer sheet pages are not attached for this paper.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Read-Only Mark Splits & CO Splits */}
          <div className="lg:col-span-6 ui-subcard !p-4 flex flex-col h-full min-h-0 overflow-y-auto space-y-4">
            {/* Header Summary */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {selectedPaper.test_name}
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    <Lock className="w-3 h-3" /> Read Only
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPaper.student_name} • Reg: {selectedPaper.student_reg_number}
                </p>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase text-slate-400">Total Score</div>
                <div className="text-lg font-black text-[#2E24F6] font-mono">
                  {selectedPaper.total_obtained}{" "}
                  <span className="text-xs font-semibold text-slate-400">
                    / {selectedPaper.max_marks}
                  </span>
                </div>
              </div>
            </div>

            {/* CO Splits */}
            {coEntries.length > 0 && (
              <div className="ui-card !p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <Layers className="w-3.5 h-3.5 text-[#2E24F6]" />
                  <span>Course Outcome (CO) Splits</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {coEntries.map(([co, val], idx) => {
                    const theme = CO_CARD_THEMES[idx % CO_CARD_THEMES.length];
                    return (
                      <div
                        key={co}
                        className={`stat-card ${theme.cardClass} !min-h-0 !flex-col !items-stretch !gap-1.5 !p-3`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`font-mono text-xs font-extrabold ${theme.accentText}`}>
                            {co}
                          </span>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/90 font-mono">
                            {val.percentage}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, val.percentage)}%`,
                              backgroundColor: theme.progressColor,
                            }}
                          />
                        </div>
                        <div className="font-mono text-xs font-bold text-slate-800">
                          {val.obtained} <span className="text-slate-500">/ {val.max_mark}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Question-wise Mark Splits (Read Only) */}
            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Question-wise Mark Splits
              </h4>
              <div className="ui-subcard !p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="ui-table !mt-0 w-full text-left">
                    <thead>
                      <tr>
                        <th>Question</th>
                        <th className="text-center">CO</th>
                        <th className="text-center">Max Mark</th>
                        <th className="text-center">Obtained Mark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {qMarks.length > 0 ? (
                        qMarks.map((m, i) => (
                          <tr key={`${m.question_key}-${i}`}>
                            <td className="py-2 px-3 font-bold text-slate-800 dark:text-white">
                              {m.question_key}{" "}
                              {m.section_name && (
                                <span className="text-[11px] font-normal text-slate-400">
                                  ({m.section_name})
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-center">
                              {m.target_co ? (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-mono">
                                  {m.target_co}
                                </span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-center font-medium text-slate-500">
                              {m.max_marks_assigned}
                            </td>
                            <td className="py-2 px-3 text-center font-extrabold text-slate-900 dark:text-white">
                              {m.final_mark ?? m.system_read ?? 0}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                            No question-level mark breakdown available.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
