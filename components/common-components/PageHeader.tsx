import React from "react";

interface PageBannerProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  image?: string;
  hideImage?: boolean;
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
  draft?: string
}

const PageHeader = ({
  title,
  subtitle,
  icon,
  image,
  hideImage,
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
  draft
}: PageBannerProps & { records?: string }) => {
  return (
    <div className="ui-hero-card mb-4 flex items-center gap-4 lg:justify-between">
      <img
        src="/assets/images/neurobe/pageHeader/header-book.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-[57%] h-44 w-auto -translate-x-1/2 select-none object-contain opacity-90 dark:opacity-40 sm:h-52"
      />
      <div className="relative z-10 flex items-center gap-3.5">
        {!hideImage ? (
          <img
            src={image || "/assets/images/neurobe/pageHeader/course-img.png"}
            alt={title || "Page Header"}
            className="h-14 w-24 shrink-0 rounded-xl object-cover shadow-sm sm:h-24 sm:w-32"
          />
        ) : icon ? (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#D9DDFF] text-[#2E24F6]">
            {icon}
          </div>
        ) : null}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="page-ti">{title}</p>
            {records && (
              <span className="ui-badge-code">
                {records}
              </span>
            )}
            {record2 && (
              <span className="ui-badge-code">
                {record2}
              </span>
            )}
            {record3 && (
              <span className="ui-badge-success">
                {record3}
              </span>
            )}
            {/* gray record */}
            {record4 && (
              <span className="ui-badge-info">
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
              className="mt-1.5 text-xs text-slate-600 dark:text-slate-300"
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
      {(actionBtn3 || actionBtn4) && (
        <div className="relative z-10 flex items-center gap-2">
          {actionBtn4 && (
            <button
              onClick={actionBtn4?.onClick}
              className={actionBtn4?.outline ? "ui-btn-secondary" : "ui-btn-primary"}
            >
              {actionBtn4?.icon}
              <span>{actionBtn4?.label}</span>
            </button>
          )}
          {actionBtn3 && (
            <button
              onClick={actionBtn3?.onClick}
              className={actionBtn3?.outline ? "ui-btn-secondary" : "ui-btn-primary"}
            >
              {actionBtn3?.icon}
              <span>{actionBtn3?.label}</span>
            </button>
          )}
        </div>
      )}
      {(actionBtn1 || actionBtn2) && (
        <div className="relative z-10 flex items-center gap-2">
          {actionBtn2 && (
            <button
              onClick={actionBtn2?.onClick}
              className={actionBtn2?.outline ? "ui-btn-secondary" : "ui-btn-primary"}
            >
              {actionBtn2?.icon}
              <span>{actionBtn2?.label}</span>
            </button>
          )}
          {actionBtn1 && (
            <button
              onClick={actionBtn1?.onClick}
              className={
                actionBtn1?.outline
                  ? "ui-btn-secondary"
                  : actionBtn1?.view
                  ? "ui-btn-secondary"
                  : "ui-btn-primary"
              }
            >
              {actionBtn1?.icon}
              <span>{actionBtn1?.label}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default PageHeader;
