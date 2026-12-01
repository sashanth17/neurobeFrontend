import { useRef, useState, useEffect, DragEvent, ChangeEvent } from "react";

interface FileUploadDropzoneProps {
  onFileSelect?: (file: File | null) => void;
  Validate?: () => void;
  loading?: boolean;
  file?: File | null;
}

const ACCEPTED_EXTENSIONS = [".xlsx", ".xls", ".csv"];
const ACCEPT_ATTR = ".xlsx,.xls,.csv";

const FileUploadDropzone = ({
  onFileSelect,
  Validate,
  loading = false,
  file,
}: FileUploadDropzoneProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(file ?? null);

  useEffect(() => {
    setSelectedFile(file ?? null);
  }, [file]);

  const handleFile = (file: File) => {
    const ext = "." + file.name.split(".").pop()?.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.includes(ext)) return;
    setSelectedFile(file);
    onFileSelect?.(file);
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => setIsDragging(false);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    // reset so same file can be re-selected
    e.target.value = "";
  };

  const removeFile = () => {
    setSelectedFile(null);
    onFileSelect?.(null);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Section heading */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-badge-code !rounded-full !px-2 !py-0.5">2</span>
          <h3 className="section-ti">Upload Excel or CSV File</h3>
          <span className="section-mini-cap">(Excel (.xlsx, .xls) and CSV (.csv))</span>
        </div>
        <button
          type="button"
          disabled={!selectedFile || loading}
          className="ui-btn-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          onClick={Validate}
        >
          <span>{loading ? "Validating..." : "Validate"}</span>
        </button>
      </div>

      {/* Drop zone */}
      <div
        onClick={() => !selectedFile && inputRef.current?.click()}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`relative flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-200 ${
          isDragging
            ? "border-indigo-500 bg-[#EEF2FF]/70 dark:bg-indigo-950/30"
            : selectedFile
            ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/20"
            : "border-[#DDE3FA] bg-white hover:border-indigo-400 hover:bg-[#EEF2FF]/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-indigo-500"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          className="hidden"
          onChange={onInputChange}
        />

        {selectedFile ? (
          /* ── File selected state ── */
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6 text-emerald-600 dark:text-emerald-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="ui-body-text !font-semibold">
                {selectedFile.name}
              </p>
              <p className="ui-muted-text mt-0.5">
                {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeFile();
              }}
              className="ui-btn-secondary-sm !border-rose-200 !text-rose-600 hover:!bg-rose-50 dark:!border-rose-800 dark:!text-rose-400"
            >
              <span>Remove</span>
            </button>
          </div>
        ) : (
          /* ── Empty / drag state ── */
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#D9DDFF] dark:bg-indigo-950/60">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6 text-[#2E24F6] dark:text-indigo-300"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1M16 8l-4-4-4 4M12 4v12"
                />
              </svg>
            </div>
            <div>
              <p className="ui-body-text !font-semibold">
                Click to select or drag and drop your file
              </p>
              <p className="ui-muted-text mt-1">
                Upload your file to validate the data before import.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FileUploadDropzone;
