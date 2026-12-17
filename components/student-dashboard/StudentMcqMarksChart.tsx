import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Layers, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const BAR_COLORS = ["#0EA5E9", "#10B981", "#8B5CF6", "#F59E0B", "#2E24F6", "#EC4899"];

export default function StudentMcqMarksChart() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getMcqMarksChart()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch MCQ marks chart", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const courses: any[] = data?.courses || [];
  const maxSlots: number = data?.max_exams_per_course || 0;

  const categories = useMemo(
    () => courses.map((c) => c.course_code || c.course_name),
    [courses]
  );

  const series = useMemo(() => {
    if (!maxSlots || !courses.length) return [];
    const list: Array<{ name: string; data: (number | null)[] }> = [];
    for (let idx = 0; idx < maxSlots; idx++) {
      list.push({
        name: `MCQ ${idx + 1}`,
        data: courses.map((c) => {
          const t = c.tests?.[idx];
          return t ? t.obtained : null;
        }),
      });
    }
    return list;
  }, [courses, maxSlots]);

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: BAR_COLORS,
      plotOptions: {
        bar: { borderRadius: 4, columnWidth: "60%", dataLabels: { position: "top" } },
      },
      dataLabels: {
        enabled: true,
        offsetY: -14,
        formatter: (val: any) => (val !== null && val !== undefined ? `${val}` : ""),
        style: { fontSize: "9px", fontWeight: 700, colors: ["#334155"] },
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        title: { text: "Marks Scored", style: { fontSize: "10px", color: "#64748b" } },
        labels: { style: { fontSize: "10px", colors: "#64748b" } },
        min: 0,
        forceNiceScale: true,
      },
      legend: {
        position: "top",
        horizontalAlign: "right",
        fontSize: "10px",
      },
      grid: { borderColor: "#f1f5f9", padding: { top: 0, bottom: 0, left: 6, right: 6 } },
      tooltip: {
        y: {
          formatter: (val: any, { seriesIndex, dataPointIndex }: any) => {
            if (val === null || val === undefined) return "Not Attempted";
            const t = courses[dataPointIndex]?.tests?.[seriesIndex];
            if (!t) return `${val} marks`;
            return `${t.test_name}: ${t.obtained} / ${t.max_marks} (${t.percentage}%)`;
          },
        },
      },
    }),
    [categories, courses]
  );

  return (
    <div className="ui-card !p-4 flex flex-col h-full min-h-[290px]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-sky-600 flex-shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
              MCQ Performance Across Courses
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Submitted MCQ test scores per course
            </p>
          </div>
        </div>
        <span className="ui-badge-code !text-[10px] !py-0.5 !px-2 flex-shrink-0">
          MCQ Marks
        </span>
      </div>

      <div className="flex-1 min-h-[220px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
        ) : data?.has_data && series.length > 0 ? (
          <div className="w-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={235} />
          </div>
        ) : (
          <p className="text-xs text-slate-400">No submitted MCQ test scores available yet.</p>
        )}
      </div>
    </div>
  );
}
