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
}: TableComponentProps) => {
  const [page, setPage] = useState(1);

  // reset to page 1 whenever records change (e.g. filter applied)
  useEffect(() => { setPage(1); }, [records]);

  const totalPages = Math.max(1, Math.ceil(records?.length / pageSize));
  const paginated  = showPagination
    ? records?.slice((page - 1) * pageSize, page * pageSize)
    : records;

  const goTo = (p: number) => { if (p >= 1 && p <= totalPages) setPage(p); };

  const from = records?.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const to   = Math.min(page * pageSize, records?.length);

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

      {showPagination && (
        <div className="flex items-center justify-between border-t border-slate-100 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          {/* count */}
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-700 dark:text-slate-200">{from}–{to}</span> of{" "}
            <span className="font-semibold text-slate-700 dark:text-slate-200">{records?.length}</span> {paginationLabel}
          </p>

          {/* pages */}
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
      )}
    </div>
  );
};

export default TableComponent;
