import axios from "axios";

import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  clearTenantContext,
  getActiveOrganizationId,
  getActiveBranchId,
  setUser as setAuthUser,
} from "../context/AuthContext";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: {
    "X-Requested-With": "medisync",
  },
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;

  const orgId = getActiveOrganizationId();
  const branchId = getActiveBranchId();

  if (orgId) {
    config.headers["x-organization-id"] = orgId;
  }
  if (branchId) {
    config.headers["x-branch-id"] = branchId;
  }

  return config;
});

let refreshingPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || "";

    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/logout");

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      try {
        if (!refreshingPromise) {
          refreshingPromise = api
            .post("/auth/refresh")
            .then((res) => {
              const nextToken = res.data?.accessToken ?? null;
              if (nextToken) setAccessToken(nextToken);
              return nextToken;
            })
            .finally(() => {
              refreshingPromise = null;
            });
        }
        const nextToken = await refreshingPromise;
        if (nextToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        }
        // Re-apply tenant context based on current auth state.
        const orgId = getActiveOrganizationId();
        const branchId = getActiveBranchId();
        if (orgId) originalRequest.headers["x-organization-id"] = orgId;
        else delete originalRequest.headers["x-organization-id"];
        if (branchId) originalRequest.headers["x-branch-id"] = branchId;
        else delete originalRequest.headers["x-branch-id"];
        return api(originalRequest);
      } catch (refreshError) {
        clearAccessToken();
        clearTenantContext();
        setAuthUser(null);
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const roleHomePath = (role) => {
  switch (role) {
    case "admin":
      return "/admin";
    case "doctor":
      return "/doctor";
    case "patient":
    default:
      return "/patient";
  }
};

export const errMsg = (err, fallback = "Something went wrong. Please try again.") =>
  err?.response?.data?.message || err?.message || fallback;

export default api;