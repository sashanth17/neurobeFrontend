import { useState, useEffect, useMemo } from "react";
import { Edit, Info, Loader2, PlusIcon, X, Eye, EyeOff } from "lucide-react";
import TextInput from "@/components/FormFields/TextInput.component";
import CustomSelect from "@/components/FormFields/CustomSelect.component";
import { Failure, getOrganizationId } from "@/utils/function.utils";
import Models from "@/imports/models.import";

const toOpts = (arr: string[]) => arr.map((v) => ({ value: v, label: v }));
const toOpt = (v: string | null | undefined) => v ? { value: v, label: v } : null;

const ROLE_OPTS = toOpts(["ERP Admin", "Faculty", "Student"]);
const DEPT_OPTS = toOpts(["Computer Science & Engineering", "Electronics & Communication", "Artificial Intelligence", "Information Technology", "Mechanical Engineering"]);
const PROG_OPTS = toOpts(["B.E. Computer Science and Engineering", "B.Tech Electronics & Communication", "D.Tech Artificial Intelligence", "D.Tech Information Technology", "MBA"]);
const BATCH_OPTS = toOpts(["2024-2028", "2023-2027", "2022-2026", "2021-2025", "Faculty / Staff"]);
const STATUS_OPTS = toOpts(["Active", "Inactive", "Locked"]);

const useLockBodyScroll = (active: boolean) => {
  useEffect(() => {
    if (active) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => { document.body.style.overflow = ""; };
  }, [active]);
};

const useAnimatedVisibility = (open: boolean, duration = 220) => {
  const [visible, setVisible] = useState(open);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (open) {
      setClosing(false);
      setVisible(true);
    } else if (visible) {
      setClosing(true);
      const t = setTimeout(() => { setVisible(false); setClosing(false); }, duration);
      return () => clearTimeout(t);
    }
  }, [open]);
  return { visible, closing };
};

interface Props {
  open: boolean;
  onClose: () => void;
  initialData?: any;
  onSubmit: (formData: any) => void;
  submitting?: boolean;
  departmentOptions?: { value: any; label: string }[];
  programmeOptions?: { value: any; label: string }[];
  batchOptions?: { value: any; label: string }[];
  roleOptions?: { value: any; label: string }[];
  statusOptions?: { value: any; label: string }[];
}

