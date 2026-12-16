import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import Head from "next/head";
import { LayoutDashboard, LogOut, ShieldCheck } from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import { userData } from "@/store/userConfigSlice";
import Models from "@/imports/models.import";
import { Success } from "@/utils/function.utils";
import AcademicAdminDashboard from "@/components/academic-admin/AcademicAdminDashboard";

const AcademicAdminPage = () => {
  const dispatch = useDispatch();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    dispatch(setPageTitle("Academic Administrator Dashboard | Neurobe"));
  }, [dispatch]);

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      const refreshToken = localStorage.getItem("refresh");
      try {
        await Models.auth.logout(refreshToken ? { refresh: refreshToken } : {});
      } catch (apiErr) {
        console.warn("Logout API warning:", apiErr);
      }
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("refresh");
      localStorage.removeItem("userId");
      localStorage.removeItem("role");
      localStorage.removeItem("group");
      localStorage.removeItem("user");
      localStorage.removeItem("organization_id");
      sessionStorage.clear();
      dispatch(userData(null));
      Success("Logged out successfully");
      router.replace("/auth/signin");
    }
  };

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

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#2E24F6] text-white px-2.5 py-1 text-[11px] font-bold">
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 px-2.5 py-1 text-[11px] font-bold cursor-pointer transition disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? "Logging out..." : "Logout"}</span>
            </button>
          </div>
        </div>

        {/* Single Unified Dashboard View */}
        <AcademicAdminDashboard />
      </div>
    </>
  );
};

export default AcademicAdminPage;
