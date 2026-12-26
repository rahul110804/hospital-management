import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside an AuthProvider");
  return ctx;
};

// In-memory access token storage (not persisted to localStorage/sessionStorage for security)
let accessToken = null;

export function setAccessToken(token) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function clearAccessToken() {
  accessToken = null;
}

// Tenant/organization context storage (in-memory, not persisted)
let activeOrganizationId = null;
let activeBranchId = null;

export function setActiveOrganizationId(id) {
  activeOrganizationId = id;
}

export function getActiveOrganizationId() {
  return activeOrganizationId;
}

export function setActiveBranchId(id) {
  activeBranchId = id;
}

export function getActiveBranchId() {
  return activeBranchId;
}

export function clearTenantContext() {
  activeOrganizationId = null;
  activeBranchId = null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      const u = data.user || null;
      setUser(u);
      // Restore tenant context from the user record (set by protect middleware / context switch)
      setActiveOrganizationId(u?.activeOrganizationId ?? null);
      setActiveBranchId(u?.activeBranchId ?? null);
    } catch {
      setUser(null);
      clearAccessToken();
      clearTenantContext();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post("/auth/login", {
      email: email.trim().toLowerCase(),
      password,
    });
    // Check if MFA is required
    if (data.mfaRequired) {
      return { mfaRequired: true, userId: data.userId };
    }
    // Store access token in memory
    if (data.accessToken) {
      setAccessToken(data.accessToken);
    }
    setUser(data.user);
    setActiveOrganizationId(data.user?.activeOrganizationId ?? null);
    setActiveBranchId(data.user?.activeBranchId ?? null);
    return data.user;
  }, []);

  const register = useCallback(async ({ name, email, password, consent = true }) => {
    const { data } = await api.post("/auth/register", {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      consent: Boolean(consent),
    });
    // Registration no longer auto-logs in; returns a message instead
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore network/logout errors and clear local state anyway
    } finally {
      setUser(null);
      clearAccessToken();
      clearTenantContext();
    }
  }, []);

  const verifyMfa = useCallback(async (userId, code) => {
    const { data } = await api.post("/auth/mfa/verify-login", { userId, code });
    if (data.accessToken) {
      setAccessToken(data.accessToken);
    }
    setUser(data.user);
    setActiveOrganizationId(data.user?.activeOrganizationId ?? null);
    setActiveBranchId(data.user?.activeBranchId ?? null);
    return data.user;
  }, []);

  const switchContext = useCallback(async (organizationId, branchId) => {
    const { data } = await api.post("/admin/context", {
      organizationId,
      branchId,
    });
    setActiveOrganizationId(data.context?.activeOrganizationId ?? organizationId ?? null);
    setActiveBranchId(data.context?.activeBranchId ?? branchId ?? null);
    // Refresh user record to reflect the new active context
    await checkSession();
    return data.context;
  }, [checkSession]);

  const getMfaStatus = useCallback(async () => {
    const { data } = await api.get("/auth/mfa/status");
    return data;
  }, []);

  const setupMfa = useCallback(async () => {
    const { data } = await api.post("/auth/mfa/setup");
    return data;
  }, []);

  const enableMfa = useCallback(async (code) => {
    const { data } = await api.post("/auth/mfa/verify", { code });
    return data;
  }, []);

  const disableMfa = useCallback(async (password, code) => {
    const { data } = await api.post("/auth/mfa/disable", { password, code });
    return data;
  }, []);

  const generateBackupCodes = useCallback(async () => {
    const { data } = await api.post("/auth/mfa/backup-codes");
    return data;
  }, []);

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const { data } = await api.post("/auth/change-password", { currentPassword, newPassword });
    // Change password logs out all sessions - clear token
    clearAccessToken();
    return data;
  }, []);

  const sendVerificationEmail = useCallback(async (email) => {
    const { data } = await api.post("/auth/send-verification", { email });
    return data;
  }, []);

  const verifyEmail = useCallback(async (token) => {
    const { data } = await api.post("/auth/verify-email", { token });
    return data;
  }, []);

  const resendVerificationEmail = useCallback(async (email) => {
    const { data } = await api.post("/auth/verify-email/resend", { email });
    return data;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser: checkSession,
        // MFA methods
        verifyMfa,
        getMfaStatus,
        setupMfa,
        enableMfa,
        disableMfa,
        generateBackupCodes,
        // Change password
        changePassword,
        // Email verification
        sendVerificationEmail,
        verifyEmail,
        resendVerificationEmail,
        // Tenant context
        switchContext,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}