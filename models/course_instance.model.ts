import instance from '@/utils/axios.utils';
import { getOrganizationId } from '@/utils/function.utils';

const course_instance = {
    list: (body?: any, page?: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `course-instances/`;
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
            if (body?.created_by_id !== undefined && body?.created_by_id !== null && body?.created_by_id !== "") {
                params.append("created_by_id", String(body.created_by_id));
            }
            if (body?.created_by_register_number) {
                params.append("created_by_register_number", String(body.created_by_register_number));
            }
            if (body?.course_id) {
                params.append("course_id", String(body.course_id));
            }
            if (body?.programme_id) {
                params.append("programme_id", String(body.programme_id));
            }
            if (body?.batch_id) {
                params.append("batch_id", String(body.batch_id));
            }
            if (body?.semester) {
                params.append("semester", String(body.semester));
            }
            if (body?.is_active !== undefined) {
                params.append("is_active", String(body.is_active));
            }
            if (body?.is_archived !== undefined) {
                params.append("is_archived", String(body.is_archived));
            }
            if (body?.term_visibility !== undefined) {
                params.append("term_visibility", String(body.term_visibility));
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
            let url = `course-instances/`;
            const payload = { ...data };
            if (payload.is_archived) {
                payload.is_active = false;
            } else if (payload.is_active && payload.is_archived) {
                payload.is_active = false;
            }

            instance()
                .post(url, payload, {
                })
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
            let url = `course-instances/${id}`;
            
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

    get: (id: any) => {
        return course_instance.detail(id);
    },

    update: (id: any, data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `course-instances/${id}`;
            let payload = typeof FormData !== "undefined" && data instanceof FormData ? data : { ...data };
            if (!(payload instanceof FormData)) {
                if (payload.is_archived) {
                    payload.is_active = false;
                } else if (payload.is_active && payload.is_archived) {
                    payload.is_active = false;
                }
            }
            const config = typeof FormData !== "undefined" && payload instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : {};
            instance()
                .patch(url, payload, config)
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
            let url = `course-instances/${id}`;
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

    getSyllabusTopics: (instanceId: any) => {
        return new Promise<any>((resolve, reject) => {
            let url = `course-instances/${instanceId}/syllabus-topics`;
            instance()
                .get(url)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    updateSyllabusCompletion: (instanceId: any, data: { topic_id: number; completed_time: number; is_completed?: boolean; notes?: string }) => {
        return new Promise<any>((resolve, reject) => {
            let url = `course-instances/${instanceId}/syllabus-completion`;
            instance()
                .post(url, data)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    getAnalyticsOverview: (instanceId: any) => {
        return new Promise<any>((resolve, reject) => {
            instance()
                .get(`course-instances/${instanceId}/analytics/overview`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    getCiaDistribution: (instanceId: any, ciaTestIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (ciaTestIds !== undefined) {
                params.append("cia_test_ids", ciaTestIds.length > 0 ? ciaTestIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`course-instances/${instanceId}/analytics/cia-distribution${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    getMcqDistribution: (instanceId: any, mcqTestIds?: string[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (mcqTestIds !== undefined) {
                params.append("mcq_test_ids", mcqTestIds.length > 0 ? mcqTestIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`course-instances/${instanceId}/analytics/mcq-distribution${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    getCiaKLevel: (instanceId: any, ciaTestIds?: (number | string)[], threshold: number = 50) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (ciaTestIds !== undefined) {
                params.append("cia_test_ids", ciaTestIds.length > 0 ? ciaTestIds.join(",") : "NONE");
            }
            params.append("threshold", String(threshold));
            instance()
                .get(`course-instances/${instanceId}/analytics/cia-k-level?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    getMcqKLevel: (instanceId: any, mcqTestIds?: string[], threshold: number = 50) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (mcqTestIds !== undefined) {
                params.append("mcq_test_ids", mcqTestIds.length > 0 ? mcqTestIds.join(",") : "NONE");
            }
            params.append("threshold", String(threshold));
            instance()
                .get(`course-instances/${instanceId}/analytics/mcq-k-level?${params.toString()}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    getCoAttainment: (instanceId: any, ciaTestIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (ciaTestIds !== undefined) {
                params.append("cia_test_ids", ciaTestIds.length > 0 ? ciaTestIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`course-instances/${instanceId}/analytics/co-attainment${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    getCopoAttainment: (instanceId: any, ciaTestIds?: (number | string)[]) => {
        return new Promise<any>((resolve, reject) => {
            const params = new URLSearchParams();
            if (ciaTestIds !== undefined) {
                params.append("cia_test_ids", ciaTestIds.length > 0 ? ciaTestIds.join(",") : "NONE");
            }
            const qs = params.toString();
            instance()
                .get(`course-instances/${instanceId}/analytics/copo-attainment${qs ? `?${qs}` : ""}`)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },

    generateAnalyticsInsights: (
        instanceId: any,
        payload: {
            cia_test_ids?: (number | string)[];
            mcq_test_ids?: string[];
            cia_k_threshold?: number;
            mcq_k_threshold?: number;
        }
    ) => {
        return new Promise<any>((resolve, reject) => {
            instance()
                .post(`course-instances/${instanceId}/analytics/insights`, payload)
                .then((res) => resolve(res.data))
                .catch((error) => reject(error.response?.data?.message || error.response?.data?.detail || error.message || error));
        });
    },
};

export default course_instance;