import React, { useEffect, useMemo, useState } from "react";
import MarqueeFilterText from "@/components/common/MarqueeFilterText";
import dynamic from "next/dynamic";
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Building2,
  ChevronRight,
  Filter,
  GraduationCap,
  Layers,
  Loader2,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import Models from "@/imports/models.import";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import DepartmentFullScreenDashboard from "@/components/academic-setup/DepartmentFullScreenDashboard";
import ThresholdControlsBar from "@/components/academic-admin/ThresholdControlsBar";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface PrincipalInstitutionOverviewProps {
  selectedBatch?: string;
  selectedDept?: string;
  selectedMode?: "COMBINED" | "CIA" | "MCQ";
}

export default function PrincipalInstitutionOverview({
  selectedBatch = "ALL",
  selectedDept = "ALL",
  selectedMode = "COMBINED",
}: PrincipalInstitutionOverviewProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  // Tick-box filter for Departments
  const [selectedDeptIds, setSelectedDeptIds] = useState<number[] | null>(null);
  const [parentFocus, setParentFocus] = useState<"ALL" | "CIA" | "MCQ" | "K_LEVEL" | "CO" | "PO" | "PSO" | "SYLLABUS">("ALL");
  const [passThreshold, setPassThreshold] = useState<number>(50);
  const [kLevelThreshold, setKLevelThreshold] = useState<number>(60);
  const [syllabusThreshold, setSyllabusThreshold] = useState<number>(50);

  // Drill-down into a specific department (reusing DepartmentFullScreenDashboard)
  const [activeDept, setActiveDept] = useState<any>(null);
  const [deptLoading, setDeptLoading] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [deptData, setDeptData] = useState<any>(null);

  const initialFetchRef = React.useRef(true);
  useEffect(() => {
    let mounted = true;
    const isInitial = initialFetchRef.current;
    if (isInitial) {
      initialFetchRef.current = false;
      setLoading(true);
    }
    setError(null);
    const timer = setTimeout(() => {
      Models.department
        .getInstitutionDashboard(undefined, {
          pass_threshold: passThreshold,
          k_level_threshold: kLevelThreshold,
          syllabus_threshold: syllabusThreshold,
        })
        .then((res: any) => {
          if (!mounted) return;
          setData(res);
          const depts = res?.departments_comparison || [];
          setSelectedDeptIds((prev) => prev !== null ? prev : depts.map((d: any) => Number(d.department_id)));
        })
        .catch((err: any) => {
          if (!mounted) return;
          setError(typeof err === "string" ? err : err?.message || "Failed to load institution dashboard.");
        })
        .finally(() => {
          if (mounted && isInitial) setLoading(false);
        });
    }, isInitial ? 0 : 200);
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [passThreshold, kLevelThreshold, syllabusThreshold]);

  const openDepartmentDrilldown = async (deptRow: any) => {
    setActiveDept({
      id: deptRow.department_id,
      department_name: deptRow.department_name,
      department_short_name: deptRow.department_code,
    });
    setDeptLoading(true);
    setDeptError(null);
    try {
      const res: any = await Models.department.getDepartmentDashboard(deptRow.department_id);
      setDeptData(res);
    } catch (err: any) {
      setDeptError(typeof err === "string" ? err : err?.message || "Failed to load department dashboard.");
    } finally {
      setDeptLoading(false);
    }
  };

  const departments: any[] = data?.departments_comparison || [];

  // Narrow tick-box filter when parent Department dropdown changes
  useEffect(() => {
    if (!departments.length) return;
    if (selectedDept && selectedDept !== "ALL") {
      const matched = departments
        .filter((d) => String(d.department_code || "").toUpperCase() === selectedDept.toUpperCase())
        .map((d) => Number(d.department_id));
      if (matched.length > 0) {
        setSelectedDeptIds(matched);
        return;
      }
    }
    setSelectedDeptIds(departments.map((d) => Number(d.department_id)));
  }, [selectedDept, departments.length]);

  const effectiveDeptIds = useMemo(() => {
    if (selectedDeptIds !== null) return selectedDeptIds;
    return departments.map((d) => Number(d.department_id));
  }, [selectedDeptIds, departments]);

  const filteredDepts = useMemo(
    () => departments.filter((d) => effectiveDeptIds.includes(Number(d.department_id))),
    [departments, effectiveDeptIds]
  );

  const toggleDeptCheckbox = (deptId: number) => {
    const exists = effectiveDeptIds.includes(deptId);
    setSelectedDeptIds(
      exists
        ? effectiveDeptIds.filter((id) => id !== deptId)
        : [...effectiveDeptIds, deptId]
    );
  };

  const inst = data?.institution || {};
  const summary = data?.summary || {};
  const kDist: any[] = data?.knowledge_level_stats?.distribution || [];
  const coList: any[] = data?.co_attainment?.attainments || [];
  const poList: any[] = data?.copo_attainment?.po_attainments || [];
  const psoList: any[] = data?.copso_attainment?.pso_attainments || [];
  const allClassroomsSyllabus: any[] = data?.all_classrooms_syllabus || data?.low_syllabus_classes || [];
  const lowSyllabusClasses = useMemo(
    () =>
      allClassroomsSyllabus
        .filter((cl: any) => (cl.syllabus_coverage_pct ?? 0) < syllabusThreshold)
        .sort((a: any, b: any) => (a.syllabus_coverage_pct ?? 0) - (b.syllabus_coverage_pct ?? 0)),
    [allClassroomsSyllabus, syllabusThreshold]
  );
  const instructors: any[] = data?.instructor_performance || [];
  const suggestions: any[] = data?.principal_suggestions || [];
  const batchPerf: any[] = data?.batch_performance || [];
  const filteredBatches = useMemo(() => {
    if (!selectedBatch || selectedBatch === "ALL") return batchPerf;
    return batchPerf.filter((b) => String(b.batch_name || "") === selectedBatch || `${b.start_year}-${b.start_year + 1}` === selectedBatch);
  }, [batchPerf, selectedBatch]);
  const outlierAnalysis: any = data?.outlier_analysis || {};
  const topPerformers: any[] = outlierAnalysis?.top_performers || [];
  const topDips: any[] = outlierAnalysis?.top_dips || [];
  const keyInsights: any[] = data?.key_insights || [];

  // 1. Department Comparison Chart (Parent-scoped when narrowed down)
  const deptSeries = useMemo(() => {
    if (parentFocus === "CIA") {
      return [{ name: "CIA Avg (%)", data: filteredDepts.map((d) => Number(d.cia_avg_pct ?? 0)) }];
    }
    if (parentFocus === "MCQ") {
      return [{ name: "MCQ & Viva Avg (%)", data: filteredDepts.map((d) => Number(d.mcq_avg_pct ?? 0)) }];
    }
    if (parentFocus === "CO") {
      return [{ name: "CO Attainment Avg (%)", data: filteredDepts.map((d) => Number(d.co_attainment_pct ?? d.cia_avg_pct ?? 0)) }];
    }
    if (parentFocus === "PO") {
      return [{ name: "PO Attainment Avg (%)", data: filteredDepts.map((d) => Number(d.po_attainment_pct ?? 0)) }];
    }
    if (parentFocus === "PSO") {
      return [{ name: "PSO Attainment Avg (%)", data: filteredDepts.map((d) => Number(d.pso_attainment_pct ?? d.po_attainment_pct ?? 0)) }];
    }
    if (parentFocus === "SYLLABUS") {
      return [{ name: "Syllabus Coverage (%)", data: filteredDepts.map((d) => Number(d.syllabus_coverage_pct ?? 0)) }];
    }
    if (parentFocus === "K_LEVEL") {
      return [
        { name: "K1 (%)", data: filteredDepts.map((d) => Number(d.k_levels?.K1 ?? 0)) },
        { name: "K2 (%)", data: filteredDepts.map((d) => Number(d.k_levels?.K2 ?? 0)) },
        { name: "K3 (%)", data: filteredDepts.map((d) => Number(d.k_levels?.K3 ?? 0)) },
        { name: "K4 (%)", data: filteredDepts.map((d) => Number(d.k_levels?.K4 ?? 0)) },
      ];
    }
    return [
      { name: "CIA Avg (%)", data: filteredDepts.map((d) => Number(d.cia_avg_pct ?? 0)) },
      { name: "MCQ & Viva Avg (%)", data: filteredDepts.map((d) => Number(d.mcq_avg_pct ?? 0)) },
      { name: "Syllabus / Delivery (%)", data: filteredDepts.map((d) => Number(d.syllabus_coverage_pct ?? 0)) },
    ];
  }, [filteredDepts, parentFocus]);
  const deptOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: { bar: { horizontal: false, columnWidth: "56%", borderRadius: 5 } },
      colors: ["#6366f1", "#10b981", "#f59e0b"],
      xaxis: { categories: filteredDepts.map((d) => d.department_code || d.department_name) },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%` } },
      legend: { position: "bottom", fontSize: "11px" },
    }),
    [filteredDepts]
  );

  // 2. Institution K-Level Chart (CIA vs MCQ & Viva)
  const kItems = useMemo(
    () => kDist.filter((k) => k.level === "K1" || k.level === "K2" || k.level === "K3" || k.level === "K4" || k.cia_pct !== null || k.mcq_pct !== null),
    [kDist]
  );
  const kSeries = useMemo(
    () => [
      { name: "CIA (Confirmed Marks)", data: kItems.map((k) => Number(k.cia_pct ?? 0)) },
      { name: "MCQ & Viva (Test Answers)", data: kItems.map((k) => Number(k.mcq_pct ?? 0)) },
    ],
    [kItems]
  );
  const kOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: { bar: { horizontal: false, columnWidth: "55%", borderRadius: 5 } },
      colors: ["#6366f1", "#10b981"],
      xaxis: { categories: kItems.map((k) => k.level) },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%` } },
      annotations: {
        yaxis: [
          {
            y: kLevelThreshold,
            borderColor: "#ec4899",
            strokeDashArray: 3,
            label: { borderColor: "#ec4899", style: { color: "#fff", background: "#ec4899", fontSize: "10px" }, text: `Target: ${kLevelThreshold}%` },
          },
        ],
      },
      legend: { position: "bottom", fontSize: "11px" },
    }),
    [kItems, kLevelThreshold]
  );

  // 3. CO & 12-PO Charts
  const coSeries = useMemo(
    () => [{ name: "CO Attainment (%)", data: coList.map((c) => Number(c.percentage ?? 0)) }],
    [coList]
  );
  const coOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: { bar: { horizontal: false, columnWidth: "50%", borderRadius: 5 } },
      colors: ["#8b5cf6"],
      xaxis: { categories: coList.map((c) => c.co_code) },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%` } },
    }),
    [coList]
  );

  const poSeries = useMemo(
    () => [{ name: "PO Attainment (%)", data: poList.map((p) => Number(p.percentage ?? 0)) }],
    [poList]
  );
  const poOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: { bar: { horizontal: false, columnWidth: "55%", borderRadius: 4 } },
      colors: ["#06b6d4"],
      xaxis: { categories: poList.map((p) => p.po) },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%` } },
    }),
    [poList]
  );

  // 4. Instructor Performance Chart (CIA, MCQ & Viva, Delivery/Attendance)
  const topInstructors = instructors.slice(0, 10);
  const instSeries = useMemo(
    () => [
      { name: "CIA Avg (%)", data: topInstructors.map((i) => Number(i.cia_avg_pct ?? 0)) },
      { name: "MCQ & Viva Avg (%)", data: topInstructors.map((i) => Number(i.mcq_avg_pct ?? 0)) },
      { name: "Delivery / Attendance (%)", data: topInstructors.map((i) => Number(i.delivery_attendance_pct ?? 0)) },
    ],
    [topInstructors]
  );
  const instOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: { bar: { horizontal: false, columnWidth: "58%", borderRadius: 4 } },
      colors: ["#6366f1", "#10b981", "#f59e0b"],
      xaxis: {
        categories: topInstructors.map((i) => i.faculty_name),
        labels: { rotate: -20, style: { fontSize: "10px" } },
      },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%` } },
      legend: { position: "bottom", fontSize: "11px" },
    }),
    [topInstructors]
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500">
        <Loader2 className="h-9 w-9 animate-spin text-indigo-600 mb-3" />
        <p className="text-sm font-medium">Loading Institution All-Department Intelligence...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ui-card text-center py-10">
        <p className="text-sm font-semibold text-rose-600">{error}</p>
      </div>
    );
  }

  if (activeDept) {
    return (
      <DepartmentFullScreenDashboard
        isOpen={true}
        onClose={() => {
          setActiveDept(null);
          setDeptData(null);
        }}
        department={activeDept}
        loading={deptLoading}
        error={deptError}
        data={deptData}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatTabCard
          icon={<Building2 className="h-7 w-7 text-indigo-600" />}
          label="Departments"
          subLabel={`${inst.total_courses || 0} courses`}
          count={inst.total_departments || 0}
          colorTheme="indigo"
        />
        <StatTabCard
          icon={<Users className="h-7 w-7 text-emerald-600" />}
          label="Students"
          subLabel={`${inst.total_classrooms || 0} classrooms`}
          count={inst.total_students || 0}
          colorTheme="emerald"
        />
        <StatTabCard
          icon={<GraduationCap className="h-7 w-7 text-purple-600" />}
          label="Faculty"
          subLabel="Active instructors"
          count={inst.total_faculty || 0}
          colorTheme="purple"
        />
        <StatTabCard
          icon={<BarChart3 className="h-7 w-7 text-cyan-600" />}
          label="Inst CIA Avg"
          subLabel={`Pass: ${summary.cia_pass_rate ?? "—"}%`}
          count={summary.avg_cia_score !== null && summary.avg_cia_score !== undefined ? `${summary.avg_cia_score}%` : "—"}
          colorTheme="cyan"
        />
        <StatTabCard
          icon={<Sparkles className="h-7 w-7 text-amber-500" />}
          label="Inst MCQ & Viva"
          subLabel="All departments"
          count={summary.avg_mcq_score !== null && summary.avg_mcq_score !== undefined ? `${summary.avg_mcq_score}%` : "—"}
          colorTheme="amber"
        />
        <StatTabCard
          icon={<Target className="h-7 w-7 text-rose-600" />}
          label="Delivery / Attendance"
          subLabel="Syllabus pace"
          count={`${summary.avg_syllabus_pct ?? 0}%`}
          colorTheme="rose"
        />
      </div>

      {/* Interactive Threshold Controls */}
      <ThresholdControlsBar
        passThreshold={passThreshold}
        onPassThresholdChange={setPassThreshold}
        kLevelThreshold={kLevelThreshold}
        onKLevelThresholdChange={setKLevelThreshold}
        syllabusThreshold={syllabusThreshold}
        onSyllabusThresholdChange={setSyllabusThreshold}
      />

      {/* Tick-Box Filter for Departments */}
      <div className="ui-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge !h-8 !w-8"><Filter className="h-4 w-4" /></div>
            <div>
              <h3 className="section-ti text-sm">All Departments Aggregated &amp; Narrow-Down</h3>
              <p className="section-mini-cap">
                Tick-box filter departments. Click any department card below to narrow down to its Courses → Classrooms → Single Classroom.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSelectedDeptIds(departments.map((d) => Number(d.department_id)))}
              className="text-indigo-600 hover:underline cursor-pointer"
            >
              Select All
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setSelectedDeptIds([])}
              className="text-slate-500 hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {departments.map((d) => {
            const did = Number(d.department_id);
            const checked = effectiveDeptIds.includes(did);
            return (
              <label
                key={did}
                className={`neurobe-filter-choice inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs select-none ${
                  checked
                    ? "border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-100"
                    : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDeptCheckbox(did)}
                  className="h-3.5 w-3.5 flex-shrink-0 rounded border-slate-300 text-indigo-600"
                />
                <span className="font-bold flex-shrink-0">{d.department_code}</span>
                <MarqueeFilterText
                  text={d.department_name}
                  tooltip={`${d.department_code} — ${d.department_name}`}
                  maxWidth={160}
                  className="opacity-75"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Aggregated Graphs Row 1: Department Comparison & K-Level Performance */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ui-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge"><Building2 className="h-4 w-4" /></div>
              <div>
                <h4 className="section-ti text-sm">
                  {parentFocus === "ALL"
                    ? "Department-Wise CIA, MCQ & Delivery Comparison"
                    : `Department-Wise ${parentFocus.replace("_", " ")} Contribution`}
                </h4>
                <p className="section-mini-cap">Aggregated across selected departments</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {(["ALL", "CIA", "MCQ", "K_LEVEL", "CO", "PO", "PSO", "SYLLABUS"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setParentFocus(f)}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                    parentFocus === f
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {f === "ALL" ? "All" : f === "K_LEVEL" ? "K-Level" : f === "SYLLABUS" ? "Syllabus" : f}
                </button>
              ))}
            </div>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={deptOptions} series={deptSeries} type="bar" height={240} width="100%" />
          </div>
        </div>

        <div className="ui-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge"><Layers className="h-4 w-4" /></div>
              <div>
                <h4 className="section-ti text-sm">Institution K-Level Performance (CIA vs MCQ &amp; Viva)</h4>
                <p className="section-mini-cap">Aggregated cognitive mastery across all departments</p>
              </div>
            </div>
            <button type="button" onClick={() => setParentFocus("K_LEVEL")} className="ui-btn-secondary-sm cursor-pointer">
              <span>Narrow Dept</span>
            </button>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={kOptions} series={kSeries} type="bar" height={240} width="100%" />
          </div>
        </div>
      </div>

      {/* Aggregated Graphs Row 2: CO Attainment & Standard 12 PO Attainment */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ui-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge"><Target className="h-4 w-4" /></div>
              <div>
                <h4 className="section-ti text-sm">Institution CO Attainment (CO1–CO5)</h4>
                <p className="section-mini-cap">Aggregated Course Outcome attainment</p>
              </div>
            </div>
            <button type="button" onClick={() => setParentFocus("CO")} className="ui-btn-secondary-sm cursor-pointer">
              <span>Narrow Dept</span>
            </button>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={coOptions} series={coSeries} type="bar" height={240} width="100%" />
          </div>
        </div>

        <div className="ui-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge"><Award className="h-4 w-4" /></div>
              <div>
                <h4 className="section-ti text-sm">Institution PO Attainment (All 12 Standard POs)</h4>
                <p className="section-mini-cap">PO1–PO12 aggregated across all departments</p>
              </div>
            </div>
            <button type="button" onClick={() => setParentFocus("PO")} className="ui-btn-secondary-sm cursor-pointer">
              <span>Narrow Dept</span>
            </button>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={poOptions} series={poSeries} type="bar" height={240} width="100%" />
          </div>
        </div>
      </div>

      {/* Row 2b: Institution PSO Attainment + Syllabus Coverage & Low-Coverage Classes (syllabus_completions) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ui-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge"><Award className="h-4 w-4" /></div>
              <div>
                <h4 className="section-ti text-sm">Institution PSO Attainment (PSO1–PSO3)</h4>
                <p className="section-mini-cap">Program Specific Outcomes aggregated across departments</p>
              </div>
            </div>
            <button type="button" onClick={() => setParentFocus("PSO")} className="ui-btn-secondary-sm cursor-pointer">
              <span>Narrow Dept</span>
            </button>
          </div>
          <div className="ui-subcard space-y-2.5">
            {psoList.length > 0 ? (
              psoList.map((pso: any) => (
                <div key={pso.pso} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{pso.pso}</span>
                    <span className={pso.is_attained ? "ui-badge-success" : "ui-badge-warning"}>
                      {pso.percentage !== null && pso.percentage !== undefined ? `${pso.percentage}%` : "—"}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pso.is_attained ? "bg-emerald-600" : "bg-amber-500"}`}
                      style={{ width: `${Math.min(100, pso.percentage || 0)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="no-content-text py-8 text-center">No PSO attainment data available.</p>
            )}
          </div>
        </div>

        <div className="ui-card space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge"><Layers className="h-4 w-4" /></div>
              <div>
                <h4 className="section-ti text-sm">Low Syllabus Coverage Classes (&lt; {syllabusThreshold}%)</h4>
                <p className="section-mini-cap">
                  From <code className="font-mono">syllabus_completions</code> • Inst Avg: <strong>{summary.avg_syllabus_pct ?? 0}%</strong>
                </p>
              </div>
            </div>
            <button type="button" onClick={() => setParentFocus("SYLLABUS")} className="ui-btn-secondary-sm cursor-pointer">
              <span>Narrow Dept</span>
            </button>
          </div>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {lowSyllabusClasses.length > 0 ? (
              lowSyllabusClasses.map((cl: any) => (
                <button
                  key={`${cl.department_id}-${cl.instance_id}`}
                  type="button"
                  onClick={() => openDepartmentDrilldown({ department_id: cl.department_id, department_name: cl.department_name, department_code: cl.department_code })}
                  className="w-full ui-subcard !p-2.5 flex items-center justify-between gap-2 text-left text-xs border-rose-200/70 bg-rose-50/40 hover:bg-rose-50 dark:border-rose-900/40 dark:bg-rose-950/20 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate text-slate-900 dark:text-white">{cl.course_code} • {cl.instance_name}</div>
                    <div className="text-[10px] text-slate-500 truncate">{cl.department_code} • {cl.faculty_name} ({cl.completed_topics ?? 0}/{cl.total_topics ?? 0})</div>
                  </div>
                  <span className="font-extrabold text-rose-600 shrink-0">{cl.syllabus_coverage_pct ?? 0}%</span>
                </button>
              ))
            ) : (
              <p className="no-content-text py-8 text-center text-emerald-600">All classrooms across departments have ≥ {syllabusThreshold}% syllabus coverage.</p>
            )}
          </div>
        </div>
      </div>

      {/* Instructor Performance Graph + Principal Suggestions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ui-card space-y-3">
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge"><GraduationCap className="h-4 w-4" /></div>
            <div>
              <h4 className="section-ti text-sm">Instructor Performance (CIA, MCQ &amp; Delivery/Attendance)</h4>
              <p className="section-mini-cap">Comparing top-performing vs lagging instructors</p>
            </div>
          </div>
          <div className="ui-subcard h-64">
            {topInstructors.length > 0 ? (
              <ReactApexChart options={instOptions} series={instSeries} type="bar" height={240} width="100%" />
            ) : (
              <p className="no-content-text py-20 text-center">No instructor classroom telemetry available</p>
            )}
          </div>
        </div>

        <div className="ui-card space-y-3">
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge"><Sparkles className="h-4 w-4" /></div>
            <div>
              <h4 className="section-ti text-sm">Principal Actionable Suggestions</h4>
              <p className="section-mini-cap">Based on instructor outcomes, K-levels, CO/PO &amp; delivery pacing</p>
            </div>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {suggestions.length > 0 ? (
              suggestions.map((s, idx) => (
                <div key={idx} className="ui-subcard !p-3 space-y-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{s.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{s.detail}</p>
                </div>
              ))
            ) : (
              <p className="no-content-text py-8 text-center">No suggestions flagged right now.</p>
            )}
          </div>
        </div>
      </div>

      {/* Batch-Wise Institutional Performance */}
      {filteredBatches.length > 0 && (
        <div className="ui-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="ui-icon-badge"><Layers className="h-4 w-4" /></div>
              <div>
                <h4 className="section-ti text-sm">Batch-Wise Institutional Performance</h4>
                <p className="section-mini-cap">
                  CIA (confirmed_student_marks) &amp; MCQ (test_answers) performance across student batches
                  {selectedBatch !== "ALL" ? ` • Narrowed to ${selectedBatch}` : ""}
                </p>
              </div>
            </div>
            <span className="ui-badge-code">{filteredBatches.length} Batches</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {filteredBatches.map((b) => (
              <div key={b.batch_id} className="ui-subcard !p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-900 dark:text-white">{b.batch_name}</span>
                  <span className="ui-badge-info">{b.student_count ?? 0} students</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center border-t border-slate-100 pt-2 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-extrabold text-indigo-600">{b.cia_avg_pct !== null && b.cia_avg_pct !== undefined ? `${b.cia_avg_pct}%` : "—"}</div>
                    <div className="text-[10px] text-slate-500">CIA Avg</div>
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-emerald-600">{b.mcq_avg_pct !== null && b.mcq_avg_pct !== undefined ? `${b.mcq_avg_pct}%` : "—"}</div>
                    <div className="text-[10px] text-slate-500">MCQ Avg</div>
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-purple-600">{b.combined_score !== null && b.combined_score !== undefined ? `${b.combined_score}%` : "—"}</div>
                    <div className="text-[10px] text-slate-500">Combined</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Institution Pulling Up / Pulling Down + Key Insights */}
      {(topPerformers.length > 0 || topDips.length > 0 || keyInsights.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Pulling Up */}
          <div className="ui-card space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="h-4 w-4 text-emerald-600" />
                <h4 className="section-ti text-sm">Classrooms Pulling Up</h4>
              </div>
              <span className="ui-badge-success">{topPerformers.length}</span>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {topPerformers.length === 0 ? (
                <p className="no-content-text py-6 text-center">No positive outliers above +{outlierAnalysis?.upper_threshold ?? ""}%</p>
              ) : (
                topPerformers.map((p, idx) => (
                  <div key={idx} className="ui-subcard !p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{p.course_code} • {p.instance_name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{p.department_code} • {p.faculty_name}</div>
                    </div>
                    <span className="font-extrabold text-emerald-600 shrink-0">{p.score_pct}% (+{p.delta_from_mean}%)</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Pulling Down */}
          <div className="ui-card space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowDownRight className="h-4 w-4 text-rose-600" />
                <h4 className="section-ti text-sm">Classrooms Pulling Down</h4>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold">{topDips.length}</span>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {topDips.length === 0 ? (
                <p className="no-content-text py-6 text-center">No classrooms below {outlierAnalysis?.lower_threshold ?? ""}%</p>
              ) : (
                topDips.map((d, idx) => (
                  <div key={idx} className="ui-subcard !p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{d.course_code} • {d.instance_name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{d.department_code} • {d.faculty_name}</div>
                    </div>
                    <span className="font-extrabold text-rose-600 shrink-0">{d.score_pct}% ({d.delta_from_mean}%)</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Key Insights */}
          <div className="ui-card space-y-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h4 className="section-ti text-sm">Institutional Key Insights</h4>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {keyInsights.length === 0 ? (
                <p className="no-content-text py-6 text-center">No insights available.</p>
              ) : (
                keyInsights.map((ins, idx) => (
                  <div key={idx} className="ui-subcard !p-2.5 space-y-1 text-xs">
                    <div className="font-bold text-slate-900 dark:text-white">{ins.title}</div>
                    <p className="text-slate-600 dark:text-slate-300">{ins.description}</p>
                    {ins.detail && <p className="text-[11px] text-slate-500">{ins.detail}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clickable Department Cards (Contribution Impact + Narrow Down) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredDepts.map((d) => (
          <button
            key={d.department_id}
            type="button"
            onClick={() => openDepartmentDrilldown(d)}
            className="ui-card text-left transition hover:border-indigo-400 hover:shadow-md cursor-pointer space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="ui-badge-code">{d.department_code}</span>
                <h4 className="section-ti mt-1">{d.department_name}</h4>
                <p className="section-mini-cap">
                  {d.courses_count} courses • {d.classrooms_count} classrooms • {d.students_count} students
                </p>
              </div>
              <span className="ui-btn-secondary-sm shrink-0">
                <span>Narrow Down</span>
                <ChevronRight className="h-3 w-3" />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <div>
                <div className="text-base font-extrabold text-indigo-600">{d.cia_avg_pct ?? "—"}%</div>
                <div className="text-[10px] text-slate-500">CIA Avg</div>
              </div>
              <div>
                <div className="text-base font-extrabold text-emerald-600">{d.mcq_avg_pct ?? "—"}%</div>
                <div className="text-[10px] text-slate-500">MCQ &amp; Viva Avg</div>
              </div>
              <div>
                <div className="text-base font-extrabold text-purple-600">{d.po_attainment_pct ?? "—"}%</div>
                <div className="text-[10px] text-slate-500">PO Avg (12 POs)</div>
              </div>
            </div>

            {d.cia_impact_text && (
              <div className="flex items-start gap-1.5 rounded-lg bg-indigo-50/60 p-2 text-xs text-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
                {(d.cia_contribution_delta ?? 0) >= 0 ? (
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <ArrowDownRight className="h-4 w-4 shrink-0 text-rose-600" />
                )}
                <span>{d.cia_impact_text}</span>
              </div>
            )}
          </button>
        ))}
      </div>

    </div>
  );
}
