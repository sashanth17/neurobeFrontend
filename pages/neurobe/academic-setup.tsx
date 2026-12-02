import { useEffect, useMemo, useRef } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import { Settings, Building2, GraduationCap, Calendar, BookOpen, Target, RefreshCw } from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import { useSetState, Success, Failure, showDeleteAlert, getOrganizationId } from "@/utils/function.utils";
import IconSearch from "@/components/Icon/IconSearch";
import IconPlus from "@/components/Icon/IconPlus";
import PageHeader from "@/components/common-components/PageHeader";
import StatTabCard from "@/components/academic-setup/StatTabCard";

import {
  MOCK_DEPARTMENTS,
  makeDepartmentColumns,
  MOCK_PROGRAMMES,
  makeProgrammeColumns,
  MOCK_BATCHES,
  makeBatchColumns,
  MOCK_COURSES,
  makeCourseColumns,
  MOCK_PSOS,
  makePSOColumns,
} from "@/components/academic-setup/tableColumns";
import {
  CreateCourseModal,
  CreateDepartmentModal,
  CreateProgrammeModal,
  CreateBatchModal,
  CreatePSOModal,
} from "@/components/academic-setup/AddModals";
import PrivateRouter from "@/hook/privateRouter";
import TableComponent from "@/components/common-components/TableComponent";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import Models from "@/imports/models.import";
import useDebounce from "@/hook/useDebounce";

const TABS = [
  {
    key: "departments",
    label: "Departments",
    subLabel: "Academic Divisions",
    colorTheme: "indigo",
    icon: Building2,
    count: 0,
  },
  {
    key: "programmes",
    label: "Programmes",
    subLabel: "Degrees & Majors",
    colorTheme: "cyan",
    icon: GraduationCap,
    count: 0,
  },
  {
    key: "batches",
    label: "Batches",
    subLabel: "Academic Batches",
    colorTheme: "amber",
    icon: Calendar,
    count: 0,
  },
  {
    key: "courses",
    label: "Courses",
    subLabel: "Course Catalog",
    colorTheme: "purple",
    icon: BookOpen,
    count: 0,
  },
  {
    key: "psos",
    label: "PSOs",
    subLabel: "Programme Specific Outcomes",
    colorTheme: "emerald",
    icon: Target,
    count: 6,
  },
];

