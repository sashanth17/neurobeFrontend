import instance, { commonInstance } from '@/utils/axios.utils';
import { getOrganizationId } from '@/utils/function.utils';

const course = {
    list: (body?: any, page?: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `courses/`;
            const params = new URLSearchParams();

            const orgId = body?.organization_id || getOrganizationId();
            if (orgId) {
                params.append("organization_id", String(orgId));
            }

            if (body?.search) {
                params.append("search", body.search);
            }
            if (body?.status && body.status !== "All Statuses" && body.status !== "all_status") {
                params.append("status", body.status);
            }
            if (body?.department_id) {
                params.append("department_id", String(body.department_id));
            }
            if (body?.coordinator_id) {
                params.append("coordinator_id", String(body.coordinator_id));
            }
            if (body?.instructor_id) {
                params.append("instructor_id", String(body.instructor_id));
            }
            if (body?.assigned_user_id) {
                params.append("assigned_user_id", String(body.assigned_user_id));
            }
            if (body?.created_by_id !== undefined && body?.created_by_id !== null && body?.created_by_id !== "") {
                params.append("created_by_id", String(body.created_by_id));
            }
            if (body?.created_by_register_number) {
                params.append("created_by_register_number", String(body.created_by_register_number));
            }
            if (body?.course_instance_id) {
                params.append("course_instance_id", String(body.course_instance_id));
            }
            if (body?.programme_id) {
                params.append("programme_id", String(body.programme_id));
            }
            if (body?.batch_id) {
                params.append("batch_id", String(body.batch_id));
            }
            if (body?.limit) {
                params.append("limit", String(body.limit));
            }
            if (page) {
                params.append("page", page);
            }

            if (params.toString()) {
                url += `?${params.toString()}`;
            }

            instance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    create: (data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `courses/`;
            const config = typeof FormData !== "undefined" && data instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : {};
            instance()
                .post(url, data, config)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    detail: (id: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `courses/${id}`;
            instance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    details: (id: any) => course.detail(id),

    update: (id: any, data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `courses/${id}`;
            const config = typeof FormData !== "undefined" && data instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : {};
            instance()
                .patch(url, data, config)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    delete: (id: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `courses/${id}`;
            instance()
                .delete(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    create_course_coordinators: (data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `course-coordinators/`;
            instance()
                .post(url, data)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },


    create_course_instructors: (data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `course-instructors/`;
            instance()
                .post(url, data)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    coordinator_dashboard_overview: (data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `course-coordinators/dashboard-overview`;
            if (data.coordinator_id) {
                url += `?coordinator_id=${encodeURIComponent(data.coordinator_id)}`;
            }
             if (data.semester) {
                url += `&semester=${encodeURIComponent(data.semester)}`;
            }

              if (data.search) {
                url += `&search=${encodeURIComponent(data.search)}`;
            }

            instance()
                .get(url, data)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    faculty_dashboard_overview: (data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `faculties/dashboard-overview`;
            const params = new URLSearchParams();
            const facultyId = data.faculty_id || data.coordinator_id;
            if (facultyId) {
                params.append("faculty_id", String(facultyId));
            }
            if (data.semester) {
                params.append("semester", String(data.semester));
            }
            if (data.search) {
                params.append("search", String(data.search));
            }

            if (params.toString()) {
                url += `?${params.toString()}`;
            }

            instance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    my_assigned_courses: (params?: { faculty_id?: number }) => {
        return new Promise((resolve, reject) => {
            let url = `course/dashboard/my-courses`;
            if (params?.faculty_id) {
                url += `?faculty_id=${params.faculty_id}`;
            }
            commonInstance()
                .get(url)
                .then((res) => resolve(res.data))
                .catch((error) => {
                    reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error);
                });
        });
    },

    my_assigned_departments: (params?: { faculty_id?: number }) => {
        return new Promise((resolve, reject) => {
            let url = `course/dashboard/my-departments`;
            if (params?.faculty_id) {
                url += `?faculty_id=${params.faculty_id}`;
            }
            commonInstance()
                .get(url)
                .then((res) => resolve(res.data))
                .catch((error) => {
                    reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error);
                });
        });
    },

    course_portfolio: (courseId: number | string) => {
        return new Promise((resolve, reject) => {
            let url = `course/dashboard/courses/${courseId}/portfolio`;
            commonInstance()
                .get(url)
                .then((res) => {
                    const sortedPortfolio = {
                        ...res.data,
                        versions: Object.fromEntries(
                        Object.entries(res.data.versions).map(([key, value]: [string, any]) => [
                            key,
                            [...value]
                        .sort(
                            (a, b) =>
                            (a.version_id ?? a.extraction_version_id) -
                            (b.version_id ?? b.extraction_version_id)
                        )
                        .map((item, index) => ({
                            ...item,
                            version_number: index + 1,
                        })),
                    ])
                    ),
                };
                    resolve(sortedPortfolio)
                })
                .catch((error) => {
                    reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error);
                });
        });
    },

    analytics_overview: (courseId: number | string, instanceIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/overview${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_syllabus_completion: (courseId: number | string, instanceIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/syllabus-completion${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_cia_distribution: (courseId: number | string, instanceIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/cia-distribution${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_mcq_distribution: (courseId: number | string, instanceIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/mcq-distribution${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_cia_k_level: (courseId: number | string, instanceIds?: (number | string)[], threshold: number = 50) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            params.append("threshold", String(threshold));
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/cia-k-level?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_mcq_k_level: (courseId: number | string, instanceIds?: (number | string)[], threshold: number = 50) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            params.append("threshold", String(threshold));
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/mcq-k-level?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_co_attainment: (courseId: number | string, instanceIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/co-attainment${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_outcomes_matrix: (
        courseId: number | string,
        instanceIds?: (number | string)[],
        departmentId?: number | string
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            if (departmentId !== undefined && departmentId !== null && departmentId !== "") {
                params.append("department_id", String(departmentId));
            }
            const qs = params.toString();
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/outcomes-matrix${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_classroom_performance: (courseId: number | string, instanceIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/classroom-performance${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_question_bank: (courseId: number | string) => {
        return new Promise<any>((resolve, reject) => {
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/question-bank`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_insights_history: (courseId: number | string) => {
        return new Promise<any>((resolve, reject) => {
            commonInstance()
                .get(`course/dashboard/courses/${courseId}/analytics/insights/history`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    analytics_insights: (
        courseId: number | string,
        payload: { instance_ids?: (number | string)[]; cia_k_threshold?: number; mcq_k_threshold?: number }
    ) => {
        return new Promise<any>((resolve, reject) => {
            commonInstance()
                .post(`course/dashboard/courses/${courseId}/analytics/insights`, payload)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error));
        });
    },

    course_question_bank: (courseId: number | string) => {
        return new Promise((resolve, reject) => {
            let url = `course/dashboard/courses/${courseId}/question-bank`;
            commonInstance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    reject(error?.response?.data?.detail || error?.response?.data?.message || error?.message || error);
                });
        });
    },

};

export default course;