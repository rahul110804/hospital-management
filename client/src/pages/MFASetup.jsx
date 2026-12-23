import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Loader2, Smartphone, Shield, CheckCircle, AlertCircle, Copy, Check, Trash2, Key, RotateCcw, Eye, EyeOff } from "lucide-react";

export default function MFASetup() {
  const { setupMfa, enableMfa, disableMfa, generateBackupCodes, getMfaStatus, user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: setup/enabled view, 2: verify, 3: backup codes
  const [mfaData, setMfaData] = useState(null);
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("idle"); // idle, loading, success, error
  const [message, setMessage] = useState("");
  const [backupCodes, setBackupCodes] = useState([]);
  const [copiedIndex, setCopiedIndex] = useState(-1);
  const [showDisableConfirm, setShowDisableConfirm] = useState(false);
  const [disableForm, setDisableForm] = useState({ password: "", code: "" });
  const [showDisableCode, setShowDisableCode] = useState(false);

  // Reset all state on mount to prevent page persistence issues
  useEffect(() => {
    setStep(1);
    setMfaData(null);
    setToken("");
    setStatus("idle");
    setMessage("");
    setBackupCodes([]);
    setCopiedIndex(-1);
    setShowDisableConfirm(false);
    setDisableForm({ password: "", code: "" });
    setShowDisableCode(false);
  }, []);

  useEffect(() => {
    // Only admin and doctor can access MFA setup
    if (user && (user.role === "admin" || user.role === "doctor")) {
      loadMfaStatus();
    } else {
      navigate("/");
    }
  }, [user, navigate]);

  const loadMfaStatus = async () => {
    setStatus("loading");
    try {
      const data = await getMfaStatus();
      if (data.mfaEnabled) {
        // MFA already enabled - show status page
        setStep(1);
        setMfaData({ enabled: true, backupCodesCount: data.backupCodesCount });
        setStatus("idle");
      } else {
        // MFA not enabled - show setup
        loadSetup();
      }
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Failed to load MFA status");
    }
  };

  const loadSetup = async () => {
    setStatus("loading");
    try {
      const data = await setupMfa();
      setMfaData(data);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Failed to load MFA setup");
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!token || token.length !== 6) {
      setMessage("Please enter a valid 6-digit code");
      return;
    }

    setStatus("loading");
    setMessage("");
    try {
      await enableMfa(token);
      setStatus("success");
      setMessage("MFA enabled successfully! Saving your backup codes...");
      // Generate and show backup codes
      const { data } = await fetch("/api/auth/mfa/backup-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-requested-with": "medisync" },
        credentials: "include"
      }).then(r => r.json());
      setBackupCodes(data.backupCodes);
      setStep(3);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Invalid code. Please try again.");
      setToken("");
    }
  };

  const copyCode = async (code, index) => {
    await navigator.clipboard.writeText(code);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(-1), 2000);
  };

  const handleDone = () => {
    navigate("/");
  };

  const renderStep1 = () => {
    // MFA is already enabled - show status page
    if (mfaData?.enabled) {
      return (
        <div className="space-y-6">
          <div className="text-center">
            <Shield className="w-16 h-16 mx-auto text-green-400 mb-4" />
            <h2 className="font-display text-xl font-bold">MFA Enabled</h2>
            <p className="text-white/50 mt-2">Your account is protected with two-factor authentication</p>
          </div>

          <div className="glass p-4">
            <div className="flex items-center gap-3 p-3 bg-green-500/10 border border-green-500/20 rounded-lg mb-4">
              <Shield className="w-5 h-5 text-green-400 flex-shrink-0" />
              <div>
                <p className="font-medium text-green-300">MFA Status: Active</p>
                <p className="text-sm text-white/60">{mfaData.backupCodesCount} backup code(s) remaining</p>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => {
                  setShowDisableConfirm(true);
                  setDisableForm({ password: "", code: "" });
                }}
                className="w-full btn-ghost flex items-center justify-center gap-2 text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/30 border border-white/10"
              >
                <Trash2 className="w-4 h-4" />
                <span>Disable MFA</span>
              </button>

              <button
                onClick={handleGenerateBackupCodes}
                disabled={status === "loading"}
                className="w-full btn-ghost flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Generate New Backup Codes</span>
              </button>
            </div>
          </div>

          {/* Disable MFA Confirmation Modal */}
          {showDisableConfirm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
              <div className="glass w-full max-w-md p-6 animate-fade-in">
                <div className="text-center mb-6">
                  <Trash2 className="w-12 h-12 mx-auto text-rose-400 mb-3" />
                  <h3 className="font-display text-lg font-bold">Disable MFA?</h3>
                  <p className="text-white/50 mt-2">Enter your password and a 6-digit code to confirm</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-white/70">Password</label>
                    <div className="relative">
                      <input
                        type={showDisableCode ? "text" : "password"}
                        value={disableForm.password}
                        onChange={(e) => setDisableForm({ ...disableForm, password: e.target.value })}
                        className="w-full pl-10 pr-12 py-3 bg-dark-card border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-electric/50 focus:border-transparent"
                        placeholder="Enter your password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDisableCode(!showDisableCode)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                      >
                        {showDisableCode ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-white/70">6-Digit Code (or backup code)</label>
                    <input
                      type="text"
                      value={disableForm.code}
                      onChange={(e) => setDisableForm({ ...disableForm, code: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                      maxLength={6}
                      placeholder="000000"
                      className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-dark-card border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-electric/50 focus:border-transparent"
                      autoComplete="one-time-code"
                    />
                    <p className="text-xs text-white/40">Enter code from authenticator app or a backup code</p>
                  </div>

                  {status === "error" && (
                    <p className="text-center text-red-400 text-sm">{message}</p>
                  )}

                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => { setShowDisableConfirm(false); setDisableForm({ password: "", code: "" }); }}
                      className="flex-1 btn-ghost py-2"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleDisableMfa}
                      disabled={status === "loading" || !disableForm.password || !disableForm.code}
                      className="flex-1 btn-primary py-2 disabled:opacity-50"
                    >
                      {status === "loading" ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Disabling...
                        </>
                      ) : (
                        "Disable MFA"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // MFA not enabled - show setup
    return (
      <div className="space-y-6">
        <div className="text-center">
          <Shield className="w-16 h-16 mx-auto text-cyan-electric mb-4" />
          <h2 className="font-display text-xl font-bold">Set Up Two-Factor Authentication</h2>
          <p className="text-white/50 mt-2">Add an extra layer of security to your account</p>
        </div>

        {mfaData && (
          <div className="space-y-4">
            <div className="glass p-4">
              <p className="text-sm text-white/60 mb-2">Scan this QR code with your authenticator app:</p>
              <div className="flex justify-center">
                <img
                  src={mfaData.qrCode}
                  alt="MFA QR Code"
                  className="w-48 h-48 bg-white p-2 rounded-lg"
                />
              </div>
              <p className="text-xs text-white/40 text-center mt-2">Or enter this secret key manually:</p>
              <div className="flex items-center justify-center gap-2 mt-2">
                <code className="bg-dark-card px-3 py-1 rounded text-sm font-mono text-cyan-electric break-all max-w-[80%]">{mfaData.secret}</code>
                <button
                  onClick={() => navigator.clipboard.writeText(mfaData.secret)}
                  className="btn-ghost p-2"
                  title="Copy secret key"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="glass p-4">
              <label className="block text-sm font-medium text-white/70 mb-2">
                Enter the 6-digit code from your authenticator app
              </label>
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                placeholder="000000"
                className="w-full text-center text-2xl tracking-widest font-mono py-3 bg-dark-card border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-electric/50 focus:border-transparent"
                autoComplete="one-time-code"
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
                "Verify & Enable MFA"
              )}
            </button>
          </div>
        )}

        {!mfaData && status !== "loading" && (
          <button onClick={loadSetup} className="w-full btn-primary py-3">
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            Loading...
          </button>
        )}
      </div>
    );
  };

  const handleGenerateBackupCodes = async () => {
    setStatus("loading");
    setMessage("");
    try {
      const { data } = await generateBackupCodes();
      setBackupCodes(data.backupCodes);
      setStep(3);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Failed to generate backup codes");
    }
  };

  const handleDisableMfa = async () => {
    setStatus("loading");
    setMessage("");
    try {
      await disableMfa(disableForm.password, disableForm.code);
      // Refresh user to update mfaEnabled status
      await refreshUser();
      setShowDisableConfirm(false);
      setDisableForm({ password: "", code: "" });
      loadMfaStatus();
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Failed to disable MFA. Check password and code.");
    }
  };

  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <CheckCircle className="w-16 h-16 mx-auto text-green-400 mb-4" />
        <h2 className="font-display text-xl font-bold">MFA Enabled Successfully!</h2>
        <p className="text-white/50 mt-2">Save your backup codes in a secure place</p>
      </div>

      <div className="glass p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-medium text-white/70">Backup Codes</p>
          <button
            onClick={() => navigator.clipboard.writeText(backupCodes.join("\n"))}
            className="btn-ghost text-sm"
          >
            <Copy className="w-4 h-4 mr-1" />
            Copy All
          </button>
        </div>
        <p className="text-xs text-white/40 mb-4">
          Each code can be used once. Store these securely — they are your only way to access your account if you lose your authenticator device.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {backupCodes.map((code, index) => (
            <button
              key={index}
              onClick={() => copyCode(code, index)}
              className="flex items-center justify-between p-3 bg-dark-card border border-white/10 rounded-lg text-left hover:border-cyan-electric/30 transition"
            >
              <code className="font-mono text-sm text-cyan-electric">{code}</code>
              {copiedIndex === index ? (
                <Check className="w-5 h-5 text-green-400" />
              ) : (
                <Copy className="w-5 h-5 text-white/30" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
        <p className="text-sm text-amber-300">
          <strong>Important:</strong> These codes will only be shown once. Download or print them now and store them securely.
        </p>
      </div>

      <button onClick={handleDone} className="w-full btn-primary py-3">
        Done - Go to Dashboard
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-dark-deep">
      <div className="w-full max-w-md glass p-8">
        {step === 1 && renderStep1()}
        {step === 3 && renderStep3()}
      </div>
    </div>
  );
}