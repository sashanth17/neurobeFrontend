import React, { useEffect, useMemo, useState } from "react";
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

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function PrincipalInstitutionOverview() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  // Tick-box filter for Departments
  const [selectedDeptIds, setSelectedDeptIds] = useState<number[] | null>(null);

  // Drill-down into a specific department (reusing DepartmentFullScreenDashboard)
  const [activeDept, setActiveDept] = useState<any>(null);
  const [deptLoading, setDeptLoading] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [deptData, setDeptData] = useState<any>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    Models.department
      .getInstitutionDashboard()
      .then((res: any) => {
        if (!mounted) return;
        setData(res);
        const depts = res?.departments_comparison || [];
        setSelectedDeptIds(depts.map((d: any) => Number(d.department_id)));
      })
      .catch((err: any) => {
        if (!mounted) return;
        setError(typeof err === "string" ? err : err?.message || "Failed to load institution dashboard.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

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
  const instructors: any[] = data?.instructor_performance || [];
  const suggestions: any[] = data?.principal_suggestions || [];

  // 1. Department Comparison Chart (CIA vs MCQ & Viva)
  const deptSeries = useMemo(
    () => [
      { name: "CIA Avg (%)", data: filteredDepts.map((d) => Number(d.cia_avg_pct ?? 0)) },
      { name: "MCQ & Viva Avg (%)", data: filteredDepts.map((d) => Number(d.mcq_avg_pct ?? 0)) },
      { name: "Syllabus / Delivery (%)", data: filteredDepts.map((d) => Number(d.syllabus_coverage_pct ?? 0)) },
    ],
    [filteredDepts]
  );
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
      legend: { position: "bottom", fontSize: "11px" },
    }),
    [kItems]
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
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs select-none ${
                  checked
                    ? "border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-100"
                    : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleDeptCheckbox(did)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                />
                <span className="font-bold">{d.department_code}</span>
                <span className="opacity-75">{d.department_name}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Aggregated Graphs Row 1: Department Comparison & K-Level Performance */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ui-card space-y-3">
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge"><Building2 className="h-4 w-4" /></div>
            <div>
              <h4 className="section-ti text-sm">Department-Wise CIA, MCQ &amp; Delivery Comparison</h4>
              <p className="section-mini-cap">Aggregated across selected departments</p>
            </div>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={deptOptions} series={deptSeries} type="bar" height={240} width="100%" />
          </div>
        </div>

        <div className="ui-card space-y-3">
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge"><Layers className="h-4 w-4" /></div>
            <div>
              <h4 className="section-ti text-sm">Institution K-Level Performance (CIA vs MCQ &amp; Viva)</h4>
              <p className="section-mini-cap">Aggregated cognitive mastery across all departments</p>
            </div>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={kOptions} series={kSeries} type="bar" height={240} width="100%" />
          </div>
        </div>
      </div>

      {/* Aggregated Graphs Row 2: CO Attainment & Standard 12 PO Attainment */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="ui-card space-y-3">
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge"><Target className="h-4 w-4" /></div>
            <div>
              <h4 className="section-ti text-sm">Institution CO Attainment (CO1–CO5)</h4>
              <p className="section-mini-cap">Aggregated Course Outcome attainment</p>
            </div>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={coOptions} series={coSeries} type="bar" height={240} width="100%" />
          </div>
        </div>

        <div className="ui-card space-y-3">
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge"><Award className="h-4 w-4" /></div>
            <div>
              <h4 className="section-ti text-sm">Institution PO Attainment (All 12 Standard POs)</h4>
              <p className="section-mini-cap">PO1–PO12 aggregated across all departments</p>
            </div>
          </div>
          <div className="ui-subcard h-64">
            <ReactApexChart options={poOptions} series={poSeries} type="bar" height={240} width="100%" />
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
