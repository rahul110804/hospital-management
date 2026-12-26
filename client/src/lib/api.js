import axios from "axios";
import {
  getAccessToken,
  getActiveOrganizationId,
  getActiveBranchId,
} from "../context/AuthContext";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: {
    "X-Requested-With": "medisync",
  },
});

// Request interceptor: attach Authorization: Bearer <accessToken> and tenant context headers
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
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
        refreshingPromise = refreshingPromise || api.post("/auth/refresh");
        await refreshingPromise;
        refreshingPromise = null;
        return api(originalRequest);
      } catch (refreshError) {
        refreshingPromise = null;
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