import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import {
  BookOpen,
  Users,
  ShieldCheck,
  UserCheck,
  RefreshCw,
  Layers,
  Filter,
  X,
  Plus,
} from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import { Success, Failure, getAuthUser } from "@/utils/function.utils";
import IconSearch from "@/components/Icon/IconSearch";
import IconPlus from "@/components/Icon/IconPlus";
import AcademicTable from "@/components/common-components/TableComponent";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import { makeCourseOfferingColumns } from "@/components/course-offering/courseOfferingColumns";
import CourseOfferingModal from "@/components/course-offering/CourseOfferingModal";
import PrivateRouter from "@/hook/privateRouter";
import Models from "@/imports/models.import";

export interface AssignedCourseItem {
  id: number;
  course_code: string;
  course_title: string;
  department_name?: string;
  programme_name?: string;
  semester?: number | string;
  academic_year?: string;
  batch?: string;
  role: string;
  is_coordinator: boolean;
  is_instructor: boolean;
  role_type: "coordinator" | "instructor";
  instances_count?: number;
  students_count?: number;
}

const ACTIVE_FILTER_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "inactive", label: "Inactive" },
  { value: "all", label: "All Status" },
];

const SEMESTER_OPTIONS = [
  { label: "All Semesters", value: "all" },
  { label: "Semester 1", value: "1" },
  { label: "Semester 2", value: "2" },
  { label: "Semester 3", value: "3" },
  { label: "Semester 4", value: "4" },
  { label: "Semester 5", value: "5" },
  { label: "Semester 6", value: "6" },
  { label: "Semester 7", value: "7" },
  { label: "Semester 8", value: "8" },
];

