import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Activity, ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck, Stethoscope, User } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { errMsg, roleHomePath } from "../../lib/api";

const DEMO_ACCOUNTS = [
  {
    role: "Admin",
    email: "admin@medisync.com",
    password: "Admin@12345",
    icon: ShieldCheck,
    accent: "border-white/15 hover:border-[#38BDF8] text-[#38BDF8]",
  },
  {
    role: "Doctor",
    email: "doctor@medisync.com",
    password: "Doctor@12345",
    icon: Stethoscope,
    accent: "border-white/15 hover:border-[#38BDF8] text-[#38BDF8]",
  },
  {
    role: "Patient",
    email: "patient@medisync.com",
    password: "Patient@12345",
    icon: User,
    accent: "border-white/15 hover:border-[#38BDF8] text-[#38BDF8]",
  },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (res && res.mfaRequired) {
        navigate("/mfa-verify", { state: { userId: res.userId } });
        return;
      }
      const loggedInUser = res;
      const intendedPath = location.state?.from?.pathname;
      const defaultPath = roleHomePath(loggedInUser.role);
      const destination =
        intendedPath && intendedPath.startsWith(`/${loggedInUser.role}`)
          ? intendedPath
          : defaultPath;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(errMsg(err, "Invalid email or password."));
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemoAccount = (account) => {
    setError("");
    setEmail(account.email);
    setPassword(account.password);
  };

  return (
    <div className="min-h-screen w-full bg-[#0F2942] text-white relative overflow-x-clip">
      {/* Ambient slate/slate-blue depth */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[60rem] h-[60rem] rounded-full bg-[#38BDF8]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -top-40 right-12 w-80 h-80 rounded-full bg-[#38BDF8]/5 blur-[96px]" />

      {/* Top-left back navigation */}
      <button
        type="button"
        onClick={() => navigate("/")}
        className="absolute top-6 left-6 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        aria-label="Back"
      >
        <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
        <span>Back</span>
      </button>

      {/* Centered vertical stack */}
      <div className="flex items-center justify-center min-h-screen px-6 py-12">
        <div className="w-full max-w-[420px] relative z-10">
          {/* Brand header lockup */}
          <div className="flex items-center justify-between mb-8">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <div className="h-10 w-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                <Activity className="h-5 w-5 text-[#38BDF8]" />
              </div>
              <div>
                <span className="font-bold text-lg tracking-tight text-white block leading-none">
                  MediSync <span className="text-[#38BDF8]">HMS</span>
                </span>
                <span className="text-[11px] font-mono text-slate-300 uppercase tracking-tighter">CLINICAL OS</span>
              </div>
            </Link>
            <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-white/5 text-[#38BDF8] border border-[#38BDF8]/30 tabular-nums">
              v2.0
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-white">Welcome back</h1>
          <p className="text-sm text-slate-300 mt-1 mb-8">
            Sign in to access your clinical portal, appointments, and records.
          </p>

          {/* Demo Quick-Fill */}
          <div className="mb-8">
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400 mb-2.5 uppercase tracking-wider">
              <Activity className="h-3 w-3 shrink-0 text-[#38BDF8]" />
              <span>Quick-fill demo accounts</span>
            </div>
            <div className="flex gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => applyDemoAccount(acc)}
                    className={`flex-1 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.02] px-3 py-2 text-[10px] font-medium tabular-nums transition cursor-pointer ${acc.accent}`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{acc.role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-[10px] font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@medisync.com"
                  className="w-full rounded-full border border-white/15 bg-white/[0.06] pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-[10px] font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-full border border-white/15 bg-white/[0.06] pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="text-slate-400 hover:text-white absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer transition"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-[11px] text-[#38BDF8] hover:underline font-medium">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] py-3 px-4 text-sm font-bold text-[#0F2942] hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
            >
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-8 text-center text-[11px] text-slate-300">
            New patient?{" "}
            <Link to="/register" className="font-medium text-[#38BDF8] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}