import React, { useEffect, useState } from "react";
import { APP_NAME } from "@/utils/constant.utils";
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
    dispatch(setPageTitle(`Academic Administrator Dashboard | ${APP_NAME}`));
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
        <title>Academic Administrator Dashboard | {APP_NAME}</title>
      </Head>

      <div className="w-full space-y-3 pb-8">
        {/* Compact Header Panel */}
        <div className="ui-card !py-3 !px-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <LayoutDashboard className="ui-icon-badge-2 shrink-0" />
            <h1 className="section-ti truncate">
              Academic Administrator Dashboard
            </h1>
            <span className="ui-badge-code shrink-0 inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Institution Intelligence
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5">
              <span className="ui-tab-pill ui-tab-pill-active !px-3 !py-1.5 !text-xs">
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Dashboard</span>
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="ui-btn-danger-sm cursor-pointer"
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
