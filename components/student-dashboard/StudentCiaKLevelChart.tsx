import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Brain, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";
import CourseCheckboxFilter, { CourseFilterOption } from "./CourseCheckboxFilter";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function StudentCiaKLevelChart() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [courses, setCourses] = useState<CourseFilterOption[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[] | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getCiaKLevel({ course_ids: selectedCourseIds })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (res?.courses && courses.length === 0) {
          setCourses(res.courses);
          if (selectedCourseIds === undefined) {
            setSelectedCourseIds(res.courses.map((c: any) => c.course_id));
          }
        }
      })
      .catch((err) => {
        console.error("Failed to fetch student CIA K-level", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCourseIds]);

  const dist: any[] = data?.distribution || [];
  const categories = useMemo(() => dist.map((d) => `${d.level} (${d.name})`), [dist]);
  const series = useMemo(
    () => [
      {
        name: "CIA K-Level %",
        data: dist.map((d) => d.percentage || 0),
      },
    ],
    [dist]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#714AFF"],
      plotOptions: {
        bar: { borderRadius: 4, columnWidth: "50%", dataLabels: { position: "top" } },
      },
      dataLabels: {
        enabled: true,
        offsetY: -14,
        formatter: (val: number) => `${val}%`,
        style: { fontSize: "9px", fontWeight: 700, colors: ["#334155"] },
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "9px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        min: 0,
        max: 100,
        labels: {
          formatter: (val: number) => `${val}%`,
          style: { fontSize: "9px", colors: "#64748b" },
        },
      },
      grid: { borderColor: "#f1f5f9", padding: { top: 0, bottom: 0, left: 4, right: 4 } },
      tooltip: {
        y: {
          formatter: (val: number, { dataPointIndex }: any) => {
            const item = dist[dataPointIndex];
            if (!item) return `${val}%`;
            return `${val}% (${item.obtained} / ${item.max_marks} marks)`;
          },
        },
      },
    }),
    [categories, dist]
  );

  return (
    <div className="ui-card !p-4 flex flex-col h-full min-h-[290px]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Brain className="w-4 h-4 text-[#714AFF] flex-shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
              CIA Knowledge Level (K1–K6)
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Bloom&apos;s taxonomy mastery in CIA assessments
            </p>
          </div>
        </div>
        <CourseCheckboxFilter
          courses={courses}
          selectedIds={selectedCourseIds}
          onChange={setSelectedCourseIds}
        />
      </div>

      <div className="flex-1 min-h-[220px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#714AFF]" />
        ) : data?.has_data ? (
          <div className="w-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={235} />
          </div>
        ) : (
          <p className="text-xs text-slate-400">No CIA K-level data for the selected courses.</p>
        )}
      </div>
    </div>
  );
}
