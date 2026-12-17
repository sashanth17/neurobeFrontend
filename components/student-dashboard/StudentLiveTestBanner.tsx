import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Zap, ArrowRight } from "lucide-react";
import Models from "@/imports/models.import";
import { getAuthUser } from "@/utils/function.utils";

export default function StudentLiveTestBanner() {
  const router = useRouter();
  const [liveCount, setLiveCount] = useState<number>(0);
  const [isStudent, setIsStudent] = useState(false);

  useEffect(() => {
    const groupRole = typeof window !== "undefined" ? localStorage.getItem("group") || "" : "";
    const authRole = getAuthUser()?.role || "";
    const role = (groupRole || authRole).toUpperCase();
    if (role !== "STUDENT") {
      setIsStudent(false);
      return;
    }
    setIsStudent(true);

    let cancelled = false;
    const fetchLive = () => {
      Models.student
        .getLiveTests()
        .then((res) => {
          if (!cancelled) setLiveCount(res?.total || 0);
        })
        .catch(() => {
          if (!cancelled) setLiveCount(0);
        });
    };

    fetchLive();
    const timer = setInterval(fetchLive, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [router.asPath]);

  // Do not render if not a student or if there are no live assessments
  if (!isStudent || liveCount <= 0) {
    return null;
  }

  return (
    <div className="mb-3 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/90 dark:bg-emerald-950/40 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
      <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
        </span>
        <Zap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>
          You have {liveCount} live assessment{liveCount > 1 ? "s" : ""} waiting for you.
        </span>
      </div>

      <button
        type="button"
        onClick={() => router.push("/neurobe/student-dashboard?tab=live-tests")}
        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-xs font-bold shadow-xs transition cursor-pointer"
      >
        <span>Live Assessments</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
