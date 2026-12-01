import { Users, Archive, Eye, EyeOff, UserPlus } from "lucide-react";
import IconEdit from "@/components/Icon/IconEdit";

// ─── Shared cells ─────────────────────────────────────────────────────────────
export const StatusCell = ({ status }: { status: string }) => (
  <span className={status === "Active" ? "ui-badge-success whitespace-nowrap" : "ui-badge-danger whitespace-nowrap"}>
    <span className={`h-1.5 w-1.5 rounded-full ${status === "Active" ? "bg-emerald-500" : "bg-rose-500"}`} />
    {status}
  </span>
);

const ProgrammeBadge = ({ programme }: { programme: string }) => (
  <span className="ui-badge-purple whitespace-nowrap">
    {programme}
  </span>
);

// ─── Mock data ────────────────────────────────────────────────────────────────
export const MOCK_OFFERINGS = [
  {
    id: 1,
    code: "CS",
    course: "CS301 Data Structures",
    subtitle: "3 Credits",
    programme: "B.Tech CSE",
    batch: "2025-29",
    term: "Semester 5",
    ay: "AY 2024-25",
    coordinator: "Arjun Kumar",
    coordinatorInfo: "Coordinator Info",
    instructors: ["Arjun Kumar", "Priya Schram"],
    students: 40,
    status: "Active",
    type: "Faculty",
  },
  {
    id: 2,
    code: "CS",
    course: "CS301 Data Structures",
    subtitle: "3 Credits",
    programme: "B.Tech CSE",
    batch: "2025-29",
    term: "Semester 5",
    ay: "AY 2024-25",
    coordinator: "Arjun Kumar",
    coordinatorInfo: "Coordinator Info",
    instructors: ["Arjun Kumar", "Priya Schram"],
    students: 40,
    status: "Active",
    type: "Faculty",
  },
  {
    id: 3,
    code: "CS",
    course: "CS302 Database Management Systems",
    subtitle: "3 Credits",
    programme: "B.Tech CSE",
    batch: "2024-28",
    term: "Semester 4",
    ay: "AY 2024-25",
    coordinator: "Priya Balwani",
    coordinatorInfo: "Coordinator Info",
    instructors: ["Priya Schram", "Sanjay Murugan"],
    students: 65,
    status: "Active",
    type: "Faculty",
  },
  {
    id: 4,
    code: "CS",
    course: "CS303 Operating Systems",
    subtitle: "3 Credits",
    programme: "B.Tech CSE",
    batch: "2024-28",
    term: "Semester 4",
    ay: "AY 2024-25",
    coordinator: "Vignesh Kumar",
    coordinatorInfo: "Coordinator Info",
    instructors: ["Vignesh Kumar"],
    students: 38,
    status: "Active",
    type: "Faculty",
  },
  {
    id: 5,
    code: "EC",
    course: "EC201 Digital Signal Processing",
    subtitle: "3 Credits",
    programme: "B.Tech ECE",
    batch: "2025-29",
    term: "Semester 3",
    ay: "AY 2024-25",
    coordinator: "Vignesh Kumar",
    coordinatorInfo: "Coordinator Info",
    instructors: ["Vignesh Kumar"],
    students: 42,
    status: "Active",
    type: "Faculty",
  },
];

