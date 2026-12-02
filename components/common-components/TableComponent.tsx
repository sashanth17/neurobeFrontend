import { useState, useEffect } from "react";
import { DataTable } from "mantine-datatable";
import IconLoader from "@/components/Icon/IconLoader";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface TableComponentProps {
  records: any[];
  columns: any[];
  loading?: boolean;
  noRecordsText?: string;
  pageSize?: number;
  showPagination?: boolean;
  paginationLabel?: string;
  onRowClick?: (record: any, recordIndex: number) => void;
  rowClassName?: string | ((record: any, recordIndex: number) => string | undefined);
  variant?: "default" | "ui-table";
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badgeText?: string;
  footer?: React.ReactNode;
}

const TableComponent = ({
  records,
  columns,
  loading,
  noRecordsText = "No records found",
  pageSize = 8,
  showPagination = false,
  paginationLabel = "records",
  onRowClick,
  rowClassName,
  variant = "default",
  title,
  subtitle,
  icon,
  badgeText,
  footer,
}: TableComponentProps) => {
  const [page, setPage] = useState(1);

  // reset to page 1 whenever records change (e.g. filter applied)
  useEffect(() => { setPage(1); }, [records]);

  const totalPages = Math.max(1, Math.ceil((records?.length ?? 0) / pageSize));
  const paginated = showPagination
    ? records?.slice((page - 1) * pageSize, page * pageSize)
    : records;

  const goTo = (p: number) => { if (p >= 1 && p <= totalPages) setPage(p); };

  const from = (records?.length ?? 0) === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, records?.length ?? 0);

  const paginationFooter = showPagination ? (
    <div
      className={`flex items-center justify-between border-t border-slate-100 dark:border-slate-800 ${
        variant === "ui-table"
          ? "mt-3 pt-3"
          : "bg-white px-4 py-3 dark:bg-slate-900"
      }`}
    >
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
        Showing <span className="font-semibold text-slate-700 dark:text-slate-200">{from}–{to}</span> of{" "}
        <span className="font-semibold text-slate-700 dark:text-slate-200">{records?.length}</span> {paginationLabel}
      </p>

      <div className="flex items-center gap-1">
        <button
          onClick={() => goTo(page - 1)}
          disabled={page === 1}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            onClick={() => goTo(p)}
            className={`h-7 w-7 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              p === page
                ? "btn-bg text-white shadow-2xs"
                : "border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            {p}
          </button>
        ))}

        <button
          onClick={() => goTo(page + 1)}
          disabled={page === totalPages}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  ) : null;

  if (variant === "ui-table") {
    const safeRows = Array.isArray(paginated) ? paginated : [];

    return (
      <div className="ui-card">
        {title && (
          <div className="space-y-1.5 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                {icon && <div className="ui-icon-badge">{icon}</div>}
                <h3 className="section-ti">{title}</h3>
                {subtitle && <span className="section-mini-cap">{subtitle}</span>}
                {badgeText && <span className="ui-badge-code">{badgeText}</span>}
              </div>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className={`ui-table ${!title ? "!mt-0" : ""}`}>
            <thead>
              <tr>
                {columns.map((col, idx) => (
                  <th
                    key={col.accessor ?? idx}
                    className={
                      col.textAlignment === "center"
                        ? "text-center"
                        : col.textAlignment === "right"
                          ? "text-right"
                          : undefined
                    }
                    style={col.width ? { width: col.width } : undefined}
                  >
                    {col.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="py-12 text-center">
                    <div className="flex items-center justify-center py-6">
                      <IconLoader className="h-6 w-6 animate-spin text-color2" />
                    </div>
                  </td>
                </tr>
              ) : safeRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="ui-muted-text py-10 text-center">
                    {noRecordsText}
                  </td>
                </tr>
              ) : (
                safeRows.map((row, rowIndex) => {
                  const resolvedRowClass =
                    typeof rowClassName === "function"
                      ? rowClassName(row, rowIndex)
                      : rowClassName;
                  return (
                    <tr
                      key={row.id ?? rowIndex}
                      onClick={onRowClick ? () => onRowClick(row, rowIndex) : undefined}
                      className={`${onRowClick ? "cursor-pointer" : ""} ${resolvedRowClass ?? ""}`}
                    >
                      {columns.map((col, colIndex) => (
                        <td
                          key={`${col.accessor ?? colIndex}`}
                          className={
                            col.textAlignment === "center"
                              ? "text-center"
                              : col.textAlignment === "right"
                                ? "text-right"
                                : undefined
                          }
                        >
                          {col.render ? col.render(row, rowIndex) : row?.[col.accessor] ?? "—"}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {paginationFooter}
        {footer}
      </div>
    );
  }

  return (
    <div className="ui-card !p-0 overflow-hidden shadow-xs border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto datatables">
        <DataTable
          noRecordsText={noRecordsText}
          highlightOnHover
          className="whitespace-nowrap table-style"
          records={paginated}
          columns={columns}
          fetching={loading}
          onRowClick={onRowClick}
          rowClassName={rowClassName}
          customLoader={
            <div className="flex items-center justify-center py-12">
              <IconLoader className="h-6 w-6 animate-spin text-color2" />
            </div>
          }
          minHeight={200}
        />
      </div>

      {paginationFooter}
    </div>
  );
};

export default TableComponent;
