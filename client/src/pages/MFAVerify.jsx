import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Loader2, Shield, Smartphone, AlertCircle, RotateCcw, Key } from "lucide-react";

export default function MFAVerify() {
  const { verifyMfa, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Get userId from state (passed from login)
  const userId = location.state?.userId;

  const [token, setToken] = useState("");
  const [status, setStatus] = useState("idle"); // idle, loading, success, error
  const [message, setMessage] = useState("");
  const [showBackup, setShowBackup] = useState(false);
  const [backupCode, setBackupCode] = useState("");

  // Reset state on mount to prevent page persistence issues
  useEffect(() => {
    setToken("");
    setStatus("idle");
    setMessage("");
    setShowBackup(false);
    setBackupCode("");
  }, []);

  useEffect(() => {
    if (!userId) {
      navigate("/login");
    }
    // Auto-focus the input
    const input = document.querySelector('input[autoComplete="one-time-code"]');
    input?.focus();
  }, [userId, navigate]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!token || token.length !== 6) {
      setMessage("Please enter a valid 6-digit code");
      return;
    }

    setStatus("loading");
    setMessage("");
    try {
      await verifyMfa(userId, token);
      setStatus("success");
      setMessage("Verified! Redirecting...");
      setTimeout(() => navigate("/"), 1000);
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Invalid code. Please try again.");
      setToken("");
    }
  };

  const handleBackupVerify = async (e) => {
    e.preventDefault();
    if (!backupCode.trim()) {
      setMessage("Please enter a backup code");
      return;
    }

    setStatus("loading");
    setMessage("");
    try {
      await verifyMfa(userId, backupCode.trim());
      setStatus("success");
      setMessage("Verified! Redirecting...");
      setTimeout(() => navigate("/"), 1000);
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Invalid backup code. Please try again.");
      setBackupCode("");
    }
  };

  const handleBackToLogin = () => {
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-dark-deep">
      <div className="w-full max-w-md glass p-8">
        <div className="text-center mb-8">
          <Shield className="w-16 h-16 mx-auto text-cyan-electric mb-4" />
          <h1 className="font-display text-2xl font-bold">Two-Factor Authentication</h1>
          <p className="text-white/50 mt-2">Enter the code from your authenticator app</p>
        </div>

        {!showBackup ? (
          <div className="space-y-6">
            <div className="glass p-4">
              <label className="block text-sm font-medium text-white/70 mb-3">
                6-Digit Code
              </label>
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                placeholder="000000"
                autoComplete="one-time-code"
                className="w-full text-center text-3xl tracking-widest font-mono py-4 bg-dark-card border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-electric/50 focus:border-transparent"
                disabled={status === "loading"}
              />
            </div>

            {status === "error" && (
              <p className="text-center text-red-400 text-sm">{message}</p>
            )}

            <button
              onClick={handleVerify}
              disabled={status === "loading" || token.length !== 6}
              className="w-full btn-primary py-3 disabled:opacity-50"
            >
              {status === "loading" ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Verify"
              )}
            </button>

            <button
              onClick={() => setShowBackup(true)}
              className="w-full btn-ghost py-2 text-sm"
            >
              <RotateCcw className="w-4 h-4 mr-2 inline" />
              Use Backup Code Instead
            </button>

            <button
              onClick={handleBackToLogin}
              className="w-full btn-ghost py-2 text-sm mt-2"
            >
              Back to Login
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="glass p-4">
              <div className="flex items-center gap-2 text-white/70 mb-3">
                <Key className="w-5 h-5 text-amber-400" />
                <span className="font-medium">Enter Backup Code</span>
              </div>
              <p className="text-xs text-white/40 mb-4">
                Each backup code can only be used once. Enter one of your saved backup codes.
              </p>
              <input
                type="text"
                value={backupCode}
                onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                className="w-full text-center text-lg tracking-wider font-mono py-3 bg-dark-card border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-transparent"
                disabled={status === "loading"}
              />
            </div>

            {status === "error" && (
              <p className="text-center text-red-400 text-sm">{message}</p>
            )}

            <button
              onClick={handleBackupVerify}
              disabled={status === "loading" || !backupCode.trim()}
              className="w-full btn-primary py-3 disabled:opacity-50"
            >
              {status === "loading" ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Verify with Backup Code"
              )}
            </button>

            <button
              onClick={() => { setShowBackup(false); setBackupCode(""); }}
              className="w-full btn-ghost py-2 text-sm"
            >
              <Smartphone className="w-4 h-4 mr-2 inline" />
              Use Authenticator App Instead
            </button>

            <button
              onClick={handleBackToLogin}
              className="w-full btn-ghost py-2 text-sm mt-2"
            >
              Back to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}