const AddUserModal = ({
  open,
  onClose,
  initialData,
  onSubmit,
  submitting = false,
  departmentOptions,
  programmeOptions,
  batchOptions,
  roleOptions,
  statusOptions,
}: Props) => {
  const isEdit = !!initialData;

  const deptOpts = departmentOptions || [];
  const progOpts = programmeOptions || [];
  const batchOpts = batchOptions || [];
  const roleOpts = roleOptions && roleOptions.length > 0 ? roleOptions : ROLE_OPTS;
  const statusOpts = statusOptions || [];

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    regNo: "",
    role: null as any,
    department: null as any,
    programme: null as any,
    batch: null as any,
    status: { value: "Active", label: "Active" } as any,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [programBatches, setProgramBatches] = useState<any[]>([]);

  useEffect(() => {
    if (form.programme?.value) {
      Models.batch
        .list({ organization_id: getOrganizationId(), programme_id: form.programme.value }, 1)
        .then((res: any) => {
          const list = Array.isArray(res) ? res : res?.data ?? res?.results ?? [];
          const opts = list.map((b: any) => ({
            value: b.id,
            label: b.name || (b.start_year && b.end_year ? `${b.start_year} - ${b.end_year}` : "") || `Batch ${b.id}`,
            programme_id: b.programme_id ?? b.programme?.id,
            programme_name: b.programme_name ?? b.programme?.programme_name ?? b.programme?.name,
          }));
          setProgramBatches(opts);
        })
        .catch((err: any) => console.error("Error loading batches for programme", err));
    } else {
      setProgramBatches([]);
    }
  }, [form.programme?.value]);

  const filteredBatchOpts = useMemo(() => {
    if (!form.programme?.value) {
      return [];
    }
    const selectedProgId = String(form.programme.value);
    const selectedProgLabel = String(form.programme.label || "").trim().toLowerCase();

    const fromProps = batchOpts.filter((b: any) => {
      const bProgId = b.programme_id ?? b.programme?.id;
      if (bProgId !== undefined && bProgId !== null) {
        return String(bProgId) === selectedProgId;
      }
      const bProgName = String(b.programme_name ?? b.programme?.programme_name ?? b.programme?.name ?? "").trim().toLowerCase();
      if (bProgName && selectedProgLabel) {
        return bProgName === selectedProgLabel;
      }
      return false;
    });

    const map = new Map<string, any>();
    fromProps.forEach((b: any) => map.set(String(b.value), b));
    programBatches.forEach((b: any) => map.set(String(b.value), b));
    return Array.from(map.values());
  }, [batchOpts, programBatches, form.programme]);

  const handleProgrammeChange = (selectedProg: any) => {
    setForm((prev) => {
      let nextBatch = prev.batch;
      if (selectedProg?.value) {
        const bProgId = prev.batch?.programme_id ?? prev.batch?.programme?.id;
        if (bProgId && String(bProgId) !== String(selectedProg.value)) {
          nextBatch = null;
        }
      } else {
        nextBatch = null;
      }
      return {
        ...prev,
        programme: selectedProg,
        batch: nextBatch,
      };
    });
  };

  useEffect(() => {
    if (open) {
      setShowPassword(false);
    }
  }, [open]);

  useEffect(() => {
    if (initialData) {
      const first = initialData.first_name || (initialData.name ? initialData.name.split(" ")[0] : "");
      const last = initialData.last_name || (initialData.name ? initialData.name.split(" ").slice(1).join(" ") : "");
      const normRole = initialData.role === "ERP_ADMIN" ? "ERP Admin" : initialData.role;

      const deptMatch =
        deptOpts.find(
          (o: any) =>
            o.value === initialData.department_id ||
            o.label === (initialData.department?.department_name || initialData.department_name || initialData.department)
        ) || (initialData.department ? toOpt(initialData.department?.department_name || initialData.department_name || initialData.department) : null);

      const progMatch =
        progOpts.find(
          (o: any) =>
            o.value === initialData.programme_id ||
            o.label === (initialData.programme?.programme_name || initialData.programme_name || initialData.programme)
        ) || (initialData.programme ? toOpt(initialData.programme?.programme_name || initialData.programme_name || initialData.programme) : null);

      const batchMatch =
        batchOpts.find(
          (o: any) =>
            o.value === initialData.batch_id ||
            o.label === (initialData.batch?.name || initialData.batch_name || initialData.batch)
        ) || (initialData.batch ? toOpt(initialData.batch?.name || initialData.batch_name || initialData.batch) : null);

      const roleMatch =
        roleOpts.find((o: any) => o.value === normRole || o.label === normRole) ||
        toOpt(normRole);

      setForm({
        firstName: first,
        lastName: last,
        email: initialData.email ?? "",
        password: "",
        regNo: initialData.register_number ?? initialData.regNo ?? (initialData.id ? `USR-${String(initialData.id).padStart(4, "0")}` : ""),
        role: roleMatch,
        department: deptMatch,
        programme: progMatch,
        batch: batchMatch,
        status: toOpt(initialData.is_active === false || initialData.status?.toLowerCase() === "inactive" ? "Inactive" : "Active"),
      });
    } else {
      setForm({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        regNo: "",
        role: null,
        department: null,
        programme: null,
        batch: null,
        status: { value: "Active", label: "Active" }
      });
    }
  }, [initialData, open, departmentOptions, programmeOptions, batchOptions, roleOptions, statusOptions]);

  const set = (key: string, val: any) => setForm((p) => ({ ...p, [key]: val }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim()) {
      Failure("Please enter first name");
      return;
    }
    if (!form.lastName.trim()) {
      Failure("Please enter last name");
      return;
    }
    if (!form.email.trim()) {
      Failure("Please enter email");
      return;
    }
    if (!isEdit && !form.password.trim()) {
      Failure("Please enter password");
      return;
    }
    if (!form.role?.value) {
      Failure("Please select a role");
      return;
    }

    const roleVal = String(form.role.value).toLowerCase();
    const isStudent = roleVal.includes("student");
    const isErpAdmin = roleVal.includes("admin");
    const isRegNoRequired = isStudent || isErpAdmin;

    if (isRegNoRequired && !form.regNo?.trim()) {
      Failure("Please enter register number");
      return;
    }

    const isActive = (form.status?.value ?? "Active").toLowerCase() === "active";

    const payload: any = {
      first_name: form.firstName.trim(),
      last_name: form.lastName.trim(),
      email: form.email.trim(),
      password: form.password ? form.password.trim() : undefined,
      role: form.role.value,
      status: form.status?.value ?? "Active",
      is_active: isActive,
      department_id: form.department?.value && Number(form.department.value) > 0 ? Number(form.department.value) : null,
      programme_id: form.programme?.value && Number(form.programme.value) > 0 ? Number(form.programme.value) : null,
      batch_id: isStudent && form.batch?.value && Number(form.batch.value) > 0 ? Number(form.batch.value) : null,
    };

    if (form.regNo?.trim()) {
      payload.register_number = form.regNo.trim();
    }

    onSubmit(payload);
  };

  const { visible, closing } = useAnimatedVisibility(open);
  useLockBodyScroll(visible);

  if (!visible) return null;

  const currentRoleVal = form.role?.value ? String(form.role.value).toLowerCase() : "";
  const isCurrentStudent = currentRoleVal.includes("student");
  const isCurrentErpAdmin = currentRoleVal.includes("admin");
  const isCurrentFaculty = currentRoleVal.includes("faculty");
  const isCurrentRegNoRequired = isCurrentStudent || isCurrentErpAdmin;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
        style={{ animation: closing ? "fadeOut 0.22s ease forwards" : "fadeIn 0.22s ease" }}
        onClick={onClose}
      />

      {/* Right-side drawer */}
      <div
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-[#DDE3FA] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        style={{ animation: closing ? "slideOutRight 0.22s ease forwards" : "slideInRight 0.22s ease" }}
      >

        {/* Header */}
        <div className="ui-modal-header !rounded-none">
          <div className="flex items-center gap-3">
            <div className="ui-icon-badge">
              {isEdit
                ? <Edit className="h-4 w-4" />
                : <PlusIcon className="h-4 w-4" />
              }
            </div>
            <div>
              <h3 className="section-ti !text-base">
                {isEdit ? "Edit User" : "Add New User"}
              </h3>
              <p className="ui-muted-text mt-0.5">
                Fill in user details: role, department, programme and batch.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-500 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto bg-white px-6 py-5 dark:bg-slate-900">
          <form id="user-form" onSubmit={handleSubmit}>
            <div className="space-y-4">

              <div className="grid grid-cols-2 gap-4">
                <TextInput variant="ui" title="First Name" required placeholder="e.g. Arun" value={form.firstName} onChange={(e) => set("firstName", e.target.value)} />
                <TextInput variant="ui" title="Last Name" required placeholder="e.g. Kumar" value={form.lastName} onChange={(e) => set("lastName", e.target.value)} />
              </div>

              <TextInput variant="ui" title="Email" required type="email" placeholder="e.g. arun@karpagam.edu" value={form.email} onChange={(e) => set("email", e.target.value)} />

              <TextInput
                variant="ui"
                title={isEdit ? "Password (leave blank to keep current)" : "Password"}
                required={!isEdit}
                type={showPassword ? "text" : "password"}
                placeholder="e.g. erp@123"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                rightIcon={
                  showPassword ? (
                    <EyeOff className="h-4 w-4 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400" />
                  ) : (
                    <Eye className="h-4 w-4 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400" />
                  )
                }
                rightIconOnlick={() => setShowPassword((prev) => !prev)}
              />

              <CustomSelect variant="ui" title="Role" required options={roleOpts} value={form.role} onChange={(v) => set("role", v)} placeholder="Select role..." />

              <TextInput
                variant="ui"
                title={isCurrentFaculty ? "Staff ID" : "Register Number"}
                required={isCurrentRegNoRequired}
                placeholder={
                  isCurrentStudent
                    ? "e.g. 2026BE0101"
                    : isCurrentErpAdmin
                      ? "e.g. ADM-001"
                      : "e.g. FAC-CSE-038"
                }
                value={form.regNo}
                onChange={(e) => set("regNo", e.target.value)}
              />
              <CustomSelect variant="ui" title="Department" options={deptOpts} value={form.department} onChange={(v) => set("department", v)} placeholder="Select department..." isClearable />
              <CustomSelect variant="ui" title="Programme" options={progOpts} value={form.programme} onChange={handleProgrammeChange} placeholder="Select programme..." isClearable />
              <CustomSelect
                variant="ui"
                title="Batch"
                options={filteredBatchOpts}
                value={form.batch}
                onChange={(v) => set("batch", v)}
                placeholder={form.programme ? "Select batch..." : "Select programme first..."}
                disabled={!form.programme}
                isClearable
              />
              <CustomSelect variant="ui" title="Status" options={statusOpts} value={form.status} onChange={(v) => set("status", v)} placeholder="Active" />

              {/* Info notice */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200/80 bg-[#EEF2FF]/60 px-4 py-3 dark:border-indigo-900/50 dark:bg-indigo-950/30">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2E24F6] dark:text-indigo-400" />
                <p className="text-xs font-medium leading-relaxed text-[#111044] dark:text-indigo-200">
                  Upon saving, an automated welcome email with initial temporary access credentials and OBC clearance will be queued for immediate delivery.
                </p>
              </div>

            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="ui-modal-footer !mt-0 bg-white px-6 py-4 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="ui-btn-secondary disabled:opacity-50"
          >
            <span>Cancel</span>
          </button>
          <button
            type="submit"
            form="user-form"
            disabled={submitting}
            className="ui-btn-primary disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />}
            <span>{submitting ? "Saving…" : isEdit ? "Update User" : "Create User"}</span>
          </button>
        </div>
      </div>
    </>
  );
};

export default AddUserModal;
