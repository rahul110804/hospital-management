import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside an AuthProvider");
  return ctx;
};

let accessToken = null;
export function setAccessToken(token) { accessToken = token; }
export function getAccessToken() { return accessToken; }
export function clearAccessToken() { accessToken = null; }

let activeOrganizationId = null;
let activeBranchId = null;
export function setActiveOrganizationId(id) { activeOrganizationId = id; }
export function getActiveOrganizationId() { return activeOrganizationId; }
export function setActiveBranchId(id) { activeBranchId = id; }
export function getActiveBranchId() { return activeBranchId; }
export function clearTenantContext() {
  activeOrganizationId = null;
  activeBranchId = null;
}

// Allow api.js (and others) to reset the React user state on refresh failure.
let setUserExternal = null;
export function registerSetUser(fn) { setUserExternal = fn; }
export function setUser(user) { if (setUserExternal) setUserExternal(user); }

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const setUser = useCallback((u) => { setUserState(u); }, []);
  // expose to api.js so a failed refresh logs the user out cleanly.
  useEffect(() => { registerSetUser(setUser); }, [setUser]);
  const [orgId, setOrgId] = useState(null);
  const [branchId, setBranchId] = useState(null);
  const [loading, setLoading] = useState(true);

  const syncTenant = useCallback((u) => {
    const nextOrg = u?.activeOrganizationId ?? u?.organizationId ?? u?.orgId ?? u?.activeOrgId ?? (Array.isArray(u?.memberships) ? u.memberships[0]?.organizationId ?? u.memberships[0]?.orgId ?? null : null) ?? null;
    const nextBranch = u?.activeBranchId ?? u?.branchId ?? null;

    setActiveOrganizationId(nextOrg);
    setActiveBranchId(nextBranch);
    setOrgId(nextOrg);
    setBranchId(nextBranch);
  }, []);

  const checkSession = useCallback(async () => {
    try {
      // Bootstrap access token from refresh cookie on hard reload.
      if (!getAccessToken()) {
        try {
          const refreshRes = await api.post("/auth/refresh");
          if (refreshRes.data?.accessToken) setAccessToken(refreshRes.data.accessToken);
        } catch {
          // no session
        }
      }
      const { data } = await api.get("/auth/me");
      if (data.accessToken) setAccessToken(data.accessToken);
      const u = data.user || null;
      setUserState(u);
      syncTenant(u);
    } catch {
      setUserState(null);
      clearAccessToken();
      clearTenantContext();
      setOrgId(null);
      setBranchId(null);
    } finally {
      setLoading(false);
    }
  }, [syncTenant]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post("/auth/login", {
      email: email.trim().toLowerCase(),
      password,
    });
    if (data.mfaRequired) return { mfaRequired: true, userId: data.userId };
    if (data.accessToken) setAccessToken(data.accessToken);
    setUserState(data.user);
    syncTenant(data.user);
    return data.user;
  }, [syncTenant]);

  const register = useCallback(async ({ name, email, password, consent = true }) => {
    const { data } = await api.post("/auth/register", {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      consent: Boolean(consent),
    });
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Clear local auth state even if the network request fails.
    } finally {
      setUserState(null);
      clearAccessToken();
      clearTenantContext();
      setOrgId(null);
      setBranchId(null);
    }
  }, []);

  const verifyMfa = useCallback(async (userId, code) => {
    const { data } = await api.post("/auth/mfa/verify-login", { userId, code });
    if (data.accessToken) setAccessToken(data.accessToken);
    setUserState(data.user);
    syncTenant(data.user);
    return data.user;
  }, [syncTenant]);

  const switchContext = useCallback(async (organizationId, nextBranchId) => {
    const { data } = await api.post("/admin/context", {
      organizationId,
      branchId: nextBranchId,
    });
    const nextOrg = data.context?.activeOrganizationId ?? organizationId ?? null;
    const nextBranch = data.context?.activeBranchId ?? nextBranchId ?? null;
    setActiveOrganizationId(nextOrg);
    setActiveBranchId(nextBranch);
    setOrgId(nextOrg);
    setBranchId(nextBranch);
    await checkSession();
    return data.context;
  }, [checkSession]);

  const getMfaStatus = useCallback(async () => (await api.get("/auth/mfa/status")).data, []);
  const setupMfa = useCallback(async () => (await api.post("/auth/mfa/setup")).data, []);
  const enableMfa = useCallback(async (code) => (await api.post("/auth/mfa/verify", { code })).data, []);
  const disableMfa = useCallback(async (password, code) => (await api.post("/auth/mfa/disable", { password, code })).data, []);
  const generateBackupCodes = useCallback(async () => (await api.post("/auth/mfa/backup-codes")).data, []);
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const { data } = await api.post("/auth/change-password", { currentPassword, newPassword });
    clearAccessToken();
    return data;
  }, []);
  const sendVerificationEmail = useCallback(async (email) => (await api.post("/auth/send-verification", { email })).data, []);
  const verifyEmail = useCallback(async (token) => (await api.post("/auth/verify-email", { token })).data, []);
  const resendVerificationEmail = useCallback(async (email) => (await api.post("/auth/verify-email/resend", { email })).data, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        activeOrganizationId: orgId,
        activeBranchId: branchId,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser: checkSession,
        verifyMfa,
        getMfaStatus,
        setupMfa,
        enableMfa,
        disableMfa,
        generateBackupCodes,
        changePassword,
        sendVerificationEmail,
        verifyEmail,
        resendVerificationEmail,
        switchContext,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}