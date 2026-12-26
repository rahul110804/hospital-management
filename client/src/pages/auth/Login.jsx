import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Activity, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, Stethoscope, User } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { errMsg, roleHomePath } from "../../lib/api";

const DEMO_ACCOUNTS = [
  {
    role: "Admin",
    email: "admin@medisync.com",
    password: "Admin@12345",
    icon: ShieldCheck,
    accent: "border-[#a77bff]/40 hover:border-[#a77bff] text-[#a77bff]",
  },
  {
    role: "Doctor",
    email: "doctor@medisync.com",
    password: "Doctor@12345",
    icon: Stethoscope,
    accent: "border-[#00f0ff]/40 hover:border-[#00f0ff] text-[#00f0ff]",
  },
  {
    role: "Patient",
    email: "patient@medisync.com",
    password: "Patient@12345",
    icon: User,
    accent: "border-emerald-400/40 hover:border-emerald-400 text-emerald-300",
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
    <div className="min-h-screen bg-[#0a0a0f] text-slate-100 flex items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Ambient glow */}
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-80 w-[38rem] rounded-full bg-[#7b3fe4]/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 right-10 h-72 w-72 rounded-full bg-[#00f0ff]/15 blur-3xl" />

      <div className="w-full max-w-md relative z-10 rounded-2xl border border-white/10 bg-[#11111a]/90 backdrop-blur-xl p-6 sm:p-8 shadow-2xl">
        {/* Brand Header */}
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7b3fe4]/30 border border-[#00f0ff]/40 flex items-center justify-center">
              <Activity className="h-5 w-5 text-[#00f0ff]" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-white block leading-none">
                MediSync <span className="text-[#00f0ff]">HMS</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">CLINICAL OS</span>
            </div>
          </Link>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-[#7b3fe4]/15 text-[#a77bff] border border-[#7b3fe4]/30">
            v2.0
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-white">Welcome back</h1>
        <p className="text-sm text-slate-400 mt-1 mb-6">
          Sign in to access your clinical portal, appointments, and records.
        </p>

        {/* Demo Quick-Fill */}
        <div className="mb-6">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400 mb-2.5">
            <Sparkles className="h-3.5 w-3.5 text-[#00f0ff]" />
            <span>Quick-fill demo accounts</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => applyDemoAccount(acc)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border bg-white/[0.02] px-2.5 py-2 text-xs font-medium transition cursor-pointer ${acc.accent}`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{acc.role}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@medisync.com"
                className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff] transition"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff] transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="text-slate-400 hover:text-slate-200 absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs text-[#00f0ff] hover:underline">
              Forgot password?
            </Link>
          </div>
          
          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#7b3fe4] py-2.5 px-4 text-sm font-semibold text-[#0a0a0f] hover:opacity-95 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          New patient?{" "}
          <Link to="/register" className="font-medium text-[#00f0ff] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}