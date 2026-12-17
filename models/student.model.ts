import instance from '@/utils/axios.utils';
import { getOrganizationId } from '@/utils/function.utils';

export interface StudentProfile {
  id: string;
  enrollment_number: string;
  register_number: string;
  user_id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  department_id?: number;
  department_name?: string;
  programme_id?: number;
  programme_name?: string;
  batch_id?: number;
  batch_name?: string;
  semester?: number;
}

export interface StudentEnrolledCourse {
  course_id: number;
  course_instance_id: number;
  course_code: string;
  course_name: string;
  instance_name?: string;
  semester?: number;
  credits?: number;
  is_archived: boolean;
  enrollment_status?: string;
  enrolled_on?: string;
}

export interface StudentOverviewResponse {
  status: string;
  student: StudentProfile | null;
  stats: {
    live_assessments_count: number;
    live_courses_count: number;
    total_courses_count: number;
    upcoming_assessments_count: number;
  };
  enrolled_courses: StudentEnrolledCourse[];
}

export interface StudentMcqTestItem {
  id: string;
  raw_id: string;
  source: string;
  title: string;
  test_code: string;
  test_type: string;
  description: string;
  course_id: number;
  course_code: string;
  course_name: string;
  course_instance_id?: number;
  test_date?: string;
  start_time?: string;
  end_time?: string;
  test_window_start?: string;
  test_window_end?: string;
  duration_minutes: number;
  total_marks: number;
  status: 'Upcoming' | 'Live' | 'Completed' | 'Draft' | 'Cancelled';
  raw_status?: string;
  have_viva?: boolean;
  question_count?: number;
  topics?: string[];
  secure_code?: string;
  is_submitted?: boolean;
  can_start?: boolean;
  my_score_pct?: number | null;
}

const buildQuery = (params?: Record<string, string | number | undefined>) => {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      searchParams.append(k, String(v));
    }
  });
  const q = searchParams.toString();
  return q ? `?${q}` : '';
};

const student = {
  getOverview: (params?: { student_id?: string }) =>
    instance().get<StudentOverviewResponse>(`students/me/overview${buildQuery(params)}`).then((r) => r.data),

  getLiveTests: (params?: { student_id?: string }) =>
    instance().get<{ status: string; student: StudentProfile | null; total: number; live_tests: StudentMcqTestItem[] }>(
      `students/me/live-tests${buildQuery(params)}`
    ).then((r) => r.data),

  getCiaMarksChart: (params?: { student_id?: string }) =>
    instance().get(`students/me/analytics/cia-marks${buildQuery(params)}`).then((r) => r.data),

  getMcqMarksChart: (params?: { student_id?: string }) =>
    instance().get(`students/me/analytics/mcq-marks${buildQuery(params)}`).then((r) => r.data),

  getCiaKLevel: (params?: { student_id?: string; course_ids?: number[] }) =>
    instance().get(
      `students/me/analytics/cia-k-level${buildQuery({
        student_id: params?.student_id,
        course_ids: params?.course_ids !== undefined ? (params.course_ids.length ? params.course_ids.join(',') : 'NONE') : undefined,
      })}`
    ).then((r) => r.data),

  getMcqKLevel: (params?: { student_id?: string; course_ids?: number[] }) =>
    instance().get(
      `students/me/analytics/mcq-k-level${buildQuery({
        student_id: params?.student_id,
        course_ids: params?.course_ids !== undefined ? (params.course_ids.length ? params.course_ids.join(',') : 'NONE') : undefined,
      })}`
    ).then((r) => r.data),

  getPoAttainment: (params?: { student_id?: string; scope?: 'live' | 'overall' | 'average' }) =>
    instance().get(`students/me/analytics/po-attainment${buildQuery(params)}`).then((r) => r.data),

  getCourseDashboard: (courseInstanceId: number | string, params?: { student_id?: string }) =>
    instance().get(`students/me/courses/${courseInstanceId}/dashboard${buildQuery(params)}`).then((r) => r.data),

  getCourseMcqTests: (courseInstanceId: number | string, params?: { status?: string; student_id?: string }) =>
    instance().get<{ status: string; tests: StudentMcqTestItem[] }>(
      `students/me/courses/${courseInstanceId}/mcq-tests${buildQuery(params)}`
    ).then((r) => r.data),

  getCourseCiaPapers: (courseInstanceId: number | string, params?: { student_id?: string }) =>
    instance().get(`students/me/courses/${courseInstanceId}/cia-papers${buildQuery(params)}`).then((r) => r.data),

  list: (params?: any) => {
    const orgId = params?.organization_id || getOrganizationId();
    const q = buildQuery({
      organization_id: orgId,
      skip: params?.skip,
      limit: params?.limit,
      search: params?.search,
    });
    return instance().get<any[]>(`students/${q}`).then((r) => r.data);
  },

  getById: (id: string) => instance().get<any>(`students/${id}`).then((r) => r.data),
};

export default student;
