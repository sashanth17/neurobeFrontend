import React from "react";

interface StatTabCardProps {
  icon?: React.ReactNode;
  label: string;
  subLabel?: string;
  count: any;
  active?: boolean;
  onClick?: () => void;
  colorTheme?: "indigo" | "cyan" | "amber" | "purple" | "emerald" | "rose" | string;
  valueClassName?: string;
  compact?: boolean;
}

const THEME_CLASSES: Record<string, string> = {
  indigo: "stat-card-indigo",
  cyan: "stat-card-cyan",
  amber: "stat-card-amber",
  purple: "stat-card-purple",
  emerald: "stat-card-emerald",
  rose: "stat-card-rose",
};

const StatTabCard = ({
  icon,
  label,
  subLabel,
  count,
  active,
  onClick,
  colorTheme = "indigo",
  valueClassName,
  compact = false,
}: StatTabCardProps) => {
  const themeClass =
    THEME_CLASSES[colorTheme] ||
    (colorTheme.startsWith("stat-card-") ? colorTheme : "stat-card-indigo");

  return (
    <div
      onClick={onClick}
      className={`stat-card ${themeClass} ${
        compact ? "!min-h-0 !py-2 !px-3 !gap-2.5 !rounded-lg" : "!gap-4"
      } ${
        onClick ? "cursor-pointer" : ""
      } ${
        active
          ? "stat-card-active"
          : onClick
          ? "hover:shadow-sm"
          : ""
      } transition-all duration-200 select-none`}
    >
      {icon && (
        <div className="shrink-0 flex items-center justify-center">
          {icon}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className={`stat-value truncate ${compact ? "!text-base" : ""} ${valueClassName || ""}`}>{count}</p>
        <p className={`stat-label truncate ${compact ? "!text-[11px] !mt-0.5" : ""}`}>{label}</p>
        {subLabel && !compact && (
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {subLabel}
          </p>
        )}
      </div>
    </div>
  );
};

export default StatTabCard;
