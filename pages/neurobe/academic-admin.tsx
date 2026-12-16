import React, { useEffect } from "react";
import { useDispatch } from "react-redux";
import Head from "next/head";
import { LayoutDashboard, ShieldCheck } from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import AcademicAdminDashboard from "@/components/academic-admin/AcademicAdminDashboard";

const AcademicAdminPage = () => {
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(setPageTitle("Academic Administrator Dashboard | Neurobe"));
  }, [dispatch]);

  return (
    <>
      <Head>
        <title>Academic Administrator Dashboard | Neurobe</title>
      </Head>

      <div className="w-full space-y-3 pb-8">
        {/* Compact 10% Top Panel */}
        <div className="ui-card !py-2 !px-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <LayoutDashboard className="h-5 w-5 text-[#2E24F6] shrink-0" />
            <h1 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
              Academic Administrator Dashboard
            </h1>
            <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 shrink-0 inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" />
              Institution Intelligence
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E24F6] text-white px-2.5 py-1 text-[11px] font-bold">
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </span>
          </div>
        </div>

        {/* Single Unified Dashboard View */}
        <AcademicAdminDashboard />
      </div>
    </>
  );
};

export default AcademicAdminPage;
