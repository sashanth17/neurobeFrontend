type ImportType = "user" | "course";

interface DownloadTemplateProps {
  importType: ImportType;
  onDownload?: () => void;
  loading?: boolean;
}

const TEMPLATE_META: Record<
  ImportType,
  { required: string[]; optional: string[]; filename: string }
> = {
  user: {
    required: ["Email", "First Name", "Role (Faculty / Student)", "Register Number"],
    optional: ["Last Name", "Department", "Programme", "Batch"],
    filename: "users_bulk_import_template.csv",
  },
  course: {
    required: ["Course Code", "Course Title"],
    optional: ["Status"],
    filename: "courses_bulk_import_template.csv",
  },
};

const DownloadTemplate = ({
  importType,
  onDownload,
  loading = false,
}: DownloadTemplateProps) => {
  const meta = TEMPLATE_META[importType];

  return (
    <div className="flex h-full flex-col">
      {/* Section heading */}
      <div className="mb-3 flex items-center gap-2">
        <span className="ui-badge-code !rounded-full !px-2 !py-0.5">1</span>
        <h3 className="section-ti">Download Template</h3>
      </div>

      <p className="ui-body-text mb-4 !text-[13px]">
        Download the standardized template file before uploading{" "}
        {importType === "user" ? "user" : "course"} data.
      </p>

      {/* Required / Optional fields card */}
      <div className="ui-subcard mb-5 flex-1 space-y-2 p-4">
        <p className="ui-body-text !text-[13px]">
          <span className="ui-label font-bold">Required: </span>
          {meta.required.join(", ")}
        </p>
        <p className="ui-body-text !text-[13px]">
          <span className="ui-label font-bold">Optional: </span>
          {meta.optional.join(", ")}
        </p>
      </div>

      {/* Download button */}
      <button
        type="button"
        onClick={onDownload}
        disabled={loading}
        className="ui-btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#2E24F6] border-t-transparent" />
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1M12 4v12m0 0l-4-4m4 4l4-4"
            />
          </svg>
        )}
        <span>
          {loading
            ? "Downloading..."
            : `Download ${importType === "user" ? "User" : "Course"} Template`}
        </span>
      </button>
    </div>
  );
};

export default DownloadTemplate;
