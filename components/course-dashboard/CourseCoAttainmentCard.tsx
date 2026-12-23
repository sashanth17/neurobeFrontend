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
    <div className="ui-card flex flex-col h-full min-h-[360px]">
      <div className="ui-card-header mb-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <Target />
          </div>
          <h3 className="section-ti truncate">
            CO Attainment (Aggregated)
          </h3>
        </div>
        {data?.has_data && (
          <span className="ui-badge-success flex-shrink-0">
            Avg: {data.average_co_pct}%
          </span>
        )}
      </div>

      <div className="flex-1 space-y-3">
        {loading ? (
          <div className="h-full flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
          </div>
        ) : data?.has_data && attainments.length > 0 ? (
          attainments.map((item: any) => {
            const isAttained = (item.percentage || 0) >= 70;
            return (
              <div key={item.co_code} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                    {item.co_code}
                    <span className="font-normal text-slate-500 ml-1 text-[11px]">
                      ({item.bloom_level || "Apply"})
                    </span>
                  </span>
                  <span
                    className={`font-bold ${
                      isAttained
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {item.percentage}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isAttained ? "bg-[#2ac661]" : "bg-[#ff9517]"
                    }`}
                    style={{ width: `${Math.min(100, item.percentage || 0)}%` }}
                  />
                </div>
              </div>
            );
          })
        ) : (
          <div className="ui-empty-state h-full !py-6">
            <Info className="w-5 h-5 mb-1 text-slate-400 opacity-60" />
            <p className="no-content-text">No confirmed CIA CO marks</p>
          </div>
        )}
      </div>

      <div className="pt-2 mt-2 border-t border-slate-200/70 dark:border-slate-800 ui-muted-text flex-shrink-0">
        Target threshold: ≥ 70% across selected classrooms
      </div>
    </div>
  );
}
