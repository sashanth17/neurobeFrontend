import instance from '@/utils/axios.utils';
import { getOrganizationId } from '@/utils/function.utils';

const department = {
    list: (body?: any, page?: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `departments/`;
            const params = new URLSearchParams();

            const orgId = body?.organization_id || getOrganizationId();
            if (orgId) {
                params.append("organization_id", String(orgId));
            }

            if (body?.search) {
                params.append("search", body.search);
            }

            if (body?.status) {
                params.append("status", body.status);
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
            let url = `departments/`;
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

    detail: (id: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `departments/${id}`;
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

    update: (id: any, data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `departments/${id}`;
            instance()
                .patch(url, data)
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
            let url = `departments/${id}`;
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

    my_assigned_departments: (params?: { faculty_id?: number; batch_id?: number }) => {
        let promise = new Promise((resolve, reject) => {
            let url = `departments/my-assigned-departments`;
            const q = new URLSearchParams();
            if (params?.faculty_id) {
                q.append("faculty_id", String(params.faculty_id));
            }
            if (params?.batch_id) {
                q.append("batch_id", String(params.batch_id));
            }
            if (q.toString()) {
                url += `?${q.toString()}`;
            }
            instance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.detail || error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
        return promise;
    },

    getDepartmentDashboard: (
        departmentId: any,
        batchId?: number,
        thresholds?: { pass_threshold?: number; k_level_threshold?: number; syllabus_threshold?: number }
    ) => {
        return new Promise((resolve, reject) => {
            const url = batchId
                ? `departments/${departmentId}/department-dashboard?batch_id=${batchId}`
                : `departments/${departmentId}/department-dashboard`;
            instance()
                .get(url, { params: thresholds })
                .then((res) => resolve(res.data))
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.detail || error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
    },

    getInstitutionDashboard: (
        organizationId?: any,
        thresholds?: { pass_threshold?: number; k_level_threshold?: number; syllabus_threshold?: number }
    ) => {
        return new Promise((resolve, reject) => {
            const orgId = organizationId || getOrganizationId() || 1;
            instance()
                .get(`organizations/${orgId}/institution-dashboard`, { params: thresholds })
                .then((res) => resolve(res.data))
                .catch((error) => {
                    if (error.response) {
                        reject(error.response.data?.detail || error.response.data?.message || error.response.data);
                    } else {
                        reject(error);
                    }
                });
        });
    },

    analytics_overview: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/overview${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_syllabus_completion: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/syllabus-completion${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_cia_distribution: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/cia-distribution${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_mcq_distribution: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/mcq-distribution${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_cia_k_level: (
        departmentIds?: (number | string)[],
        threshold: number = 50,
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            params.append("threshold", String(threshold));
            instance()
                .get(`departments/analytics/cia-k-level?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_mcq_k_level: (
        departmentIds?: (number | string)[],
        threshold: number = 50,
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            params.append("threshold", String(threshold));
            instance()
                .get(`departments/analytics/mcq-k-level?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_co_attainment: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/co-attainment${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_outcomes_matrix: (
        departmentIds?: (number | string)[],
        departmentId?: number | string,
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (departmentId !== undefined && departmentId !== null && departmentId !== "") {
                params.append("department_id", String(departmentId));
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/outcomes-matrix${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_courses_breakdown: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/courses-breakdown${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_insights_history: () => {
        return new Promise<any>((resolve, reject) => {
            instance()
                .get(`departments/analytics/insights/history`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_batch_po_attainment: (batchId?: number | string, departmentId?: number | string) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (batchId !== undefined && batchId !== null && batchId !== "") {
                params.append("batch_id", String(batchId));
            }
            if (departmentId !== undefined && departmentId !== null && departmentId !== "") {
                params.append("department_id", String(departmentId));
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/batch-po-attainment${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_insights: (payload: {
        department_ids?: (number | string)[];
        cia_k_threshold?: number;
        mcq_k_threshold?: number;
    }) => {
        return new Promise<any>((resolve, reject) => {
            instance()
                .post(`departments/analytics/insights`, payload)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_batch_cia: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/batch-cia${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_batch_mcq: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/batch-mcq${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_batch_k_level: (
        departmentIds?: (number | string)[],
        threshold: number = 50,
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            params.append("threshold", String(threshold));
            instance()
                .get(`departments/analytics/batch-k-level?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_classes_performance: (
        departmentIds?: (number | string)[],
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`departments/analytics/classes-performance${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },

    analytics_attention_required: (
        departmentIds?: (number | string)[],
        syllabusThreshold: number = 50,
        courseIds?: (number | string)[],
        instanceIds?: (number | string)[]
    ) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (departmentIds !== undefined) {
                params.append("department_ids", departmentIds.length > 0 ? departmentIds.join(",") : "NONE");
            }
            if (courseIds !== undefined) {
                params.append("course_ids", courseIds.length > 0 ? courseIds.join(",") : "NONE");
            }
            if (instanceIds !== undefined) {
                params.append("instance_ids", instanceIds.length > 0 ? instanceIds.join(",") : "NONE");
            }
            params.append("syllabus_threshold", String(syllabusThreshold));
            instance()
                .get(`departments/analytics/attention-required?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.detail || error.response?.data?.message || error.message || error));
        });
    },
};

export default department;