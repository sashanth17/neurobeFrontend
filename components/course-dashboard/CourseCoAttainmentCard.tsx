import React, { useEffect, useState } from "react";
import { Info, Loader2, Target } from "lucide-react";
import Models from "@/imports/models.import";

interface CourseCoAttainmentCardProps {
  courseId: number | string;
  selectedInstanceIds: (number | string)[] | undefined;
}

export default function CourseCoAttainmentCard({
  courseId,
  selectedInstanceIds,
}: CourseCoAttainmentCardProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    Models.course
      .analytics_co_attainment(courseId, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch course CO attainment", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, selectedInstanceIds]);

  const attainments = data?.attainments || [];

  return (
    <div className="ui-card !p-3.5 flex flex-col h-full min-h-[250px] max-h-[340px]">
      <div className="flex items-center justify-between gap-2 mb-2.5 flex-shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Target className="w-3.5 h-3.5 text-[#2E24F6] flex-shrink-0" />
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
            CO Attainment (Aggregated)
          </h3>
        </div>
        {data?.has_data && (
          <span className="ui-badge-success !text-[10px] !py-0.5 !px-1.5 flex-shrink-0">
            Avg: {data.average_co_pct}%
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2.5">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
          </div>
        ) : data?.has_data && attainments.length > 0 ? (
          attainments.map((item: any) => {
            const isAttained = (item.percentage || 0) >= 70;
            return (
              <div key={item.co_code} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                    {item.co_code}
                    <span className="font-normal text-slate-400 ml-1 text-[10px]">
                      ({item.bloom_level || "Apply"})
                    </span>
                  </span>
                  <span
                    className={`font-extrabold ${
                      isAttained
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {item.percentage}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isAttained ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                    style={{ width: `${Math.min(100, item.percentage || 0)}%` }}
                  />
                </div>
              </div>
            );
          })
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center py-4 text-slate-400">
            <Info className="w-5 h-5 mb-1 opacity-60" />
            <p className="text-[11px] font-medium">No confirmed CIA CO marks</p>
          </div>
        )}
      </div>

      <div className="pt-1.5 mt-1 border-t border-slate-200/70 dark:border-slate-800 text-[9px] text-slate-400 flex-shrink-0">
        Target threshold: ≥ 70% across selected classrooms
      </div>
    </div>
  );
}
