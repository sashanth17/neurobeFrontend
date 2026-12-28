import React from "react";

interface PageBannerProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  image?: string;
  hideImage?: boolean;
  plain?: boolean;
  compact?: boolean;
  actionBtn1?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    view?: boolean;
    outline?: boolean;
  };
  actionBtn2?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    outline?: boolean;
  };
  actionBtn3?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    outline?: boolean;
  };
  actionBtn4?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    outline?: boolean;
  };
  editMode?: boolean;
  records?: string;
  record2?: string;
  record3?: string;
  record4?: string;
  subContent1?: string;
  subContent2?: string;
  program?: {
    title?: string;
    value?: string;
    color?: string;
  }[];
  draft?: string;
  tabs?: {
    key: string;
    label: string;
    icon?: React.ReactNode;
  }[];
  activeTab?: string;
  onTabChange?: (key: string) => void;
  rightContent?: React.ReactNode;
  className?: string;
}

const PageHeader = ({
  title,
  subtitle,
  icon,
  image,
  hideImage,
  plain,
  compact,
  actionBtn1,
  records,
  actionBtn2,
  actionBtn3,
  actionBtn4,
  editMode,
  record2,
  record3,
  record4,
  subContent1,
  subContent2,
  program,
  draft,
  tabs,
  activeTab,
  onTabChange,
  rightContent,
  className,
}: PageBannerProps & { records?: string }) => {
  const actionButtons = [actionBtn4, actionBtn3, actionBtn2, actionBtn1].filter(
    Boolean
  ) as NonNullable<PageBannerProps["actionBtn1"]>[];

  if (plain) {
    return (
      <div className={`ui-card !py-3 !px-4 mb-4 ${className ?? ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && (
              <div className="ui-icon-badge-2 items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h1 className="section-ti truncate">{title}</h1>
                {records && (
                  <span className="ui-badge-code !text-[10px] !py-0.5 !px-2 shrink-0">
                    {records}
                  </span>
                )}
                {record2 && (
                  <span className="ui-badge-code !text-[10px] !py-0.5 !px-2 shrink-0">
                    {record2}
                  </span>
                )}
                {record3 && (
                  <span className="ui-badge-success !text-[10px] !py-0.5 !px-2 shrink-0">
                    {record3}
                  </span>
                )}
                {record4 && (
                  <span className="ui-badge-info !text-[10px] !py-0.5 !px-2 shrink-0">
                    {record4}
                  </span>
                )}
                {draft && (
                  <span className="inline-flex items-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-2.5 py-0.5 text-[10px] font-semibold text-[#C2410C] dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                    {draft}
                  </span>
                )}
              </div>
              {subtitle && (
                <p
                  className="ui-muted-text mt-0.5"
                  dangerouslySetInnerHTML={{ __html: subtitle }}
                />
              )}
            </div>
          </div>

          {(rightContent || actionButtons.length > 0) && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {rightContent}
              {actionButtons.map((btn, idx) => (
                <button
                  key={`${btn.label}-${idx}`}
                  type="button"
                  onClick={btn.onClick}
                  className={`${
                    btn.outline || btn.view ? "ui-btn-secondary-sm" : "ui-btn-primary-sm !py-1.5"
                  } cursor-pointer`}
                >
                  {btn.icon}
                  <span>{btn.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {tabs && tabs.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <nav className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5 w-fit">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => onTabChange?.(tab.key)}
                    className={`ui-tab-pill cursor-pointer whitespace-nowrap !px-3 !py-1.5 !text-xs ${
                      isActive ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`ui-hero-card ${
        compact ? "!py-3 !px-4 mb-3" : "mb-6"
      } ${className ?? ""}`}
    >
      <img
        src="/assets/images/neurobe/pageHeader/header-book.png"
        alt=""
        aria-hidden="true"
        className={`pointer-events-none absolute -top-2 left-[57%] w-auto -translate-x-1/2 select-none object-contain opacity-90 dark:opacity-40 ${
          compact ? "h-24 sm:h-28" : "h-44 sm:h-52"
        }`}
      />
      <div
        className={`relative z-10 flex flex-col justify-between lg:flex-row lg:items-center ${
          compact ? "gap-2.5" : "gap-4"
        }`}
      >
        <div className={`flex min-w-0 items-center ${compact ? "gap-2.5" : "gap-3.5"}`}>
        {!hideImage ? (
          <img
            src={image || "/assets/images/neurobe-new/header/classroom-head.webp"}
            alt={title || "Page Header"}
            className={
              compact
                ? "h-10 w-14 shrink-0 rounded-lg object-cover shadow-sm"
                : "h-14 w-24 shrink-0 rounded-xl object-cover shadow-sm sm:h-24 sm:w-32"
            }
          />
        ) : icon ? (
          <div
            className={
              compact
                ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#d0eff4] text-[#003d8e]"
                : "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#d0eff4] text-[#003d8e]"
            }
          >
            {icon}
          </div>
        ) : null}
        <div className="min-w-0">
          <div className={`flex min-w-0 flex-wrap items-center ${compact ? "gap-2" : "gap-2.5"}`}>
            <h1 className={compact ? "section-ti truncate" : "page-ti"}>{title}</h1>
            {records && (
              <span className={compact ? "ui-badge-code !text-[10px] !py-0.5 !px-2 shrink-0" : "ui-badge-code"}>
                {records}
              </span>
            )}
            {record2 && (
              <span className={compact ? "ui-badge-code !text-[10px] !py-0.5 !px-2 shrink-0" : "ui-badge-code"}>
                {record2}
              </span>
            )}
            {record3 && (
              <span className={compact ? "ui-badge-success !text-[10px] !py-0.5 !px-2 shrink-0" : "ui-badge-success"}>
                {record3}
              </span>
            )}
            {/* gray record */}
            {record4 && (
              <span className={compact ? "ui-badge-info !text-[10px] !py-0.5 !px-2 shrink-0" : "ui-badge-info"}>
                {record4}
              </span>
            )}
            {draft && (
              <span className="inline-flex items-center rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#C2410C] dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                {draft}
              </span>
            )}
          </div>
          {subtitle && (
            <p
              className={
                compact
                  ? "mt-0.5 truncate text-[11px] text-slate-600 dark:text-slate-300"
                  : "mt-1.5 text-xs text-slate-600 dark:text-slate-300"
              }
              dangerouslySetInnerHTML={{ __html: subtitle }}
            />
          )}
          {(subContent1 || subContent2 || editMode) && (
            <div className="flex items-center gap-2 pt-2">
              {subContent1 && (
                <span
                  className={`h-fit shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${
                    "border border-purple-400 bg-purple-50 text-purple-600"
                  }`}
                >
                  {subContent1}
                </span>
              )}
              {subContent2 && (
                <span
                  className={`h-fit shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${"border border-orange-200 bg-orange-50 text-orange-600"}`}
                >
                  {subContent2}
                </span>
              )}
              {editMode && (
                <span
                  className={`h-fit shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${
                    "border border-purple-400 bg-purple-50 text-purple-600"
                  }`}
                >
                  {"Edit Mode"}
                </span>
              )}
            </div>
          )}

          {program?.length > 0 && (
            <div className="mt-2 flex gap-3">
              {program.map((item) => (
                <div key={item.title} className="flex gap-1">
                  <span className="text-xs font-semibold text-[#000]">
                    {item.title} :
                  </span>
                  <span
                    className="text-xs font-semibold"
                    style={{ color: item.color ?? "#000" }}
                  >
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {(rightContent || actionButtons.length > 0) && (
        <div className={`flex shrink-0 flex-wrap items-center ${compact ? "gap-2" : "gap-2.5"}`}>
          {rightContent}
          {actionButtons.map((btn, idx) => (
            <button
              key={`${btn.label}-${idx}`}
              type="button"
              onClick={btn.onClick}
              className={
                compact
                  ? btn.outline || btn.view
                    ? "ui-btn-secondary-sm cursor-pointer"
                    : "ui-btn-primary-sm !py-1.5 cursor-pointer"
                  : btn.outline || btn.view
                  ? "ui-btn-secondary"
                  : "ui-btn-primary"
              }
            >
              {btn.icon}
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      )}
      </div>

      {tabs && tabs.length > 0 && (
        <nav className="ui-tab-bar relative z-10 !px-2 !py-1.5">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onTabChange?.(tab.key)}
                className={`ui-tab-pill ${isActive ? "ui-tab-pill-active" : "ui-tab-pill-idle"}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default PageHeader;
