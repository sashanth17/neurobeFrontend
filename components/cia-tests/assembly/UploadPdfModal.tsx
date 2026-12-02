import React, { useState } from "react";
import {
  X,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface UploadPdfModalProps {
  isOpen: boolean;
  uploading: boolean;
  onClose: () => void;
  onUpload: (file: File) => Promise<any>;
}

export const UploadPdfModal: React.FC<UploadPdfModalProps> = ({
  isOpen,
  uploading,
  onClose,
  onUpload,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [successResult, setSuccessResult] = useState<{ file_url: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== "application/pdf") {
        setErrorMessage("Please select a valid PDF file.");
        return;
      }
      setSelectedFile(file);
      setErrorMessage(null);
      setSuccessResult(null);
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile) return;
    try {
      const res = await onUpload(selectedFile);
      setSuccessResult(res);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to upload question paper PDF");
    }
  };

  return (
    <div className="ui-modal-backdrop" onClick={onClose}>
      <div className="ui-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="ui-card-header mb-4">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge !h-7 !w-7">
              <UploadCloud className="h-4 w-4" />
            </div>
            <h2 className="section-ti">
              Store Final Question Paper PDF
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="ui-btn-icon"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Success Feedback */}
        {successResult ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3 className="section-ti">
              Upload Completed
            </h3>
            <p className="section-mini-cap mt-1">
              Question paper PDF has been archived in MinIO storage.
            </p>
            {successResult.file_url && (
              <a
                href={successResult.file_url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-xs font-bold text-color2 hover:underline"
              >
                View Stored PDF Document
              </a>
            )}
            <div className="mt-6">
              <button
                type="button"
                onClick={onClose}
                className="ui-btn-primary w-full"
              >
                <span>Done</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <p className="section-mini-cap">
              Upload the finalized, formatted, or signed question paper PDF for archiving and printing distribution.
            </p>

            {errorMessage && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <label className="ui-empty-state cursor-pointer !py-8 transition-colors hover:border-indigo-400">
              <UploadCloud className="mb-2 h-8 w-8 text-tabicon" />
              <span className="section-ti-sec !text-xs">
                {selectedFile ? selectedFile.name : "Click to browse question paper PDF"}
              </span>
              <span className="ui-muted-text mt-1 !text-[11px]">
                {selectedFile
                  ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                  : "PDF format up to 25MB"}
              </span>
              <input
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                disabled={uploading}
                className="hidden"
              />
            </label>

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={onClose}
                disabled={uploading}
                className="ui-btn-secondary"
              >
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleUploadSubmit}
                disabled={!selectedFile || uploading}
                className="ui-btn-primary"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading to MinIO...</span>
                  </>
                ) : (
                  <span>Upload PDF</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UploadPdfModal;