// ─── Column factory — accepts onEdit, onManageStudents, onToggleArchive callbacks ──
export const makeCourseOfferingColumns = (
  onEdit?: (row: any) => void,
  onManageStudents?: (row: any) => void,
  onToggleArchive?: (row: any) => void
) => [
  {
    accessor: "course",
    title: "COURSE INSTANCE",
    render: (row: any) => {
      const code = row.course_code || row.code || "CS";
      const title = row.course_instance_name || row.course || row.course_title || "Course Instance";
      const sub = row.course_title ? `${row.course_code || ""} · ${row.course_title}` : (row.subtitle || `Semester ${row.semester || 1}`);
      return (
        <div className="flex items-center gap-2.5 min-w-[200px]">
          <span className="ui-badge-code h-8 min-w-[36px] shrink-0 justify-center font-mono !px-2">
            {code.substring(0, 4)}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#111044] dark:text-gray-100 truncate">{title}</p>
            <p className="ui-muted-text truncate">{sub}</p>
          </div>
        </div>
      );
    },
  },
  {
    accessor: "programme",
    title: "PROGRAMME",
    textAlignment: "center",
    render: (row: any) => (
      <ProgrammeBadge programme={row.programme_name || row.programme || "B.Tech"} />
    ),
  },
  {
    accessor: "semester",
    title: "TERM / SEMESTER",
    textAlignment: "center",
    render: (row: any) => (
      <span className="whitespace-nowrap text-xs font-semibold text-slate-700 dark:text-slate-200">
        {row.semester ? `Semester ${row.semester}` : (row.term || "Semester 1")}
      </span>
    ),
  },
  {
    accessor: "created_by",
    title: "CREATED BY",
    render: (row: any) => (
      <div className="flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-slate-700 dark:text-slate-200">
        <Users className="h-3.5 w-3.5 shrink-0 text-[#2E24F6] dark:text-indigo-400" />
        <span>{row.created_by_name || row.created_by || `User #${row.created_by_id || 1}`}</span>
      </div>
    ),
  },
  {
    accessor: "students",
    title: "ENROLLED STUDENTS",
    textAlignment: "center",
    render: (row: any) => {
      const count =
        row.student_count ??
        row.students_count ??
        row.enrolled_students_count ??
        row.enrolled_count ??
        row.students ??
        row.total_enrolled ??
        0;
      return (
        <span className="ui-badge-info whitespace-nowrap font-mono">
          {count} Students
        </span>
      );
    },
  },
  {
    accessor: "term_visibility",
    title: "STUDENT VISIBILITY",
    textAlignment: "center",
    render: (row: any) => {
      const isVisible = row.term_visibility !== false;
      return (
        <span
          className={
            isVisible
              ? "ui-badge-success whitespace-nowrap"
              : "ui-badge-pill !py-0.5 !px-2.5 !text-[11px] whitespace-nowrap"
          }
        >
          {isVisible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          <span>{isVisible ? "Visible" : "Hidden"}</span>
        </span>
      );
    },
  },
  {
    accessor: "is_archived",
    title: "ARCHIVED",
    textAlignment: "center",
    render: (row: any) => (
      <span className={row.is_archived ? "ui-badge-warning whitespace-nowrap" : "ui-badge-info whitespace-nowrap"}>
        <span className={`h-1.5 w-1.5 rounded-full ${row.is_archived ? "bg-amber-500" : "bg-blue-500"}`} />
        <span>{row.is_archived ? "Archived" : "Active"}</span>
      </span>
    ),
  },
  {
    accessor: "status",
    title: "STATUS",
    textAlignment: "center",
    render: (row: any) => {
      const isActive = !row.is_archived && row.is_active !== false && row.status !== "Inactive";
      return <StatusCell status={isActive ? "Active" : "Inactive"} />;
    },
  },
  {
    accessor: "actions",
    title: "ACTIONS",
    textAlignment: "center",
    render: (row: any) => (
      <div className="flex items-center justify-center gap-2 whitespace-nowrap">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onManageStudents?.(row);
          }}
          className="ui-btn-secondary-sm cursor-pointer"
          title="Manage Students"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Students</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleArchive?.(row);
          }}
          className={`ui-btn-icon !p-1.5 cursor-pointer ${
            row.is_archived
              ? "!border-amber-300 !bg-amber-50 !text-amber-700 hover:!bg-amber-100"
              : "text-slate-500 hover:!text-amber-600 hover:!bg-amber-50"
          }`}
          title={row.is_archived ? "Unarchive Instance" : "Archive Instance"}
        >
          <Archive className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit?.(row);
          }}
          className="ui-btn-icon-edit cursor-pointer"
          title="Edit Course Instance"
        >
          <IconEdit className="h-4 w-4" />
        </button>
      </div>
    ),
  },
];

// keep static export for backward compat
export const COURSE_OFFERING_COLUMNS = makeCourseOfferingColumns(() => {});