const CourseOfferingPage = () => {
  const dispatch = useDispatch();
  const router = useRouter();
  const authUser = getAuthUser();

  // ── State ──────────────────────────────────────────────────────────────────
  const [assignedCourses, setAssignedCourses] = useState<AssignedCourseItem[]>([]);
  const [allInstances, setAllInstances] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  // Filters
  const [search, setSearch] = useState<string>("");
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [activeFilter, setActiveFilter] = useState<string>("active");
  const [ownershipFilter, setOwnershipFilter] = useState<"all" | "my_creations" | "others">("all");

  // Modal State
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editRow, setEditRow] = useState<any>(null);

  useEffect(() => {
    dispatch(setPageTitle("Classrooms"));
  }, [dispatch]);

  // Sync URL query with course filter if provided
  useEffect(() => {
    if (!router.isReady) return;
    const cid = router.query.course_id;
    if (cid && typeof cid === "string") {
      setSelectedCourseFilter(cid);
    }
  }, [router.isReady, router.query.course_id]);

  // ── Helper: User Ownership Check ──────────────────────────────────────────
  const authId = authUser?.id !== undefined && authUser?.id !== null ? String(authUser.id) : null;
  const authReg = authUser?.register_number ? String(authUser.register_number).toLowerCase().trim() : null;
  const authEmail = authUser?.email ? String(authUser.email).toLowerCase().trim() : null;

  const isSelfCreation = useCallback(
    (r: any): boolean => {
      if (r.created_by_id !== undefined && r.created_by_id !== null && authId) {
        if (String(r.created_by_id) === authId) return true;
      }
      if (r.created_by_register_number && authReg) {
        if (String(r.created_by_register_number).toLowerCase().trim() === authReg) return true;
      }
      if (r.created_by_email && authEmail) {
        if (String(r.created_by_email).toLowerCase().trim() === authEmail) return true;
      }
      return false;
    },
    [authId, authReg, authEmail]
  );

  // ── Fetch Assigned Courses & All User Instances ────────────────────────────
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const userId = authUser?.id || 1;

      // 1. Fetch Assigned Courses
      let rawCourses: any[] = [];
      try {
        const res: any = await Models.course.my_assigned_courses({ faculty_id: userId });
        if (res?.courses && Array.isArray(res.courses)) {
          rawCourses = res.courses;
        } else if (Array.isArray(res)) {
          rawCourses = res;
        }
      } catch (e) {
        console.warn("my_assigned_courses failed, trying faculty_dashboard_overview:", e);
      }

      if (rawCourses.length === 0) {
        try {
          const res2: any = await Models.course.faculty_dashboard_overview({
            faculty_id: userId,
            coordinator_id: userId,
          });
          if (res2?.courses && Array.isArray(res2.courses)) {
            rawCourses = res2.courses;
          } else if (Array.isArray(res2)) {
            rawCourses = res2;
          }
        } catch (e2) {
          console.warn("faculty_dashboard_overview fallback failed:", e2);
        }
      }

      const seenCourseIds = new Set<number>();
      const normalizedCourses: AssignedCourseItem[] = [];

      for (const c of rawCourses) {
        const cid = Number(c.course_id || c.id);
        if (!cid || seenCourseIds.has(cid)) continue;
        seenCourseIds.add(cid);

        const roleStr = c.assigned_role || c.faculty_role || c.role || "Course Instructor";
        const isCoord =
          roleStr.toLowerCase().includes("coordinator") ||
          c.role_type === "coordinator" ||
          c.is_coordinator === true;
        const isInst =
          roleStr.toLowerCase().includes("instructor") ||
          c.role_type === "instructor" ||
          isCoord;

        normalizedCourses.push({
          id: cid,
          course_code: c.course_code || c.code || `COURSE-${cid}`,
          course_title: c.course_title || c.title || c.name || "Academic Course",
          department_name: c.department_name || c.department || "Academic Department",
          programme_name: c.programme_name || c.programme || "B.Tech",
          semester: c.semester,
          academic_year: c.academic_year || "2026-2027",
          batch: c.batch || "",
          role: roleStr,
          is_coordinator: isCoord,
          is_instructor: isInst,
          role_type: isCoord ? "coordinator" : "instructor",
          instances_count: c.instances_count || c.sections_count || c.total_sections || 0,
          students_count: c.total_students || c.students_count || c.enrolled_students_count || 0,
        });
      }

      setAssignedCourses(normalizedCourses);

      // Build course lookup map for enrichment
      const courseMap = new Map<number, AssignedCourseItem>();
      normalizedCourses.forEach((c) => courseMap.set(c.id, c));

      // 2. Fetch Instances: Global list + assigned courses fallback
      let rawInstances: any[] = [];
      try {
        const globalRes: any = await Models.course_instance.list({ limit: 500 });
        const list = Array.isArray(globalRes) ? globalRes : globalRes?.data ?? globalRes?.results ?? [];
        if (list.length > 0) {
          rawInstances = list;
        }
      } catch (e) {
        console.warn("Global course_instance.list failed, fetching per assigned course:", e);
      }

      // If global list is empty or returned no instances, fetch per assigned course in parallel
      if (rawInstances.length === 0 && normalizedCourses.length > 0) {
        const perCourseResults = await Promise.all(
          normalizedCourses.map((c) =>
            Models.course_instance.list({ course_id: c.id }).catch(() => [])
          )
        );
        const collected: any[] = [];
        perCourseResults.forEach((res: any, idx) => {
          const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
          list.forEach((item: any) => {
            collected.push({
              ...item,
              course_id: item.course_id || normalizedCourses[idx]?.id,
              course_code: item.course_code || normalizedCourses[idx]?.course_code,
              course_title: item.course_title || normalizedCourses[idx]?.course_title,
              programme_name: item.programme_name || normalizedCourses[idx]?.programme_name,
              department_name: item.department_name || normalizedCourses[idx]?.department_name,
            });
          });
        });
        rawInstances = collected;
      }

      // 3. Deduplicate and normalize instances
      const seenInstanceIds = new Set<any>();
      const normalizedInstances: any[] = [];

      for (const inst of rawInstances) {
        const iid = inst.id || inst.course_instance_id;
        if (!iid || seenInstanceIds.has(iid)) continue;
        seenInstanceIds.add(iid);

        const matchedCourse = inst.course_id ? courseMap.get(Number(inst.course_id)) : null;

        normalizedInstances.push({
          ...inst,
          id: iid,
          course_id: inst.course_id ?? matchedCourse?.id,
          course_code: inst.course_code || matchedCourse?.course_code || `CRS-${inst.course_id || ""}`,
          course_title:
            inst.course_title ||
            matchedCourse?.course_title ||
            inst.course_instance_name ||
            "Course Delivery",
          programme_name:
            inst.programme_name ||
            matchedCourse?.programme_name ||
            inst.programme ||
            "B.Tech",
          department_name:
            inst.department_name ||
            matchedCourse?.department_name ||
            inst.department ||
            "Department",
          semester: inst.semester ?? matchedCourse?.semester ?? 1,
        });
      }

      setAllInstances(normalizedInstances);
      setLastRefreshed(new Date());
    } catch (err: any) {
      console.error("Failed to load classrooms data:", err);
      Failure(typeof err === "string" ? err : err?.message || "Failed to load classrooms.");
    } finally {
      setLoading(false);
    }
  }, [authUser?.id]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // ── Actions ────────────────────────────────────────────────────────────────
  const openCreate = () => {
    setEditRow(null);
    setModalOpen(true);
  };

  const openEdit = (row: any) => {
    setEditRow(row);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditRow(null);
  };

  const handleManageStudents = (row: any) => {
    const courseId = row.course_id || "";
    router.push(`/neurobe/student-enrollment?instance_id=${row.id}&course_id=${courseId}`);
  };

  const handleRowClick = (arg: any) => {
    const row = arg && typeof arg === "object" && "record" in arg ? arg.record : arg;
    if (!row) return;
    const courseId = row.course_id ?? 1;
    const instanceId = row.id ?? row.course_instance_id;
    if (instanceId) {
      router.push(`/neurobe/course-instance/${instanceId}?courseId=${courseId}`);
    }
  };

  const handleToggleArchive = async (row: any) => {
    try {
      setLoading(true);
      const nextArchived = !row.is_archived;
      await Models.course_instance.update(row.id, {
        ...row,
        is_archived: nextArchived,
        is_active: nextArchived ? false : (row.is_active ?? true),
      });
      Success(nextArchived ? "Course Classroom archived" : "Course Classroom unarchived");
      await fetchAllData();
    } catch (error: any) {
      Failure(typeof error === "string" ? error : error?.message || "Failed to update archive status");
      setLoading(false);
    }
  };

  // ── Metrics & Counts ───────────────────────────────────────────────────────
  const myCreationsCount = useMemo(
    () => allInstances.filter((r) => isSelfCreation(r)).length,
    [allInstances, isSelfCreation]
  );
  const othersCount = useMemo(
    () => allInstances.filter((r) => !isSelfCreation(r)).length,
    [allInstances, isSelfCreation]
  );
  const totalCount = allInstances.length;

  // ── Filter Options ─────────────────────────────────────────────────────────
  const courseFilterOptions = useMemo(() => {
    const options = [{ value: "all", label: `All Assigned Courses (${assignedCourses.length})` }];
    assignedCourses.forEach((c) => {
      options.push({
        value: String(c.id),
        label: `${c.course_code} - ${c.course_title}`,
      });
    });
    return options;
  }, [assignedCourses]);

  const activeSelectedCourse = useMemo(() => {
    if (selectedCourseFilter === "all") return null;
    return assignedCourses.find((c) => String(c.id) === String(selectedCourseFilter)) || null;
  }, [assignedCourses, selectedCourseFilter]);

  // ── Filtered Instances ────────────────────────────────────────────────────
  const filteredInstances = useMemo(() => {
    return allInstances.filter((r: any) => {
      // 1. Ownership Scope filter
      if (ownershipFilter === "my_creations" && !isSelfCreation(r)) {
        return false;
      }
      if (ownershipFilter === "others" && isSelfCreation(r)) {
        return false;
      }

      // 2. Course filter
      if (selectedCourseFilter !== "all") {
        if (String(r.course_id) !== String(selectedCourseFilter)) {
          return false;
        }
      }

      // 3. Semester filter
      if (semesterFilter !== "all") {
        if (String(r.semester) !== String(semesterFilter)) {
          return false;
        }
      }

      // 4. Single Active Filter
      if (activeFilter === "active") {
        if (r.is_archived || r.status === "Inactive" || r.is_active === false) {
          return false;
        }
      } else if (activeFilter === "archived") {
        if (!r.is_archived) {
          return false;
        }
      } else if (activeFilter === "inactive") {
        if (r.is_active !== false && r.status !== "Inactive" && !r.is_archived) {
          return false;
        }
      }

      // 5. Search query
      const s = search.trim().toLowerCase();
      if (s) {
        const courseTitle = (r.course_title || "").toLowerCase();
        const instanceName = (r.course_instance_name || r.course || "").toLowerCase();
        const courseCode = (r.course_code || r.code || "").toLowerCase();
        const createdBy = (r.created_by_name || r.created_by || "").toLowerCase();
        const prog = (r.programme_name || "").toLowerCase();
        const sec = (r.section || "").toLowerCase();

        const matches =
          courseTitle.includes(s) ||
          instanceName.includes(s) ||
          courseCode.includes(s) ||
          createdBy.includes(s) ||
          prog.includes(s) ||
          sec.includes(s);

        if (!matches) return false;
      }

      return true;
    });
  }, [
    allInstances,
    ownershipFilter,
    selectedCourseFilter,
    semesterFilter,
    activeFilter,
    search,
    isSelfCreation,
  ]);

  const hasActiveFilters =
    search.trim() !== "" ||
    selectedCourseFilter !== "all" ||
    semesterFilter !== "all" ||
    activeFilter !== "active" ||
    ownershipFilter !== "all";

  const clearAllFilters = () => {
    setSearch("");
    setSelectedCourseFilter("all");
    setSemesterFilter("all");
    setActiveFilter("active");
    setOwnershipFilter("all");
  };

  return (
    <div className="min-h-screen space-y-4 pb-8">
      {/* ── Compact Top Header ───────────────────────────────────────────── */}
      <div className="ui-card !py-2 !px-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <Layers className="h-5 w-5 text-[#2E24F6] shrink-0" />
          <h1 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
            Classrooms
          </h1>
          <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 shrink-0">
            {totalCount} Total
          </span>
          {lastRefreshed && (
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              • Synced{" "}
              {lastRefreshed.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => router.push("/neurobe/student-enrollment")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Enroll Students</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E24F6] hover:bg-[#2319d4] text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer transition"
          >
            <IconPlus className="h-3.5 w-3.5" />
            <span>Create Classroom</span>
          </button>
        </div>
      </div>

      {/* ── Summary Stat Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTabCard
          icon={<Layers className="h-8 w-8 shrink-0 text-color2 dark:text-indigo-400" />}
          label="Total Classrooms"
          subLabel="All Deliveries"
          count={totalCount}
          colorTheme="indigo"
          active={ownershipFilter === "all"}
          onClick={() => setOwnershipFilter("all")}
        />
        <StatTabCard
          icon={<UserCheck className="h-8 w-8 shrink-0 text-purple-600 dark:text-purple-400" />}
          label="My Created"
          subLabel="Owned by Me"
          count={myCreationsCount}
          colorTheme="purple"
          active={ownershipFilter === "my_creations"}
          onClick={() => setOwnershipFilter("my_creations")}
        />
        <StatTabCard
          icon={<ShieldCheck className="h-8 w-8 shrink-0 text-cyan-600 dark:text-cyan-400" />}
          label="Other Instructors"
          subLabel="Shared & Collaborators"
          count={othersCount}
          colorTheme="cyan"
          active={ownershipFilter === "others"}
          onClick={() => setOwnershipFilter("others")}
        />
        <StatTabCard
          icon={<BookOpen className="h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400" />}
          label="Assigned Courses"
          subLabel="Active Subjects"
          count={assignedCourses.length}
          colorTheme="emerald"
        />
      </div>

      {/* ── Workspace Canvas: Unified Filters + Table ───────────────────── */}
      <div className="ui-card-bg space-y-4">
        <div className="ui-card-compact flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Ownership Pill Tabs (.ui-tab-bar-in + .ui-tab-pill) */}
            <div className="ui-tab-bar-in !flex-nowrap max-w-full overflow-x-auto scrollbar-thin shrink-0">
              {[
                {
                  key: "all" as const,
                  label: "All Classrooms",
                  count: totalCount,
                  icon: Layers,
                },
                {
                  key: "my_creations" as const,
                  label: "My Created",
                  count: myCreationsCount,
                  icon: UserCheck,
                },
                {
                  key: "others" as const,
                  label: "Other Instructors",
                  count: othersCount,
                  icon: ShieldCheck,
                },
              ].map((item) => {
                const TabIcon = item.icon;
                const active = ownershipFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setOwnershipFilter(item.key)}
                    className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                      active ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                    }`}
                  >
                    <TabIcon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-white" : "text-tabicon"}`} />
                    <span>{item.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active
                          ? "bg-white/20 !text-white"
                          : "bg-[#E8EBFE] !text-[#281EFC] dark:bg-indigo-950/60 dark:!text-indigo-300"
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Box + Refresh */}
            <div className="flex items-center gap-2 flex-1 lg:justify-end min-w-0">
              <div className="ui-search-wrap w-full lg:max-w-[320px] flex-1">
                <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search classrooms, course, faculty..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="ui-search-input !h-9"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={fetchAllData}
                disabled={loading}
                className="ui-btn-secondary-sm !h-9 !px-3 shrink-0 cursor-pointer disabled:opacity-50"
                title="Refresh Classrooms"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin text-[#1D0EFF]" : ""}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          {/* Second Row: StyledSelect Dropdowns + Reset + Record Count */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-tabicon shrink-0" />
              <span className="ui-label uppercase">Course:</span>
              <StyledSelect
                value={selectedCourseFilter}
                onChange={(e) => setSelectedCourseFilter(String(e.target.value || "all"))}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[200px] max-w-[300px]"
              >
                {courseFilterOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="ui-label uppercase">Term:</span>
              <StyledSelect
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(String(e.target.value || "all"))}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[140px]"
              >
                {SEMESTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </StyledSelect>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="ui-label uppercase">Status:</span>
              <StyledSelect
                value={activeFilter}
                onChange={(e) => setActiveFilter(String(e.target.value || "active"))}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[130px]"
              >
                {ACTIVE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </StyledSelect>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="ui-btn-secondary-sm !h-9 !px-3 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}

            <div className="ml-auto">
              <span className="ui-badge-pill !py-1 !px-3">
                Showing <strong className="text-[#1D0EFF] dark:text-indigo-300">{filteredInstances.length}</strong> of {totalCount}
              </span>
            </div>
          </div>
        </div>

        {/* ── Classrooms Table (variant="ui-table") ───────────────────────── */}
        <AcademicTable
          variant="ui-table"
          title="Classrooms Directory"
          subtitle={`(${filteredInstances.length} ${filteredInstances.length === 1 ? "Record" : "Records"})`}
          icon={<Layers className="h-4 w-4" />}
          badgeText={activeSelectedCourse ? activeSelectedCourse.course_code : undefined}
          records={filteredInstances}
          columns={makeCourseOfferingColumns(openEdit, handleManageStudents, handleToggleArchive)}
          loading={loading}
          pageSize={10}
          showPagination={filteredInstances.length > 10}
          paginationLabel="classrooms"
          noRecordsText={
            hasActiveFilters
              ? "No course classrooms match your current filters. Try resetting the filter criteria."
              : "No classrooms found for your assigned courses. Click '+ Create Classroom' to start one."
          }
          onRowClick={handleRowClick}
          rowClassName={() => "cursor-pointer hover:bg-indigo-50/40 dark:hover:bg-slate-800/60 transition-colors"}
        />
      </div>

      {/* ── Course Offering Modal ─────────────────────────────────────────── */}
      <CourseOfferingModal
        open={modalOpen}
        onClose={closeModal}
        onSuccess={() => {
          closeModal();
          fetchAllData();
        }}
        initialData={editRow}
        defaultCourseId={activeSelectedCourse?.id}
        defaultCourseName={
          activeSelectedCourse
            ? `${activeSelectedCourse.course_code} - ${activeSelectedCourse.course_title}`
            : undefined
        }
      />
    </div>
  );
};

export default PrivateRouter(CourseOfferingPage);
