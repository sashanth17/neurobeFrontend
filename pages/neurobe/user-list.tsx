import { useEffect, useMemo } from "react";
import { useDispatch } from "react-redux";
import { Upload, Users, UserCheck, GraduationCap, ShieldCheck, UserCog, RefreshCw } from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import { useSetState, Success, Failure, showDeleteAlert, getOrganizationId, Dropdown, getErrorMessage } from "@/utils/function.utils";
import IconSearch from "@/components/Icon/IconSearch";
import IconPlus from "@/components/Icon/IconPlus";
import {
  MOCK_USERS,
  makeUserListColumns,
} from "@/components/user-list/userListColumns";
import AddUserModal from "@/components/user-list/AddUserModal";
import BulkImportModal from "@/components/user-list/BulkImportModal";
import PrivateRouter from "@/hook/privateRouter";
import TableComponent from "@/components/common-components/TableComponent";
import PageHeader from "@/components/common-components/PageHeader";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import Models from "@/imports/models.import";
import useDebounce from "@/hook/useDebounce";
import { useRouter } from "next/router";
import { DROPDOWN_ROLES, ROLES } from "@/utils/constant.utils";

const normalizeUserRoleBucket = (rawRole: any): string => {
  const norm = String(rawRole === "ERP_ADMIN" ? ROLES.ERP_ADMIN : rawRole || "")
    .trim()
    .toLowerCase();
  if (
    norm === ROLES.FACULTY.toLowerCase() ||
    norm === "course coordinator" ||
    norm === "course_coordinator" ||
    norm === "course instructor" ||
    norm === "course_instructor" ||
    norm === "hod" ||
    norm === "head of department"
  ) {
    return ROLES.FACULTY;
  }
  if (norm === ROLES.STUDENT.toLowerCase()) {
    return ROLES.STUDENT;
  }
  if (
    norm === ROLES.ACADEMIC_ADMIN.toLowerCase() ||
    norm === "academic_admin" ||
    norm === "academic admin" ||
    norm === "principal"
  ) {
    return ROLES.ACADEMIC_ADMIN;
  }
  if (norm === ROLES.ERP_ADMIN.toLowerCase() || norm === "erp_admin") {
    return ROLES.ERP_ADMIN;
  }
  return norm;
};

const computeRoleCountsFromList = (list: any[]): Record<string, number> => {
  const counts: Record<string, number> = {
    "All Roles": list.length,
    [ROLES.FACULTY]: 0,
    [ROLES.STUDENT]: 0,
    [ROLES.ACADEMIC_ADMIN]: 0,
    [ROLES.ERP_ADMIN]: 0,
  };
  list.forEach((u: any) => {
    const bucket = normalizeUserRoleBucket(u?.role);
    if (bucket in counts) {
      counts[bucket] += 1;
    }
  });
  return counts;
};

const USER_TABS = [
  { key: "All Roles", label: "All Users", subLabel: "User Directory", colorTheme: "indigo", icon: Users },
  { key: ROLES.FACULTY, label: "Faculty", subLabel: "Teaching Staff", colorTheme: "cyan", icon: UserCheck },
  { key: ROLES.STUDENT, label: "Students", subLabel: "Enrolled Learners", colorTheme: "amber", icon: GraduationCap },
  { key: ROLES.ACADEMIC_ADMIN, label: "Academic Admins", subLabel: "Principals / Deans", colorTheme: "purple", icon: ShieldCheck },
  { key: ROLES.ERP_ADMIN, label: "ERP Admins", subLabel: "System Admins", colorTheme: "emerald", icon: UserCog },
];

const ROLE_OPTIONS = [
  { value: "All Roles", label: "All Roles" },
  ...DROPDOWN_ROLES,
];

const STATUS_OPTIONS = [
  { value: "All Status", label: "All Status" },
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
];

const MODAL_STATUS_OPTIONS = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
];

