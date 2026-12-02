import { TrendingUp, Check, ArrowRight } from "lucide-react";

export type StepStatus = "active" | "completed" | "pending";

export interface Step {
  number: number;
  label: string;
}

const STEPS: Step[] = [
  { number: 1, label: "Upload File" },
  { number: 2, label: "Validate File" },
  { number: 3, label: "Review Results" },
  { number: 4, label: "Import Complete" },
];

interface ImportProgressStepperProps {
  currentStep: number; // 1-4
  statusLabel?: string; // e.g. "Awaiting Upload"
}

const getStepStatus = (stepNumber: number, currentStep: number): StepStatus => {
  if (stepNumber < currentStep) return "completed";
  if (stepNumber === currentStep) return "active";
  return "pending";
};

const StepCircle = ({ step, status }: { step: Step; status: StepStatus }) => {
  if (status === "completed") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
        <Check className="h-3 w-3 stroke-[3]" />
      </span>
    );
  }

  if (status === "active") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold !text-white">
        {step.number}
      </span>
    );
  }

  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-bold !text-indigo-700 dark:bg-indigo-950/60 dark:!text-indigo-300">
      {step.number}
    </span>
  );
};

const ImportProgressStepper = ({
  currentStep = 1,
  statusLabel = "Awaiting Upload",
}: ImportProgressStepperProps) => {
  const isComplete = currentStep === 4;

  return (
    <div className="ui-card">
      {/* Header row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="ui-icon-badge-2" />
          <h3 className="section-ti uppercase tracking-wider">Import Progress</h3>
        </div>

        {/* Status Badge */}
        <span
          className={
            isComplete
              ? "ui-badge-success !gap-1.5 !px-3 !py-1"
              : "ui-badge-code !gap-1.5 !rounded-full !px-3 !py-1"
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isComplete ? "bg-emerald-500" : "bg-[#2E24F6]"
            }`}
          />
          <span>{statusLabel}</span>
        </span>
      </div>

      {/* Steps Row using .ui-tab-pill-2 style with connector arrows */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        {STEPS.map((step, index) => {
          const status = getStepStatus(step.number, currentStep);
          const isLast = index === STEPS.length - 1;

          return (
            <div key={step.number} className="flex flex-1 flex-col items-center gap-2.5 lg:flex-row">
              <div
                className={`ui-tab-pill-2 w-full flex-1 justify-start ${
                  status === "active"
                    ? "ui-tab-pill-2-active"
                    : status === "completed"
                    ? "!border !border-emerald-200 !bg-emerald-50 !text-emerald-700 dark:!border-emerald-800 dark:!bg-emerald-950/40 dark:!text-emerald-300"
                    : "ui-tab-pill-2-idle"
                }`}
              >
                <StepCircle step={step} status={status} />
                <span className="truncate">{step.label}</span>
              </div>

              {!isLast && (
                <ArrowRight className="h-4 w-4 shrink-0 rotate-90 text-slate-400 lg:rotate-0" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ImportProgressStepper;
