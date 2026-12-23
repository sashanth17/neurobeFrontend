import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { ArrowLeft, Calendar, Clock, Loader2, Play, Zap } from "lucide-react";
import Models from "@/imports/models.import";
import { StudentMcqTestItem, StudentProfile } from "@/models/student.model";

interface StudentLiveTestsViewProps {
  onBack: () => void;
}

export default function StudentLiveTestsView({ onBack }: StudentLiveTestsViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [tests, setTests] = useState<StudentMcqTestItem[]>([]);
  const [student, setStudent] = useState<StudentProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getLiveTests()
      .then((res) => {
        if (cancelled) return;
        setTests(res?.live_tests || []);
        setStudent(res?.student || null);
      })
      .catch((err) => {
        console.error("Failed to fetch live tests", err);
        if (!cancelled) setTests([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStartTest = (test: StudentMcqTestItem) => {
    const codeQuery = test.secure_code ? `&code=${encodeURIComponent(test.secure_code)}` : "";
    const emailQuery = student?.email ? `&email=${encodeURIComponent(student.email)}` : "";
    router.push(
      `/neurobe/student-mcq-test?test_id=${test.raw_id}${codeQuery}&student_id=${student?.id || ""}${emailQuery}`
    );
  };

  return (
    <div className="space-y-4">
      <div className="ui-card !py-3 !px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="ui-btn-secondary-sm cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <div className="flex items-center gap-2">
            <div className="ui-icon-badge !text-emerald-600 dark:!text-emerald-400">
              <Zap className="w-4 h-4" />
            </div>
            <h2 className="section-ti">
              Live Assessments ({tests.length})
            </h2>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-14">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : tests.length === 0 ? (
        <div className="ui-card ui-empty-state space-y-2">
          <Zap className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="section-ti-sec">
            No Live Assessments Right Now
          </p>
          <p className="ui-muted-text">
            You have no pending live MCQ assessments at the moment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {tests.map((test) => (
            <div
              key={test.id}
              className="ui-card !p-4 border-l-4 border-l-emerald-500 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 mb-1 inline-block">
                      {test.course_code || "ASSESSMENT"}
                    </span>
                    <h3 className="section-ti-sec truncate">
                      {test.title}
                    </h3>
                    <p className="ui-muted-text !text-[11px] truncate">{test.course_name}</p>
                  </div>
                  <span className="ui-badge-success inline-flex items-center gap-1 !text-[10px] !py-0.5 !px-2 flex-shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-inherit">Live</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 ui-muted-text !text-[11px] pt-1">
                  {test.test_date && (
                    <span className="inline-flex items-center gap-1 text-inherit">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {test.test_date}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-inherit">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {test.duration_minutes} mins
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStartTest(test)}
                className="ui-btn-success-sm w-full justify-center cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Assessment</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
