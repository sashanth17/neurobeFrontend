import instance from '@/utils/axios.utils';
import { getOrganizationId } from '@/utils/function.utils';

const getApiError = (error: any) => {
    const data = error?.response?.data;
    if (!data) return error?.message || error || "Request failed";
    if (typeof data === "string") return data;
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
        return data.detail.map((d: any) => d?.msg || JSON.stringify(d)).join(", ");
    }
    if (data.detail && typeof data.detail === "object") {
        return data.detail.message || data.detail.detail || JSON.stringify(data.detail);
    }
    if (typeof data.message === "string") return data.message;
    if (typeof data.error === "string") return data.error;
    return data;
};

const buildUserQueryParams = (body?: any, options?: { includeRole?: boolean; page?: any }) => {
    const params = new URLSearchParams();

    const orgId = body?.organization_id || getOrganizationId();
    if (orgId) {
        params.append("organization_id", String(orgId));
    }
    if (body?.search) {
        params.append("search", body.search);
    }
    if (body?.status && body.status !== "All Statuses" && body.status !== "all_status" && body.status !== "All Status") {
        params.append("status", body.status);
    }
    if (options?.includeRole !== false && body?.role && body.role !== "All Roles" && body.role !== "all_roles") {
        params.append("role", body.role);
    }
    if (body?.department_id && body.department_id !== "All Departments" && body.department_id !== "all_depts") {
        params.append("department_id", body.department_id);
    }
    if (body?.programme_id && body.programme_id !== "All Programmes" && body.programme_id !== "all_progs") {
        params.append("programme_id", body.programme_id);
    }
    if (body?.batch_id && body.batch_id !== "All Batches" && body.batch_id !== "all_batches") {
        params.append("batch_id", body.batch_id);
    }
    if (body?.skip !== undefined) {
        params.append("skip", String(body.skip));
    }
    if (body?.limit !== undefined) {
        params.append("limit", String(body.limit));
    }
    if (options?.page) {
        params.append("page", options.page);
    }
    return params;
};

const users = {
    list: (body?: any, page?: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `users/`;
            const params = buildUserQueryParams({ limit: 10000, ...body }, { includeRole: true, page });

            if (params.toString()) {
                url += `?${params.toString()}`;
            }

            instance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    reject(getApiError(error));
                });
        });
        return promise;
    },

    counts: (body?: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `users/counts`;
            const { limit: _limit, skip: _skip, ...filterBody } = body || {};
            const params = buildUserQueryParams(filterBody, { includeRole: false });

            if (params.toString()) {
                url += `?${params.toString()}`;
            }

            instance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    reject(getApiError(error));
                });
        });
        return promise;
    },

    create: (data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `users/`;
            instance()
                .post(url, data)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    reject(getApiError(error));
                });
        });
        return promise;
    },

    detail: (id: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `users/${id}`;
            instance()
                .get(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    reject(getApiError(error));
                });
        });
        return promise;
    },

    update: (id: any, data: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `users/${id}`;
            instance()
                .patch(url, data)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    reject(getApiError(error));
                });
        });
        return promise;
    },

    delete: (id: any) => {
        let promise = new Promise((resolve, reject) => {
            let url = `users/${id}`;
            instance()
                .delete(url)
                .then((res) => {
                    resolve(res.data);
                })
                .catch((error) => {
                    reject(getApiError(error));
                });
        });
        return promise;
    },
};

export default users;