const UserList = () => {
  const router = useRouter();
  const dispatch = useDispatch();

  const [state, setState] = useSetState({
    search: "",
    roleFilter: null as any,
    deptFilter: null as any,
    progFilter: null as any,
    batchFilter: null as any,
    statusFilter: null as any,
    loading: false,
    submitting: false,
    showModal: false,
    showBulkModal: false,
    editRow: null as any,
    page: 1,
    userList: [] as any[],
    roleCounts: null as Record<string, number> | null,
    departmentList: null as any[] | null,
    programmeList: null as any[] | null,
    batchList: null as any[] | null,
  });

  const debouncedSearch = useDebounce(state.search, 500);

  const openCreate = () => {
    getDepartmentList();
    getProgrammeList();
    getBatchList();
    setState({ showModal: true, editRow: null });
  };
  const openEdit = (row: any) => {
    getDepartmentList();
    getProgrammeList();
    getBatchList();
    setState({ showModal: true, editRow: row });
  };
  const closeModal = () => setState({ showModal: false, editRow: null });

  // ── Pre-load Master Lists ──────────────────────────────────────────────────
  const getDepartmentList = async () => {
    try {
      const res: any = await Models.department.list({ organization_id: getOrganizationId() }, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
      setState({ departmentList: list });
    } catch (error) {
      console.log("department list error", error);
    }
  };

  const getProgrammeList = async () => {
    try {
      const res: any = await Models.programme.list({ organization_id: getOrganizationId() }, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
      setState({ programmeList: list });
    } catch (error) {
      console.log("programme list error", error);
    }
  };

  const getBatchList = async () => {
    try {
      const res: any = await Models.batch.list({ organization_id: getOrganizationId() }, 1);
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
      setState({ batchList: list });
    } catch (error) {
      console.log("batch list error", error);
    }
  };

  // ── Dynamic Options via Dropdown helper ────────────────────────────────────
  const modalDepartmentOptions = Dropdown(state.departmentList, "department_name");
  const modalProgrammeOptions = Dropdown(state.programmeList, "programme_name");
  const modalBatchOptions = (state.batchList || []).filter(Boolean).map((b: any) => ({
    value: b?.id,
    label:
      b?.name ||
      (b?.start_year && b?.end_year ? `${b.start_year} - ${b.end_year}` : "") ||
      `Batch ${b?.id}`,
    programme_id: b?.programme_id ?? b?.programme?.id,
    programme_name: b?.programme_name ?? b?.programme?.programme_name ?? b?.programme?.name,
    department_id: b?.department_id,
  }));

  const departmentOptions = [
    { value: "All Departments", label: "All Departments" },
    ...modalDepartmentOptions,
  ];

  const programmeOptions = [
    { value: "All Programmes", label: "All Programmes" },
    ...modalProgrammeOptions,
  ];

  const batchOptions = [
    { value: "All Batches", label: "All Batches" },
    ...modalBatchOptions,
  ];

  const filterBatchOptions = useMemo(() => {
    if (!state.progFilter?.value || state.progFilter.value === "All Programmes") {
      return batchOptions;
    }
    const filtered = modalBatchOptions.filter((b: any) => {
      const progId = b.programme_id ?? b.programme?.id;
      if (progId) return String(progId) === String(state.progFilter.value);
      if (b.programme_name && state.progFilter.label) {
        return b.programme_name.toLowerCase() === String(state.progFilter.label).toLowerCase();
      }
      return false;
    });
    return [
      { value: "All Batches", label: "All Batches" },
      ...filtered,
    ];
  }, [batchOptions, modalBatchOptions, state.progFilter]);

  // ── Body Params for List API ───────────────────────────────────────────────
  const bodyData = (searchVal = debouncedSearch) => {
    let body: any = {
      organization_id: getOrganizationId(),
    };
    if (searchVal) {
      body.search = searchVal;
    }
    const statusVal = state.statusFilter?.value;
    if (statusVal && statusVal !== "All Status" && statusVal !== "all_status") {
      body.status = statusVal;
    }
    const roleVal = state.roleFilter?.value;
    if (roleVal && roleVal !== "All Roles" && roleVal !== "all_roles") {
      body.role = roleVal;
    }
    const deptVal = state.deptFilter?.value;
    if (deptVal && deptVal !== "All Departments" && deptVal !== "all_depts") {
      body.department_id = deptVal;
    }
    const progVal = state.progFilter?.value;
    if (progVal && progVal !== "All Programmes" && progVal !== "all_progs") {
      body.programme_id = progVal;
    }
    const batchVal = state.batchFilter?.value;
    if (batchVal && batchVal !== "All Batches" && batchVal !== "all_batches") {
      body.batch_id = batchVal;
    }
    return body;
  };

  const getUserList = async () => {
    try {
      setState({ loading: true });
      const body = bodyData();
      const [listResult, countsResult] = await Promise.allSettled([
        Models.users.list(body, 1),
        Models.users.counts(body),
      ]);

      const res: any = listResult.status === "fulfilled" ? listResult.value : [];
      const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];

      if (countsResult.status === "fulfilled" && countsResult.value) {
        const c: any = countsResult.value;
        const counts: Record<string, number> = {
          "All Roles": Number(c.all ?? c.total ?? list.length),
          [ROLES.FACULTY]: Number(c[ROLES.FACULTY] ?? 0),
          [ROLES.STUDENT]: Number(c[ROLES.STUDENT] ?? 0),
          [ROLES.ACADEMIC_ADMIN]: Number(c[ROLES.ACADEMIC_ADMIN] ?? 0),
          [ROLES.ERP_ADMIN]: Number(c[ROLES.ERP_ADMIN] ?? 0),
        };
        setState({ userList: list, roleCounts: counts, loading: false });
      } else if (!body.role) {
        setState({ userList: list, roleCounts: computeRoleCountsFromList(list), loading: false });
      } else {
        setState({ userList: list, loading: false });
      }
    } catch (error) {
      console.log("user list error", error);
      setState({ userList: [], loading: false });
    }
  };

  useEffect(() => {
    dispatch(setPageTitle("User List"));
    getDepartmentList();
    getProgrammeList();
    getBatchList();
  }, []);

  useEffect(() => {
    getUserList();
  }, [
    debouncedSearch,
    state.statusFilter?.value,
    state.roleFilter?.value,
    state.deptFilter?.value,
    state.progFilter?.value,
    state.batchFilter?.value,
  ]);

  // ── Save User (Create / Update) ───────────────────────────────────────────
  const handleSaveUser = async (formData: any) => {
    try {
      setState({ submitting: true });

      const isStudent = formData.role === "Student";
      const isActive = formData.is_active !== undefined ? formData.is_active : true;

      const payload: any = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email,
        role: formData.role,
        is_active: isActive,
        organization_id: getOrganizationId(),
        department_id:
          formData.department_id && Number(formData.department_id) > 0
            ? Number(formData.department_id)
            : null,
        programme_id:
          formData.programme_id && Number(formData.programme_id) > 0
            ? Number(formData.programme_id)
            : null,
        batch_id:
          isStudent && formData.batch_id && Number(formData.batch_id) > 0
            ? Number(formData.batch_id)
            : null,
      };

      if (formData.register_number || formData.regNo) {
        payload.register_number = formData.register_number || formData.regNo;
      }

      if (formData.password) {
        payload.password = formData.password;
      } else if (!state.editRow?.id) {
        payload.password = "erp@123";
      }

      if (state.editRow?.id) {
        await Models.users.update(state.editRow.id, payload);
        Success("User updated successfully");
      } else {
        await Models.users.create(payload);
        Success("User created successfully");
      }

      closeModal();
      getUserList();
    } catch (error: any) {
      Failure(getErrorMessage(error, "Failed to save user"));
    } finally {
      setState({ submitting: false });
    }
  };

  // ── Delete User ────────────────────────────────────────────────────────────
  const handleDeleteUser = (row: any) => {
    showDeleteAlert(
      async () => {
        try {
          setState({ loading: true });
          await Models.users.delete(row.id);
          Success("User deleted successfully");
          getUserList();
        } catch (error: any) {
          Failure(getErrorMessage(error, "Failed to delete user"));
          setState({ loading: false });
        }
      },
      () => {},
      `Delete ${row.first_name ? `${row.first_name} ${row.last_name || ""}`.trim() : row.name || "User"}?`
    );
  };

  // ── Filter Records ─────────────────────────────────────────────────────────
  const userList = state.userList || [];
  const records = userList.filter((r: any) => {
    const s = state.search.toLowerCase();
    const fullName = (r.first_name ? `${r.first_name} ${r.last_name || ""}` : r.name || "").toLowerCase();
    const email = (r.email || "").toLowerCase();
    const regNo = (r.register_number || r.regNo || (r.id ? `USR-${String(r.id).padStart(4, "0")}` : "")).toLowerCase();
    const matchSearch = !s || fullName.includes(s) || email.includes(s) || regNo.includes(s);

    const rRoleBucket = normalizeUserRoleBucket(r.role);
    const matchRole =
      !state.roleFilter ||
      state.roleFilter.value === "All Roles" ||
      rRoleBucket === state.roleFilter.value ||
      rRoleBucket === String(state.roleFilter.value).toLowerCase();

    const deptFilterVal = state.deptFilter?.value;
    const matchDept =
      !state.deptFilter ||
      deptFilterVal === "All Departments" ||
      (typeof deptFilterVal === "number" && (r.department_id === deptFilterVal || r.department?.id === deptFilterVal)) ||
      String(r.department?.department_name || r.department_name || r.department || "")
        .toLowerCase()
        .includes(String(state.deptFilter.label || deptFilterVal).toLowerCase());

    const progFilterVal = state.progFilter?.value;
    const matchProg =
      !state.progFilter ||
      progFilterVal === "All Programmes" ||
      (typeof progFilterVal === "number" && (r.programme_id === progFilterVal || r.programme?.id === progFilterVal)) ||
      String(r.programme?.programme_name || r.programme_name || r.programme || "")
        .toLowerCase()
        .includes(String(state.progFilter.label || progFilterVal).toLowerCase());

    const batchFilterVal = state.batchFilter?.value;
    const matchBatch =
      !state.batchFilter ||
      batchFilterVal === "All Batches" ||
      (typeof batchFilterVal === "number" && (r.batch_id === batchFilterVal || r.batch?.id === batchFilterVal)) ||
      String(r.batch?.name || r.batch_name || r.batch || "")
        .toLowerCase()
        .includes(String(state.batchFilter.label || batchFilterVal).toLowerCase()) ||
      (r.is_staff && String(batchFilterVal).toLowerCase().includes("staff"));

    const statusFilterVal = state.statusFilter?.value;
    const rStatus = (r.status || (r.is_active ? "Active" : "Inactive")).toLowerCase();
    const matchStatus =
      !state.statusFilter ||
      statusFilterVal === "All Status" ||
      statusFilterVal === "all_status" ||
      rStatus === String(statusFilterVal).toLowerCase();

    return matchSearch && matchRole && matchDept && matchProg && matchBatch && matchStatus;
  });

  const activeRoleTab = state.roleFilter?.value || "All Roles";
  const activeTabMeta = USER_TABS.find((t) => t.key === activeRoleTab);
  const ActiveTabIcon = activeTabMeta?.icon || Users;

  const handleRoleTabChange = (tabKey: string) => {
    if (tabKey === "All Roles") {
      setState({ roleFilter: null });
      return;
    }
    const matched = ROLE_OPTIONS.find((o) => String(o.value) === tabKey) ?? {
      value: tabKey,
      label: USER_TABS.find((t) => t.key === tabKey)?.label || tabKey,
    };
    setState({ roleFilter: matched });
  };

  return (
    <div className="min-h-screen">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <PageHeader
        plain
        title="User List"
        icon={<Users className="h-4 w-4" />}
        records={`${records.length} Users`}
        record3={state.roleFilter?.label && state.roleFilter.value !== "All Roles" ? state.roleFilter.label : "All Users"}
        actionBtn3={{
          label: "Bulk Import",
          icon: <Upload className="h-4 w-4" />,
          onClick: () => { router.push("/neurobe/bulk-import"); },
          outline: true,
        }}
        actionBtn2={{
          label: "Add User",
          icon: <IconPlus className="h-4 w-4" />,
          onClick: openCreate,
        }}
        actionBtn1={{
          label: "Refresh",
          icon: <RefreshCw className={`h-4 w-4 ${state.loading ? "animate-spin" : ""}`} />,
          onClick: getUserList,
          outline: true,
        }}
        tabs={USER_TABS.map((tab) => {
          const TabIcon = tab.icon;
          return {
            key: tab.key,
            label: tab.label,
            icon: (
              <TabIcon
                className={`${
                  activeRoleTab === tab.key ? "text-white" : "text-tabicon"
                } h-4 w-4 shrink-0`}
              />
            ),
          };
        })}
        activeTab={activeRoleTab}
        onTabChange={handleRoleTabChange}
      />

      {/* ── Stat Tab Cards ────────────────────────────────────────────────── */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {USER_TABS.map((tab) => {
          const TabIcon = tab.icon;
          const iconColors: Record<string, string> = {
            indigo: "text-color2 dark:text-indigo-400",
            cyan: "text-teal-600 dark:text-teal-400",
            amber: "text-amber-500 dark:text-amber-400",
            purple: "text-purple-600 dark:text-purple-400",
            emerald: "text-emerald-600 dark:text-emerald-400",
          };
          const count = state.roleCounts?.[tab.key] ?? (activeRoleTab === tab.key ? records.length : 0);
          return (
            <StatTabCard
              key={tab.key}
              icon={<TabIcon className={`h-8 w-8 shrink-0 ${iconColors[tab.colorTheme]}`} />}
              label={tab.label}
              subLabel={tab.subLabel}
              count={count}
              colorTheme={tab.colorTheme}
              active={activeRoleTab === tab.key}
              onClick={() => handleRoleTabChange(tab.key)}
            />
          );
        })}
      </div>

      {/* ── Filters Card ───────────────────────────────────────────────────── */}
      <div className="ui-card-compact mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="ui-search-wrap w-full min-w-[240px] max-w-[340px] flex-1">
          <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, email, register number..."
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

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="ui-label uppercase">Role:</span>
            <StyledSelect
              value={state.roleFilter?.value ?? "All Roles"}
              onChange={(e) => {
                const opt = ROLE_OPTIONS.find((o) => String(o.value) === e.target.value);
                setState({ roleFilter: !opt || opt.value === "All Roles" ? null : opt });
              }}
              className="ui-select cursor-pointer !pr-3.5 min-w-[155px]"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </StyledSelect>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="ui-label uppercase">Dept:</span>
            <StyledSelect
              value={state.deptFilter?.value ?? "All Departments"}
              onChange={(e) => {
                const opt = departmentOptions.find((o: any) => String(o.value) === e.target.value);
                setState({ deptFilter: !opt || opt.value === "All Departments" ? null : opt });
              }}
              className="ui-select cursor-pointer !pr-3.5 min-w-[165px]"
            >
              {departmentOptions.map((opt: any) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </StyledSelect>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="ui-label uppercase">Prog:</span>
            <StyledSelect
              value={state.progFilter?.value ?? "All Programmes"}
              onChange={(e) => {
                const opt = programmeOptions.find((o: any) => String(o.value) === e.target.value);
                setState({
                  progFilter: !opt || opt.value === "All Programmes" ? null : opt,
                  batchFilter: null,
                });
              }}
              className="ui-select cursor-pointer !pr-3.5 min-w-[165px]"
            >
              {programmeOptions.map((opt: any) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </StyledSelect>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="ui-label uppercase">Batch:</span>
            <StyledSelect
              value={state.batchFilter?.value ?? "All Batches"}
              onChange={(e) => {
                const opt = filterBatchOptions.find((o: any) => String(o.value) === e.target.value);
                setState({ batchFilter: !opt || opt.value === "All Batches" ? null : opt });
              }}
              className="ui-select cursor-pointer !pr-3.5 min-w-[150px]"
            >
              {filterBatchOptions.map((opt: any) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </StyledSelect>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="ui-label uppercase">Status:</span>
            <StyledSelect
              value={state.statusFilter?.value ?? "All Status"}
              onChange={(e) => {
                const opt = STATUS_OPTIONS.find((o) => String(o.value) === e.target.value);
                setState({ statusFilter: !opt || opt.value === "All Status" ? null : opt });
              }}
              className="ui-select cursor-pointer !pr-3.5 min-w-[135px]"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={String(opt.value)} value={String(opt.value)}>
                  {opt.label}
                </option>
              ))}
            </StyledSelect>
          </div>
        </div>
      </div>

      {/* ── Table ──────────────────────────────────────────────────────────── */}
      <TableComponent
        variant="ui-table"
        title={activeTabMeta?.label || "Users"}
        subtitle={`(${records.length} Records)`}
        icon={<ActiveTabIcon />}
        records={records}
        columns={makeUserListColumns(openEdit, handleDeleteUser)}
        loading={state.loading}
        pageSize={10}
        showPagination={records.length > 10}
        paginationLabel="users"
        noRecordsText="No users found"
      />

      {/* ── Add User Modal ─────────────────────────────────────────────────── */}
      <AddUserModal
        open={state.showModal}
        onClose={closeModal}
        initialData={state.editRow}
        onSubmit={handleSaveUser}
        submitting={state.submitting}
        departmentOptions={modalDepartmentOptions}
        programmeOptions={modalProgrammeOptions}
        batchOptions={modalBatchOptions}
        roleOptions={DROPDOWN_ROLES}
        statusOptions={MODAL_STATUS_OPTIONS}
      />
      <BulkImportModal
        open={state.showBulkModal}
        onClose={() => setState({ showBulkModal: false })}
      />
    </div>
  );
};

export default PrivateRouter(UserList);
