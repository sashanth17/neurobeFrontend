import { useState } from "react";
import { Upload, FileText, X, CheckCircle2, AlertCircle } from "lucide-react";
import { ModalShell } from "@/components/academic-setup/AddModals";
import CustomSelect from "@/components/FormFields/CustomSelect.component";

const toOpts = (arr: string[]) => arr.map((v) => ({ value: v, label: v }));

const IMPORT_TYPE_OPTS = toOpts(["Faculty / Staff", "Students", "All Users"]);

interface Props {
  open: boolean;
  onClose: () => void;
}

const BulkImportModal = ({ open, onClose }: Props) => {
  const [form, setForm] = useState({ importType: null as any });
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  const set = (key: string, val: any) => setForm((p) => ({ ...p, [key]: val }));

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) setFile(dropped);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setFile(e.target.files[0]);
  };

  return (
    <ModalShell
      title="Bulk Import Users"
      subtitle="Upload a CSV or Excel file to import multiple users at once."
      icon={<Upload className="h-3.5 w-3.5" />}
      open={open}
      onClose={onClose}
    >
      <form
        id="bulk-form"
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
        }}
      >
        <div className="space-y-4">
          <CustomSelect
            variant="ui"
            title="Import Type"
            required
            options={IMPORT_TYPE_OPTS}
            value={form.importType}
            onChange={(v) => set("importType", v)}
            placeholder="Select user type to import"
          />

          {/* Drop zone */}
          <div>
            <label className="ui-label mb-1.5 block">
              Upload File <span className="text-red-500">*</span>
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 transition-colors ${
                dragging
                  ? "border-indigo-500 bg-[#EEF2FF]/60"
                  : "border-[#DDE3FA] bg-[#FAFCFF] hover:border-indigo-400 hover:bg-[#EEF2FF]/30 dark:border-slate-700 dark:bg-slate-800/40"
              }`}
            >
              {file ? (
                <div className="flex items-center gap-3">
                  <FileText className="h-8 w-8 text-[#2E24F6]" />
                  <div>
                    <p className="ui-body-text !font-semibold">
                      {file.name}
                    </p>
                    <p className="ui-muted-text">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    className="ml-2 text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="mb-2 h-8 w-8 text-indigo-400" />
                  <p className="ui-body-text !font-semibold">
                    Drag & drop your file here
                  </p>
                  <p className="ui-muted-text mt-0.5">
                    or click to browse
                  </p>
                  <p className="ui-muted-text mt-1">
                    Supports .csv, .xlsx — max 5MB
                  </p>
                </>
              )}
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleFile}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </div>
          </div>

          {/* Template download */}
          <div className="flex items-center justify-between rounded-2xl border border-[#DFE6F2] bg-[#FAFCFF] px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#2E24F6]" />
              <p className="ui-body-text !text-xs">
                Download import template
              </p>
            </div>
            <button
              type="button"
              className="text-xs font-semibold text-[#2E24F6] hover:underline dark:text-indigo-400"
            >
              Download CSV
            </button>
          </div>

          {/* Info notice */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200/80 bg-[#EEF2FF]/60 px-4 py-3 dark:border-indigo-900/50 dark:bg-indigo-950/30">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#2E24F6] dark:text-indigo-400" />
            <p className="text-xs font-medium text-[#111044] dark:text-indigo-200">
              Ensure your file follows the template format. Duplicate emails
              will be skipped. All imported users will receive a welcome email.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="ui-modal-footer">
          <button
            type="button"
            onClick={onClose}
            className="ui-btn-secondary"
          >
            <span>Cancel</span>
          </button>
          <button
            type="submit"
            className="ui-btn-primary"
          >
            <span>Import Users</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

export default BulkImportModal;
