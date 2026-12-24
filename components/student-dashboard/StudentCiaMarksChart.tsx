import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BarChart3, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

const BAR_COLORS = ["#345df0", "#2ac661", "#7a38e0", "#ff9517", "#2fbdbd", "#ee433d"];

export default function StudentCiaMarksChart() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getCiaMarksChart()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch CIA marks chart", err);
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
        name: `CIA ${idx + 1}`,
        data: courses.map((c) => {
          const ex = c.exams?.[idx];
          return ex ? ex.obtained : null;
        }),
      });
    }
    return list;
  }, [courses, maxSlots]);

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: BAR_COLORS,
      fill: { opacity: 1 },
      stroke: { show: true, width: 4, colors: ["transparent"] },
      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: "end",
          columnWidth: "28%",
          dataLabels: { position: "top" },
        },
      },
      dataLabels: {
        enabled: true,
        offsetY: -14,
        formatter: (val: any) => (val !== null && val !== undefined ? `${val}` : ""),
        style: { fontSize: "9px", fontWeight: 700, colors: ["#334155"] },
      },
      xaxis: {
        categories,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", height: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        title: { text: "Marks Scored", style: { fontSize: "10px", color: "#64748b" } },
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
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
            const ex = courses[dataPointIndex]?.exams?.[seriesIndex];
            if (!ex) return `${val} marks`;
            return `${ex.test_name}: ${ex.obtained} / ${ex.max_marks} (${ex.percentage}%)`;
          },
        },
      },
    }),
    [categories, courses]
  );

  return (
    <div className="ui-card flex flex-col h-full min-h-[360px]">
      <div className="ui-card-header mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <BarChart3 />
          </div>
          <div className="min-w-0">
            <h3 className="section-ti truncate">
              CIA Performance Across Courses
            </h3>
            <p className="ui-muted-text truncate">
              Confirmed marks scored per CIA exam
            </p>
          </div>
        </div>
        <span className="ui-badge-code flex-shrink-0">
          CIA Marks
        </span>
      </div>

      <div className="flex-1 min-h-[260px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        ) : data?.has_data && series.length > 0 ? (
          <div className="w-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={265} />
          </div>
        ) : (
          <p className="no-content-text">No confirmed CIA marks available yet.</p>
        )}
      </div>
    </div>
  );
}
