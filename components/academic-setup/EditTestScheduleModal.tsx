import React, { useState, useEffect } from "react";
import Flatpickr from "react-flatpickr";
import "flatpickr/dist/flatpickr.css";
import {
  X,
  Lock,
  Clock,
  Settings,
  Calendar as CalendarIcon,
  Copy,
  Check,
  Key,
} from "lucide-react";

// Body scroll lock hook
const useLockBodyScroll = (active: boolean) => {
  useEffect(() => {
    if (active) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [active]);
};

// Animated visibility hook for modal open/close transitions
const useAnimatedVisibility = (open: boolean, duration = 220) => {
  const [visible, setVisible] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setClosing(false);
      setVisible(true);
    } else if (visible) {
      setClosing(true);
      const t = setTimeout(() => {
        setVisible(false);
        setClosing(false);
      }, duration);
      return () => clearTimeout(t);
    }
  }, [open]);

  return { visible, closing };
};

export interface EditTestScheduleModalProps {
  open: boolean;
  onClose: () => void;
  testData?: {
    testCode?: string;
    courseCodeTitle?: string;
    testName?: string;
    unitLabel?: string;
    topics?: string;
    questionsCount?: string | number;
    duration?: string;
    testDate?: string;
    startTime?: string;
    endTime?: string;
    secureCode?: string;
    maxTabSwitches?: number;
    haveViva?: boolean;
  } | null;
  onSave?: (data: any) => void;
}

