import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside an AuthProvider");
  return ctx;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkSession = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user || null);
    } catch {
      setUser(null);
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
    setUser(data.user);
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
    }
  }, []);

  const verifyMfa = useCallback(async (userId, code) => {
    const { data } = await api.post("/auth/mfa/verify-login", { userId, code });
    setUser(data.user);
    return data.user;
  }, []);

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
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}