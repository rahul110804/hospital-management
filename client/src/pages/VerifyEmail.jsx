import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { AlertCircle, CheckCircle, Loader2, Mail, RefreshCw } from "lucide-react";

export default function VerifyEmail() {
  const { verifyEmail, resendVerificationEmail, sendVerificationEmail, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [status, setStatus] = useState("verifying"); // verifying, success, error, idle
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Reset state on mount to prevent page persistence issues
  useEffect(() => {
    setStatus("verifying");
    setMessage("");
    setLoading(false);
    setCooldown(0);
  }, []);

  // Extract token from URL hash fragment (not sent to server automatically)
  const hash = location.hash;
  const token = hash.startsWith('#token=') ? hash.substring(7) : null;
  const email = user?.email || "";

  useEffect(() => {
    if (token) {
      handleVerify(token);
    } else {
      setStatus("idle");
      setMessage(user ? "Please check your email for the verification link." : "Please check your email for the verification link or sign in to resend.");
    }
  }, [token, user]);

  const handleVerify = async (verificationToken) => {
    setLoading(true);
    setStatus("verifying");
    setMessage("Verifying your email...");
    try {
      await verifyEmail(verificationToken);
      setStatus("success");
      setMessage("Email verified successfully! You can now access all features.");
      setTimeout(() => navigate("/"), 2000);
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Verification failed. The link may have expired.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setMessage("Please sign in to resend verification email.");
      return;
    }
    if (cooldown > 0) return;
    setLoading(true);
    try {
      await resendVerificationEmail(email);
      setCooldown(60);
      const interval = setInterval(() => {
        setCooldown((c) => {
          if (c <= 1) {
            clearInterval(interval);
            return 0;
          }
          return c - 1;
        });
      }, 1000);
      setMessage("Verification email sent! Please check your inbox.");
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to send verification email.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendInitial = async () => {
    if (!email) {
      setMessage("Please sign in to send verification email.");
      return;
    }
    setLoading(true);
    try {
      await sendVerificationEmail(email);
      setCooldown(60);
      const interval = setInterval(() => {
        setCooldown((c) => {
          if (c <= 1) {
            clearInterval(interval);
            return 0;
          }
          return c - 1;
        });
      }, 1000);
      setMessage("Verification email sent! Please check your inbox and click the link.");
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to send verification email.");
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case "success": return <CheckCircle className="w-12 h-12 text-green-400" />;
      case "error": return <AlertCircle className="w-12 h-12 text-red-400" />;
      default: return <Loader2 className="w-12 h-12 text-cyan-electric animate-spin" />;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-dark-deep">
      <div className="w-full max-w-md glass p-8">
        <div className="text-center mb-8">
          <Mail className="w-16 h-16 mx-auto text-cyan-electric mb-4" />
          <h1 className="font-display text-2xl font-bold">Verify Your Email</h1>
          <p className="text-white/50 mt-2">Confirm your email address to access MediSync</p>
        </div>

        <div className="space-y-4">
          <div className="flex justify-center">
            {getStatusIcon()}
          </div>

          <p className="text-center text-white/80">{message}</p>

          {status === "error" && email && (
            <div className="space-y-3">
              <button
                onClick={handleResend}
                disabled={loading || cooldown > 0}
                className="w-full btn-primary py-3 disabled:opacity-50"
              >
                {cooldown > 0 ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Resend in {cooldown}s
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 mr-2" />
                    Resend Verification Email
                  </>
                )}
              </button>
            </div>
          )}

          {status === "idle" && email && (
            <button
              onClick={handleSendInitial}
              disabled={loading || cooldown > 0}
              className="w-full btn-primary py-3 disabled:opacity-50"
            >
              {cooldown > 0 ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Resend in {cooldown}s
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4 mr-2" />
                  Send Verification Email
                </>
              )}
            </button>
          )}

          {!email && (
            <button
              onClick={() => navigate("/login")}
              className="w-full btn-primary py-3"
            >
              Sign In to Verify Email
            </button>
          )}

          <button
            onClick={() => navigate(user ? "/" : "/login")}
            className="w-full btn-ghost py-3 mt-4"
          >
            {user ? "Back to Dashboard" : "Back to Login"}
          </button>
        </div>
      </div>
    </div>
  );
}