export const EditTestScheduleModal: React.FC<EditTestScheduleModalProps> = ({
  open,
  onClose,
  testData,
  onSave,
}) => {
  const { visible, closing } = useAnimatedVisibility(open);
  useLockBodyScroll(visible);

  // Form State
  const [testDate, setTestDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [secureCode, setSecureCode] = useState("");
  const [copied, setCopied] = useState(false);

  // Sync testData prop when opened
  useEffect(() => {
    if (testData && open) {
      const now = new Date();
      const startMins = Math.ceil((now.getMinutes() + 2) / 5) * 5;
      const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), startMins);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
      const formatTime12 = (d: Date) => {
        let hh = d.getHours();
        const mm = d.getMinutes().toString().padStart(2, "0");
        const period = hh >= 12 ? "PM" : "AM";
        hh = hh % 12;
        hh = hh ? hh : 12;
        return `${hh.toString().padStart(2, "0")}:${mm} ${period}`;
      };

      setTestDate(testData.testDate || startDate.toLocaleDateString("en-GB"));
      setStartTime(testData.startTime || formatTime12(startDate));
      setEndTime(testData.endTime || formatTime12(endDate));
      setSecureCode(testData.secureCode || "");
    }
  }, [testData, open]);

  // Generate random passcode (e.g. CN-9X4V)
  const handleGenerateCode = () => {
    const prefix = (testData?.testCode || testData?.courseCodeTitle || "MC")
      .replace(/[^a-zA-Z]/g, "")
      .slice(0, 2)
      .toUpperCase() || "MC";
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = `${prefix}-`;
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setSecureCode(code);
  };

  // Copy passcode to clipboard
  const handleCopyCode = () => {
    navigator.clipboard.writeText(secureCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = () => {
    if (onSave) {
      onSave({
        ...testData,
        testDate,
        startTime,
        endTime,
        secureCode,
      });
    }
    onClose();
  };

  if (!visible) return null;

  const code = testData?.testCode || "-";
  const course = testData?.courseCodeTitle || "-";
  const name = testData?.testName || "-";
  const unit = testData?.unitLabel || "-";
  const topics = testData?.topics || "-";
  const questionsCount = testData?.questionsCount || "-";
  const duration = testData?.duration || "-";

  return (
    <div
      className="ui-modal-backdrop !z-[100]"
      style={{
        animation: closing
          ? "fadeOut 0.22s ease forwards"
          : "fadeIn 0.22s ease",
      }}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0"
        onClick={onClose}
      />

      {/* Modal Dialog Card */}
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DDE3FA] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        style={{
          animation: closing
            ? "slideDown 0.22s ease forwards"
            : "slideUp 0.22s ease",
        }}
      >
        {/* Modal Header */}
        <div className="ui-modal-header !mb-0 !gap-4 shrink-0 border-b border-[#DDE3FA] bg-[#f9faff] px-6 py-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="ui-icon-badge !h-10 !w-10 shrink-0 rounded-xl bg-[#D9DDFF] text-[#2E24F6] dark:bg-indigo-950/50 dark:text-indigo-400">
              <CalendarIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="section-ti !text-base">
                  Edit Test Schedule &amp; Access
                </h3>
                <span className="ui-table-code">{code}</span>
              </div>
              <p className="ui-muted-text !text-xs truncate">
                {course}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-400 transition hover:bg-[#EEF2FF] hover:text-[#2E24F6] dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto bg-[#F8F9FD] p-6 space-y-4 dark:bg-slate-950/50">
          {/* SECTION 1: READ-ONLY COORDINATOR DETAILS */}
          <div className="ui-card !p-4 space-y-3">
            <div className="ui-card-header !pb-2.5">
              <div className="flex items-center gap-2">
                <span className="ui-icon-badge !h-7 !w-7 rounded-lg bg-[#D9DDFF] text-[#2E24F6]">
                  <Lock className="h-3.5 w-3.5" />
                </span>
                <span className="section-ti-sec uppercase tracking-wider !text-xs">
                  Read-Only Coordinator Details
                </span>
              </div>
              <span className="ui-badge-code !rounded-full">{code}</span>
            </div>

            {/* Readonly Metadata Rows */}
            <div className="ui-subcard !p-0 divide-y divide-[#DDE3FA]/70 !bg-[#f9faff] px-4 text-xs dark:divide-slate-800 dark:!bg-slate-800/40">
              <div className="grid grid-cols-3 px-4 py-2.5 items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">
                  Test Name
                </span>
                <span className="col-span-2 font-bold text-slate-900 dark:text-white">
                  {name}
                </span>
              </div>

              <div className="grid grid-cols-3 px-4 py-2.5 items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">
                  Unit
                </span>
                <span className="col-span-2 font-bold text-slate-900 dark:text-white">
                  {unit}
                </span>
              </div>

              <div className="grid grid-cols-3 px-4 py-2.5 items-start gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold pt-0.5">
                  Topics
                </span>
                <span className="col-span-2 font-bold text-slate-900 dark:text-white leading-relaxed">
                  {topics}
                </span>
              </div>

              <div className="grid grid-cols-3 px-4 py-2.5 items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">
                  Question Count
                </span>
                <span className="col-span-2 font-bold text-slate-900 dark:text-white">
                  {questionsCount}
                </span>
              </div>

              <div className="grid grid-cols-3 px-4 py-2.5 items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">
                  Test Duration
                </span>
                <div className="col-span-2">
                  <span className="ui-badge-code !inline-flex !items-center !gap-1.5 !rounded-full">
                    <Clock className="h-3 w-3" />
                    <span>{duration}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2: INSTRUCTOR EXECUTION SETTINGS */}
          <div className="ui-card !p-4 space-y-4">
            <div className="ui-card-header !pb-2.5">
              <div className="flex items-center gap-2">
                <span className="ui-icon-badge !h-7 !w-7 rounded-lg bg-[#D9DDFF] text-[#2E24F6]">
                  <Settings className="h-3.5 w-3.5" />
                </span>
                <div>
                  <span className="section-ti-sec uppercase tracking-wider !text-xs block">
                    Instructor Execution Settings
                  </span>
                  <p className="ui-muted-text !text-[11px]">
                    Configure test schedule and secure entry passcode for students.
                  </p>
                </div>
              </div>
            </div>

            {/* Test Date */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Test Date <span className="text-rose-500">*</span>
                </label>
                <span className="ui-muted-text !text-[11px]">
                  Date students will attempt the test
                </span>
              </div>
              <div className="relative">
                <Flatpickr
                  value={testDate}
                  options={{
                    dateFormat: "d/m/Y",
                  }}
                  className="ui-input !h-10 !pr-10 !text-xs !font-semibold cursor-pointer"
                  onChange={(_, dateStr) => setTestDate(dateStr)}
                />
                <CalendarIcon className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            {/* Start Time & End Time */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Start Time */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Start Time <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Flatpickr
                    value={startTime}
                    options={{
                      noCalendar: true,
                      enableTime: true,
                      dateFormat: "h:i K",
                    }}
                    className="ui-input !h-10 !pr-10 !text-xs !font-semibold cursor-pointer"
                    onChange={(_, dateStr) => setStartTime(dateStr)}
                  />
                  <Clock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              {/* End Time */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  End Time <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Flatpickr
                    value={endTime}
                    options={{
                      noCalendar: true,
                      enableTime: true,
                      dateFormat: "h:i K",
                    }}
                    className="ui-input !h-10 !pr-10 !text-xs !font-semibold cursor-pointer"
                    onChange={(_, dateStr) => setEndTime(dateStr)}
                  />
                  <Clock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>
            </div>

            {/* Secure Test Code */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Secure Test Code <span className="text-rose-500">*</span>
                </label>
                <span className="ui-muted-text !text-[11px]">
                  Student authorization passcode
                </span>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                {/* Input box */}
                <div className="relative flex-1 min-w-[160px]">
                  <Key className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={secureCode}
                    onChange={(e) => setSecureCode(e.target.value.toUpperCase())}
                    className="ui-input !h-10 !pl-10 font-mono !text-xs !font-bold text-[#2E24F6] dark:text-indigo-300"
                    placeholder="CN-XXXX"
                  />
                </div>

                {/* Generate Button */}
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="ui-btn-secondary-sm !h-10 cursor-pointer whitespace-nowrap"
                >
                  <span>Generate Code</span>
                </button>

                {/* Copy Button */}
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="ui-btn-secondary-sm !h-10 cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>

              <p className="ui-muted-text mt-1.5 !text-[11px]">
                Students must enter this passcode to launch the test during the scheduled window.
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="ui-modal-footer !mt-0 !justify-between shrink-0 bg-[#f9faff] px-6 py-4 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="ui-btn-secondary cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="ui-btn-primary cursor-pointer"
          >
            <Check className="h-4 w-4" />
            <span>Save Test Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditTestScheduleModal;