const STATUS_OPTIONS = [
  { value: "all_status", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
];

const ADD_LABELS: Record<string, string> = {
  departments: "Add Department",
  programmes: "Add Programme",
  batches: "Add Batch",
  courses: "Add Courses",
  psos: "Add PSO",
};

const AcademicSetup = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  const [state, setState] = useSetState({
    activeTab: "departments",
    search: "",
    statusFilter: { value: "all_status", label: "All Statuses" },
    deptFilter: "All Departments",
    loading: false,
    submitting: false,
    showModal: false,
    editRow: null as any,
    departmentList: null as any[] | null,
    programmeList: null as any[] | null,
    batchList: null as any[] | null,
    courseList: null as any[] | null,
    psoList: null as any[] | null,
    statCount: null as any,
  });

  const debouncedSearch = useDebounce(state.search, 500);
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    if (router.isReady) {
      const tabParam = router.query.tab as string;
      const editIdParam = router.query.edit_id as string;
      const codeParam = router.query.code as string;

      if (tabParam === "courses" || editIdParam || codeParam) {
        setState({ activeTab: "courses" });
      } else if (tabParam) {
        const validTabs = ["departments", "programmes", "batches", "courses", "psos"];
        if (validTabs.includes(tabParam)) {
          setState({ activeTab: tabParam });
        }
      }
    }
  }, [router.isReady, router.query.tab, router.query.edit_id, router.query.code]);

  useEffect(() => {
    dispatch(setPageTitle("Academic Setup"));
    // Pre-load departments, programmes, and stats so dashboard cards and dropdowns are populated immediately
    statCount();
    getDepartmentList();
    getProgrammeList();
  }, []);

  useEffect(() => {
    if (state.activeTab === "departments") {
      getDepartmentList();
    } else if (state.activeTab === "programmes") {
      getProgrammeList();
    } else if (state.activeTab === "batches") {
      getBatchList();
    } else if (state.activeTab === "courses") {
      getCourseList();
    } else if (state.activeTab === "psos") {
      getPsoList();
    }
  }, [debouncedSearch, state.statusFilter?.value, state.activeTab]);

  // ── filter helpers ─────────────────────────────────────────────────────────
  const bySearch = (row: any, keys: string[]) => {
    const s = state.search.toLowerCase();
    return (
      !s ||
      keys.some((k) =>
        String(row[k] ?? "")
          .toLowerCase()
          .includes(s)
      )
    );
  };
  const byStatus = (row: any) => {
    const filterVal = state.statusFilter?.value;
    if (!filterVal || filterVal === "all_status") return true;
    return String(row.status ?? "").toLowerCase() === filterVal.toLowerCase();
  };
  const byDept = (row: any) => {
    if (state.deptFilter === "All Departments") return true;
    const deptName = row.department_name || row.department?.department_name || row.department;
    return deptName === state.deptFilter;
  };

  // ── modal helpers ──────────────────────────────────────────────────────────
  const openCreate = () => setState({ showModal: true, editRow: null });
  const openEdit = (row: any) => setState({ showModal: true, editRow: row });
  const closeModal = () => {
    setState({ showModal: false, editRow: null });
    // Clear edit_id / code from URL if present so modal does not auto re-open
    if (router.query.edit_id || router.query.code) {
      const { edit_id, code, ...restQuery } = router.query;
      router.replace(
        {
          pathname: router.pathname,
          query: restQuery,
        },
        undefined,
        { shallow: true }
      );
    }
  };

  // ── Select Options derived from Live Lists (Memoized to prevent render loops) ──
  const departmentOptions = useMemo(
    () =>
      (state.departmentList ?? []).map((d: any) => ({
        value: d.id,
        label: d.department_name || d.name || d.department_short_name || d.code || `Department ${d.id}`,
      })),
    [state.departmentList]
  );

  const programmeOptions = useMemo(
    () =>
      (state.programmeList ?? []).map((p: any) => ({
        value: p.id,
        label: p.programme_name || p.name || p.short_name || p.code || `Programme ${p.id}`,
      })),
    [state.programmeList]
  );


  const bodyData = (searchVal = debouncedSearch) => {
    let body: any = {
      organization_id: getOrganizationId(),
    };
    if (searchVal) {
      body.search = searchVal;
    }
    const statusVal = state.statusFilter?.value;
    if (statusVal && statusVal !== "all_status") {
      body.status = statusVal;
    }
    return body;
  };

  // ── GET Lists ──────────────────────────────────────────────────────────────

  const statCount = async () => {
    try {
      const res = await Models.stats.academic_setup(getOrganizationId());
      setState({
        statCount: res,
      });
    } catch (error) {
      console.log("stat count error", error);
    }
  };


  const getDepartmentList = async (searchVal?: string) => {
    try {
      if (state.activeTab === "departments") setState({ loading: true });
      const body = bodyData(searchVal !== undefined ? searchVal : debouncedSearch);
      const res: any = await Models.department.list(body, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
      setState({
        departmentList: list,
        loading: false,
      });
    } catch (error) {
      console.log("department error", error);
      setState({ loading: false });
    }
  };

  const getProgrammeList = async (searchVal?: string) => {
    try {
      if (state.activeTab === "programmes") setState({ loading: true });
      const body = bodyData(searchVal !== undefined ? searchVal : debouncedSearch);
      const res: any = await Models.programme.list(body, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
      setState({
        programmeList: list,
        loading: false,
      });
    } catch (error) {
      console.log("programme error", error);
      setState({ loading: false });
    }
  };

  const getBatchList = async (searchVal?: string) => {
    try {
      setState({ loading: true });
      const body = bodyData(searchVal !== undefined ? searchVal : debouncedSearch);
      const res: any = await Models.batch.list(body, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
      setState({
        batchList: list,
        loading: false,
      });
    } catch (error) {
      console.log("batch error", error);
      setState({ loading: false });
    }
  };

  const getCourseList = async (searchVal?: string) => {
    try {
      setState({ loading: true });
      const body = bodyData(searchVal !== undefined ? searchVal : debouncedSearch);
      const res: any = await Models.course.list(body, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];

      const enrichedList = await Promise.all(
        list.map(async (c: any) => {
          try {
            const assignRes: any = await Models.faculty.getCourseAssignments(c.id);
            const coordFacultyId = assignRes?.coordinator?.faculty_id || c.coordinator_id || null;
            return {
              ...c,
              coordinator_name: assignRes?.coordinator?.name
                ? `${assignRes.coordinator.name}${assignRes.coordinator.register_number ? ` (${assignRes.coordinator.register_number})` : ""}`
                : c.coordinator_name || null,
              coordinator_id: coordFacultyId,
              instructors:
                Array.isArray(assignRes?.instructors) && assignRes.instructors.length > 0
                  ? assignRes.instructors
                    .filter((ins: any) => !coordFacultyId || (ins.faculty_id || ins.id) !== coordFacultyId)
                    .map((ins: any) => ({
                      ...ins,
                      name: ins.name
                        ? `${ins.name}${ins.register_number ? ` (${ins.register_number})` : ""}`
                        : ins.email || `Faculty #${ins.faculty_id}`,
                    }))
                  : c.instructor_name
                    ? [{ name: c.instructor_name }]
                    : [],
            };
          } catch {
            return c;
          }
        })
      );

      // Auto-open Edit Course modal once if edit_id or code query parameter is passed
      const editIdParam = router.query.edit_id ? String(router.query.edit_id) : null;
      const codeParam = router.query.code ? String(router.query.code) : null;

      let targetCourse: any = null;
      if ((editIdParam || codeParam) && !autoOpenedRef.current) {
        targetCourse = enrichedList.find((c: any) =>
          (editIdParam && String(c.id) === editIdParam) ||
          (codeParam && (String(c.code || "").toLowerCase() === codeParam.toLowerCase() || String(c.course_code || "").toLowerCase() === codeParam.toLowerCase()))
        );
        if (targetCourse) {
          autoOpenedRef.current = true;
        }
      }

      setState({
        courseList: enrichedList,
        loading: false,
        ...(targetCourse ? { showModal: true, editRow: targetCourse } : {}),
      });
    } catch (error) {
      console.log("course error", error);
      setState({ loading: false });
    }
  };

  const getPsoList = async (searchVal?: string) => {
    try {
      setState({ loading: true });
      const body = bodyData(searchVal !== undefined ? searchVal : debouncedSearch);
      const res: any = await Models.pso.list(body, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
      setState({
        psoList: list,
        loading: false,
      });
    } catch (error) {
      console.log("pso error", error);
      setState({ loading: false });
    }
  };

  // ── SAVE Handlers (Create / Update) ────────────────────────────────────────
  const handleSavePSO = async (formData: any) => {
    try {
      setState({ submitting: true });

      if (state.editRow?.id) {
        await Models.pso.update(state.editRow.id, formData);
        Success("PSO updated successfully");
      } else {
        await Models.pso.create(formData);
        Success("PSO created successfully");
      }

      closeModal();
      getPsoList();
      statCount();
    } catch (error: any) {
      Failure(typeof error === "string" ? error : error?.message || "Failed to save PSO");
    } finally {
      setState({ submitting: false });
    }
  };

  const handleDeletePSO = (row: any) => {
    showDeleteAlert(
      async () => {
        try {
          setState({ loading: true });
          await Models.pso.delete(row.id);
          Success("PSO deleted successfully");
          getPsoList();
          statCount();
        } catch (error: any) {
          Failure(typeof error === "string" ? error : error?.message || "Failed to delete PSO");
          setState({ loading: false });
        }
      },
      () => { },
      "Are you sure you want to delete this PSO?"
    );
  };

  const handleSaveDepartment = async (formData: {
    department_name: string;
    department_short_name: string;
    status: string;
    hod_id?: number | null;
  }) => {
    try {
      setState({ submitting: true });

      const body: any = {
        organization_id: getOrganizationId(),
        department_name: formData.department_name,
        department_short_name: formData.department_short_name,
        is_approved: true,
        status: formData.status || "active",
        hod_id: formData.hod_id ?? null,
      };

      if (state.editRow?.id) {
        await Models.department.update(state.editRow.id, body);
        Success("Department updated successfully");
      } else {
        await Models.department.create(body);
        Success("Department created successfully");
      }

      closeModal();
      getDepartmentList();
      statCount();
    } catch (error: any) {
      Failure(typeof error === "string" ? error : error?.message || "Failed to save department");
    } finally {
      setState({ submitting: false });
    }
  };

  const handleSaveProgramme = async (formData: {
    programme_name: string;
    short_name: string;
    degree_level: string;
    status: string;
  }) => {
    try {
      setState({ submitting: true });

      const body = {
        organization_id: getOrganizationId(),
        programme_name: formData.programme_name,
        short_name: formData.short_name,
        degree_level: formData.degree_level,
        status: formData.status || "Active",
      };

      if (state.editRow?.id) {
        await Models.programme.update(state.editRow.id, body);
        Success("Programme updated successfully");
      } else {
        await Models.programme.create(body);
        Success("Programme created successfully");
      }

      closeModal();
      getProgrammeList();
      statCount();
    } catch (error: any) {
      Failure(typeof error === "string" ? error : error?.message || "Failed to save programme");
    } finally {
      setState({ submitting: false });
    }
  };

  const handleSaveBatch = async (formData: {
    name: string;
    programme_id?: number | null;
    start_year: number;
    end_year: number;
    status: string;
    is_active: boolean;
  }) => {
    try {
      setState({ submitting: true });

      const body: any = {
        name: formData.name,
        organization_id: getOrganizationId(),
        programme_id: formData.programme_id ? Number(formData.programme_id) : null,
        start_year: formData.start_year,
        end_year: formData.end_year,
        status: formData.status,
        is_active: formData.is_active !== undefined ? formData.is_active : true,
      };

      if (state.editRow?.id) {
        await Models.batch.update(state.editRow.id, body);
        Success("Batch updated successfully");
      } else {
        await Models.batch.create(body);
        Success("Batch created successfully");
      }

      closeModal();
      getBatchList();
      statCount();
    } catch (error: any) {
      Failure(typeof error === "string" ? error : error?.message || "Failed to save batch");
    } finally {
      setState({ submitting: false });
    }
  };

  const handleSaveCourse = async (formData: any) => {
    try {
      setState({ submitting: true });

      const body = {
        organization_id: getOrganizationId(),
        course_code: formData.course_code,
        course_title: formData.course_title,
        status: formData.status || "Active",
        is_active: (formData.status || "Active").toLowerCase() === "active",
      };

      let courseId = state.editRow?.id;
      if (courseId) {
        await Models.course.update(courseId, body);
        Success("Course updated successfully");
      } else {
        const createRes: any = await Models.course.create(body);
        courseId = createRes?.id || createRes?.data?.id;
        Success("Course created successfully");
      }

      // Sync coordinator and instructors with the backend
      if (courseId) {
        const coordId = formData.coordinator_id ? Number(formData.coordinator_id) : null;
        const instructorIds = Array.isArray(formData.instructor_ids)
          ? formData.instructor_ids
            .map((id: any) => Number(id))
            .filter((id: number) => Boolean(id) && (!coordId || id !== coordId))
          : [];

        try {
          await Models.faculty.patchCourseAssignments(courseId, {
            coordinator_id: coordId,
            remove_coordinator: !coordId,
            set_instructor_ids: instructorIds,
          });
        } catch (patchErr) {
          console.warn("patchCourseAssignments failed, attempting fallback endpoints:", patchErr);
          if (coordId) {
            try {
              await Models.faculty.assignCoordinator({
                course_id: Number(courseId),
                faculty_id: coordId,
              });
            } catch (cErr) {
              console.error("Failed to assign coordinator:", cErr);
            }
          } else {
            try {
              await Models.faculty.removeCoordinator(courseId);
            } catch (rErr) {
              console.error("Failed to remove coordinator:", rErr);
            }
          }

          try {
            await Models.faculty.setInstructors(courseId, {
              faculty_ids: instructorIds,
            });
          } catch (iErr) {
            console.error("Failed to set instructors:", iErr);
          }
        }
      }

      closeModal();
      getCourseList();
      statCount();
    } catch (error: any) {
      Failure(typeof error === "string" ? error : error?.message || "Failed to save course");
    } finally {
      setState({ submitting: false });
    }
  };

  // ── DELETE Handlers ────────────────────────────────────────────────────────
  const handleDeleteDepartment = (row: any) => {
    showDeleteAlert(
      async () => {
        try {
          setState({ loading: true });
          await Models.department.delete(row.id);
          Success("Department deleted successfully");
          getDepartmentList();
          statCount();
        } catch (error: any) {
          Failure(typeof error === "string" ? error : error?.message || "Failed to delete department");
          setState({ loading: false });
        }
      },
      () => { },
      `Delete ${row.department_name || row.name || "Department"}?`
    );
  };

  const handleDeleteProgramme = (row: any) => {
    showDeleteAlert(
      async () => {
        try {
          setState({ loading: true });
          await Models.programme.delete(row.id);
          Success("Programme deleted successfully");
          getProgrammeList();
          statCount();
        } catch (error: any) {
          Failure(typeof error === "string" ? error : error?.message || "Failed to delete programme");
          setState({ loading: false });
        }
      },
      () => { },
      `Delete ${row.programme_name || row.name || "Programme"}?`
    );
  };

  const handleDeleteBatch = (row: any) => {
    showDeleteAlert(
      async () => {
        try {
          setState({ loading: true });
          await Models.batch.delete(row.id);
          Success("Batch deleted successfully");
          getBatchList();
          statCount();
        } catch (error: any) {
          Failure(typeof error === "string" ? error : error?.message || "Failed to delete batch");
          setState({ loading: false });
        }
      },
      () => { },
      `Delete ${row.name || row.batch || "Batch"}?`
    );
  };

  const handleDeleteCourse = (row: any) => {
    showDeleteAlert(
      async () => {
        try {
          setState({ loading: true });
          await Models.course.delete(row.id);
          Success("Course deleted successfully");
          getCourseList();
          statCount();
        } catch (error: any) {
          Failure(typeof error === "string" ? error : error?.message || "Failed to delete course");
          setState({ loading: false });
        }
      },
      () => { },
      `Delete ${row.course_title || row.title || row.course_code || "Course"}?`
    );
  };

  // ── per-tab config ─────────────────────────────────────────────────────────
  const TAB_CONFIG: Record<
    string,
    { records: any[]; columns: any[]; noRecordsText: string }
  > = {
    departments: {
      records: (state.departmentList ?? []).filter(
        (r: any) =>
          bySearch(r, [
            "code",
            "name",
            "department_name",
            "department_short_name",
          ]) && byStatus(r)
      ),
      columns: makeDepartmentColumns(openEdit, handleDeleteDepartment),
      noRecordsText: "No departments found",
    },
    programmes: {
      records: (state.programmeList ?? []).filter(
        (r: any) =>
          bySearch(r, [
            "code",
            "name",
            "short_name",
            "programme_name",
            "department",
            "department_name",
          ]) && byStatus(r)
      ),
      columns: makeProgrammeColumns(openEdit, handleDeleteProgramme),
      noRecordsText: "No programmes found",
    },
    batches: {
      records: (state.batchList ?? []).filter(
        (r: any) =>
          bySearch(r, [
            "code",
            "name",
            "batch",
            "programme_name",
            "programme",
          ]) && byStatus(r)
      ),
      columns: makeBatchColumns(openEdit, handleDeleteBatch),
      noRecordsText: "No batches found",
    },
    courses: {
      records: (state.courseList ?? []).filter(
        (r: any) =>
          bySearch(r, [
            "code",
            "title",
            "course_code",
            "course_title",
            "department",
            "department_name",
          ]) &&
          byStatus(r) &&
          byDept(r)
      ),
      columns: makeCourseColumns(openEdit, handleDeleteCourse),
      noRecordsText: "No courses found",
    },
    psos: {
      records: (state.psoList ?? MOCK_PSOS).filter(
        (r: any) => bySearch(r, ["code", "pso_code", "programme", "programme_name", "description"]) && byStatus(r)
      ),
      columns: makePSOColumns(openEdit, handleDeletePSO),
      noRecordsText: "No PSOs found",
    },
  };

  const current = TAB_CONFIG[state.activeTab];

  const activeTabMeta = TABS.find((t) => t.key === state.activeTab);
  const ActiveTabIcon = activeTabMeta?.icon;

  const handleTabChange = (tabKey: string) => {
    setState({
      activeTab: tabKey,
      search: "",
      statusFilter: { value: "all_status", label: "All Statuses" },
      deptFilter: "All Departments",
    });
  };

  const handleRefresh = () => {
    statCount();
    if (state.activeTab === "departments") {
      getDepartmentList();
    } else if (state.activeTab === "programmes") {
      getProgrammeList();
    } else if (state.activeTab === "batches") {
      getBatchList();
    } else if (state.activeTab === "courses") {
      getCourseList();
    } else if (state.activeTab === "psos") {
      getPsoList();
    }
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <PageHeader
        className="ui-hero-card-curve-bottom"
        title="Academic Setup"
        icon={<Settings className="text-color2 h-5 w-5" />}
        records={`${current.records.length} Records`}
        record3={activeTabMeta?.label}
        actionBtn2={{
          label: ADD_LABELS[state.activeTab],
          icon: <IconPlus className="h-4 w-4" />,
          onClick: openCreate,
        }}
        actionBtn1={{
          label: "Refresh",
          icon: <RefreshCw className={`h-4 w-4 ${state.loading ? "animate-spin" : ""}`} />,
          onClick: handleRefresh,
          outline: true,
        }}
        tabs={TABS.map((tab) => {
          const TabIcon = tab.icon;
          return {
            key: tab.key,
            label: tab.label,
            icon: (
              <TabIcon
                className={`${
                  state.activeTab === tab.key ? "text-white" : "text-tabicon"
                } h-4 w-4 shrink-0`}
              />
            ),
          };
        })}
        activeTab={state.activeTab}
        onTabChange={handleTabChange}
      />

      {/* Modals — open for create (editRow=null) or edit (editRow=row) */}
      <CreateCourseModal
        open={state.showModal && state.activeTab === "courses"}
        onClose={closeModal}
        initialData={state.editRow}
        onSubmit={handleSaveCourse}
        submitting={state.submitting}
        departmentOptions={departmentOptions}
        hideIcon
      />
      <CreateDepartmentModal
        open={state.showModal && state.activeTab === "departments"}
        onClose={closeModal}
        initialData={state.editRow}
        onSubmit={handleSaveDepartment}
        submitting={state.submitting}
        hideIcon
      />
      <CreateProgrammeModal
        open={state.showModal && state.activeTab === "programmes"}
        onClose={closeModal}
        initialData={state.editRow}
        onSubmit={handleSaveProgramme}
        submitting={state.submitting}
        hideIcon
      />
      <CreateBatchModal
        open={state.showModal && state.activeTab === "batches"}
        onClose={closeModal}
        initialData={state.editRow}
        onSubmit={handleSaveBatch}
        submitting={state.submitting}
        programmeOptions={programmeOptions}
        hideIcon
      />
      <CreatePSOModal
        open={state.showModal && state.activeTab === "psos"}
        onClose={closeModal}
        initialData={state.editRow}
        onSubmit={handleSavePSO}
        submitting={state.submitting}
        departmentOptions={departmentOptions}
        programmeOptions={programmeOptions}
        hideIcon
      />

      {/* Stat Tab Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {TABS.map((tab) => {
          let count = tab.count;
          if (state.statCount) {
            if (tab.key === "departments" && state.statCount.departments_count !== undefined) {
              count = state.statCount.departments_count;
            } else if (tab.key === "programmes" && state.statCount.programmes_count !== undefined) {
              count = state.statCount.programmes_count;
            } else if (tab.key === "batches" && state.statCount.batches_count !== undefined) {
              count = state.statCount.batches_count;
            } else if (tab.key === "courses" && state.statCount.courses_count !== undefined) {
              count = state.statCount.courses_count;
            } else if (tab.key === "psos" && state.statCount.psos_count !== undefined) {
              count = state.statCount.psos_count;
            }
          } else {
            if (tab.key === "departments" && state.departmentList !== null) {
              count = state.departmentList.length;
            } else if (tab.key === "programmes" && state.programmeList !== null) {
              count = state.programmeList.length;
            } else if (tab.key === "batches" && state.batchList !== null) {
              count = state.batchList.length;
            } else if (tab.key === "courses" && state.courseList !== null) {
              count = state.courseList.length;
            } else if (tab.key === "psos" && state.psoList !== null) {
              count = state.psoList.length;
            }
          }

          const TabIcon = tab.icon;
          const iconColors: Record<string, string> = {
            indigo: "text-color2 dark:text-indigo-400",
            cyan: "text-teal-600 dark:text-teal-400",
            amber: "text-amber-500 dark:text-amber-400",
            purple: "text-purple-600 dark:text-purple-400",
            emerald: "text-emerald-600 dark:text-emerald-400",
          };

          return (
            <StatTabCard
              key={tab.key}
              icon={<TabIcon className={`h-8 w-8 shrink-0 ${iconColors[tab.colorTheme]}`} />}
              label={tab.label}
              subLabel={tab.subLabel}
              count={count}
              colorTheme={tab.colorTheme}
              active={state.activeTab === tab.key}
              onClick={() => handleTabChange(tab.key)}
            />
          );
        })}
      </div>

      {/* ── Toolbar Card (Search, Combobox Filters, Add Button) ── */}
      <div className="ui-card-compact mb-4 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Search input */}
        <div className="ui-search-wrap w-full min-w-[240px] max-w-[340px] flex-1">
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={`Search ${state.activeTab}...`}
            value={state.search}
            onChange={(e) => setState({ search: e.target.value })}
            className="ui-search-input !h-9"
          />
          {state.search && (
            <button
              type="button"
              onClick={() => setState({ search: "" })}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              ✕
            </button>
          )}
        </div>

        {/* Right: Pill Dropdown Filters & Add Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="ui-label uppercase">Status:</span>
            <StyledSelect
              value={state.statusFilter?.value || "all_status"}
              onChange={(e) => {
                const matched = STATUS_OPTIONS.find((o) => o.value === e.target.value) ?? {
                  value: "all_status",
                  label: "All Statuses",
                };
                setState({ statusFilter: matched });
              }}
              className="ui-select cursor-pointer !pr-3.5 min-w-[150px]"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </StyledSelect>
          </div>

          {state.activeTab === "courses" && (
            <div className="flex items-center gap-1.5">
              <span className="ui-label uppercase">Dept:</span>
              <StyledSelect
                value={state.deptFilter}
                onChange={(e) => setState({ deptFilter: e.target.value || "All Departments" })}
                className="ui-select cursor-pointer !pr-3.5 min-w-[175px]"
              >
                <option value="All Departments">All Departments</option>
                {departmentOptions.map((dept: any) => (
                  <option key={dept.value} value={dept.label}>
                    {dept.label}
                  </option>
                ))}
              </StyledSelect>
            </div>
          )}

          <button
            onClick={openCreate}
            className="ui-btn-primary flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl cursor-pointer shadow-sm"
          >
            <IconPlus className="h-4 w-4" />
            <span>{ADD_LABELS[state.activeTab]}</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <TableComponent
        variant="ui-table"
        title={activeTabMeta?.label}
        subtitle={`(${current.records.length} Records)`}
        icon={ActiveTabIcon ? <ActiveTabIcon /> : undefined}
        records={current.records}
        columns={current.columns}
        pageSize={10}
        showPagination={current.records.length > 10}
        loading={state.loading}
        noRecordsText={current.noRecordsText}
      />
    </div>
  );
};

export default PrivateRouter(AcademicSetup);
