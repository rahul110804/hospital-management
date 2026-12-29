import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Activity, ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck, Stethoscope, User, Loader2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { errMsg, roleHomePath } from "../../lib/api";
import toast from "react-hot-toast";

const DEMO_ACCOUNTS = [
  {
    role: "Admin",
    email: "admin@medisync.com",
    password: "Admin@12345",
    icon: ShieldCheck,
  },
  {
    role: "Doctor",
    email: "doctor@medisync.com",
    password: "Doctor@12345",
    icon: Stethoscope,
  },
  {
    role: "Patient",
    email: "patient@medisync.com",
    password: "Patient@12345",
    icon: User,
  },
];

export default function AuthSplit() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isRegister = location.pathname === "/register";

  // Login State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Register State
  const [regForm, setRegForm] = useState({ name: "", email: "", password: "", consent: false });
  const [regBusy, setRegBusy] = useState(false);

  const toggleMode = () => {
    const nextMode = !isRegister;
    navigate(nextMode ? "/register" : "/login", { replace: true });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLoginError("Please enter both your email address and password.");
      return;
    }
    setLoginError("");
    setLoginBusy(true);
    try {
      const res = await login(email, password);
      if (res && res.mfaRequired) {
        navigate("/mfa-verify", { state: { userId: res.userId } });
        return;
      }
      const destination = location.state?.from?.pathname || roleHomePath(res.role);
      navigate(destination, { replace: true });
    } catch (err) {
      setLoginError(errMsg(err, "Invalid email or password."));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegBusy(true);
    try {
      const result = await register(regForm);
      toast.success(result.message || "Account created! Please check your email to verify your address.");
      toggleMode();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setRegBusy(false);
    }
  };

  const applyDemoAccount = (acc) => {
    setLoginError("");
    setEmail(acc.email);
    setPassword(acc.password);
  };

  return (
    <div className="relative min-h-dvh w-full bg-[#0F2942] text-white overflow-x-clip flex items-center justify-center p-4 sm:p-6 lg:p-8">
      {/* Ambient Depth */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[60rem] max-h-dvh rounded-full bg-[#38BDF8]/5 blur-[120px]" />

      {/* Back Link */}
      <Link
        to="/"
        className="fixed top-6 left-6 z-50 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back</span>
      </Link>

      {/* Main Card Container */}
      <div className="relative w-full max-w-[980px] min-h-[580px] rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-[#F8FAFC] flex flex-col lg:block">

        {/* Layer A: Sign In (Left side on desktop) */}
        <div
          className={`w-full lg:absolute lg:inset-y-0 lg:left-0 lg:w-1/2 flex flex-col p-8 sm:p-12 transition-all duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isRegister ? "lg:translate-x-full lg:opacity-0 pointer-events-none" : "translate-x-0 opacity-100 z-20"
          } ${isRegister ? 'max-lg:hidden' : ''}`}
          aria-hidden={isRegister}
        >
          <div className="w-full max-w-sm mx-auto flex flex-col h-full justify-center">
            {/* Header Lockup */}
            <div className="flex items-center mb-6">
              <span className="font-extrabold text-2xl tracking-tight text-[#0F2942]">
                MediSync
              </span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#0F2942]">Welcome back</h1>
            <p className="text-sm font-medium text-slate-500 mt-1 mb-6">Sign in to access your clinical portal.</p>

            {/* Demo Quick-Fill */}
            <div className="mb-6">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 mb-2.5 uppercase tracking-wider">
                <Activity className="h-3 w-3 shrink-0 text-[#38BDF8]" />
                <span>Quick-fill demo accounts</span>
              </div>
              <div className="flex gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => applyDemoAccount(acc)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-[#0F2942] hover:border-[#38BDF8] hover:text-[#38BDF8] transition cursor-pointer"
                  >
                    <acc.icon className="h-3 w-3" />
                    <span>{acc.role}</span>
                  </button>
                ))}
              </div>
            </div>

            {loginError && (
              <div role="alert" className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/5 px-3.5 py-2.5 text-sm font-medium text-rose-600">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Email address</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@medisync.com"
                    className="w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-[#0F2942] font-medium focus:outline-none focus:ring-2 focus:ring-[#38BDF8] transition"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Password</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-full border border-slate-300 bg-white pl-10 pr-10 py-2 text-sm text-[#0F2942] font-medium focus:outline-none focus:ring-2 focus:ring-[#38BDF8] transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F2942]"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div className="flex justify-end">
                <Link to="/forgot-password" className="text-[11px] text-[#0284C7] hover:underline font-bold">Forgot password?</Link>
              </div>
              <button
                type="submit"
                disabled={loginBusy}
                className="w-full rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] py-3 text-sm font-extrabold text-[#0F2942] uppercase tracking-wider transition disabled:opacity-50 shadow-sm"
              >
                {loginBusy ? "Signing in..." : "Sign in"}
              </button>
            </form>

            {/* Mobile Switcher */}
            <div className="lg:hidden mt-8">
               <div className="flex p-1 bg-slate-200 rounded-full">
                  <button onClick={() => navigate('/login')} className={`flex-1 py-2 text-xs font-bold rounded-full transition ${!isRegister ? 'bg-[#0F2942] text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Sign In</button>
                  <button onClick={() => navigate('/register')} className={`flex-1 py-2 text-xs font-bold rounded-full transition ${isRegister ? 'bg-[#0F2942] text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Create Account</button>
               </div>
            </div>
          </div>
        </div>

        {/* Layer B: Create Account (Right side base on desktop) */}
        <div
          className={`w-full lg:absolute lg:inset-y-0 lg:left-0 lg:w-1/2 flex flex-col p-8 sm:p-12 transition-all duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isRegister ? "lg:translate-x-full lg:opacity-100 z-20" : "lg:translate-x-0 lg:opacity-0 pointer-events-none"
          } ${!isRegister ? 'max-lg:hidden' : ''}`}
          aria-hidden={!isRegister}
        >
          <div className="w-full max-w-sm mx-auto flex flex-col h-full justify-center overflow-y-auto pr-1">
             {/* Brand Header */}
             <div className="flex items-center mb-6">
               <span className="font-extrabold text-2xl tracking-tight text-[#0F2942]">MediSync</span>
             </div>

             <h1 className="text-3xl font-extrabold tracking-tight text-[#0F2942]">Create Account</h1>
             <p className="text-sm font-medium text-slate-500 mt-1 mb-6">Register as a patient to access care.</p>

             <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Full Name</label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="text"
                      placeholder="John Doe"
                      value={regForm.name}
                      onChange={e => setRegForm({...regForm, name: e.target.value})}
                      className="w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-[#0F2942] font-medium focus:outline-none focus:ring-2 focus:ring-[#38BDF8] transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Email Address</label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="email"
                      placeholder="you@example.com"
                      value={regForm.email}
                      onChange={e => setRegForm({...regForm, email: e.target.value})}
                      className="w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-[#0F2942] font-medium focus:outline-none focus:ring-2 focus:ring-[#38BDF8] transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider">Password</label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      required
                      type="password"
                      placeholder="Min. 10 characters"
                      value={regForm.password}
                      onChange={e => setRegForm({...regForm, password: e.target.value})}
                      className="w-full rounded-full border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-[#0F2942] font-medium focus:outline-none focus:ring-2 focus:ring-[#38BDF8] transition"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 cursor-pointer group py-1">
                  <input
                    required
                    type="checkbox"
                    checked={regForm.consent}
                    onChange={e => setRegForm({...regForm, consent: e.target.checked})}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#38BDF8] focus:ring-[#38BDF8] accent-[#38BDF8]"
                  />
                  <span className="text-[11px] font-medium leading-relaxed text-slate-500 group-hover:text-slate-700">
                    I agree that MediSync may store and process my health information to provide my care.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={regBusy}
                  className="w-full rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] py-3 text-sm font-extrabold text-[#0F2942] uppercase tracking-wider transition disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                >
                  {regBusy && <Loader2 size={16} className="animate-spin" />}
                  {regBusy ? "Creating..." : "Create Account"}
                </button>
             </form>

             {/* Mobile Switcher */}
             <div className="lg:hidden mt-8">
               <div className="flex p-1 bg-slate-200 rounded-full">
                  <button onClick={() => navigate('/login')} className={`flex-1 py-2 text-xs font-bold rounded-full transition ${!isRegister ? 'bg-[#0F2942] text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Sign In</button>
                  <button onClick={() => navigate('/register')} className={`flex-1 py-2 text-xs font-bold rounded-full transition ${isRegister ? 'bg-[#0F2942] text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Create Account</button>
               </div>
            </div>
          </div>
        </div>

        {/* Layer C: Sliding Overlay Curtain (Desktop Only) */}
        <div
          className={`hidden lg:block absolute top-0 left-1/2 w-1/2 h-full z-30 transition-all duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
            isRegister
              ? "-translate-x-full rounded-tr-[120px] rounded-br-[120px]"
              : "translate-x-0 rounded-tl-[120px] rounded-bl-[120px]"
          }`}
        >
          {/* Background for curtain */}
          <div className="absolute inset-0 bg-[#0F2942] bg-gradient-to-br from-[#0B1F33] to-[#0F2942]" />

          {/* Inner Content - Slides 200% width */}
          <div
            className="relative h-full w-[200%] flex transition-transform duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: isRegister ? 'translateX(-50%)' : 'translateX(0)' }}
          >
            {/* Left Content (Shown when isRegister is false - on Right side) */}
            <div className="w-1/2 h-full flex flex-col items-center justify-center p-12 text-center text-white">
              <h2 className="text-3xl font-extrabold tracking-tight mb-4">New to MediSync?</h2>
              <p className="text-slate-300 text-sm font-medium leading-relaxed mb-8 max-w-[280px]">
                Connect your health records and experience a calm clinical workflow.
              </p>
              <button
                onClick={toggleMode}
                className="px-10 py-3 rounded-full border border-[#38BDF8] bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 text-white text-xs font-extrabold tracking-widest uppercase transition cursor-pointer shadow-sm"
              >
                Create Account
              </button>
            </div>

            {/* Right Content (Shown when isRegister is true - on Left side) */}
            <div className="w-1/2 h-full flex flex-col items-center justify-center p-12 text-center text-white">
              <h2 className="text-3xl font-extrabold tracking-tight mb-6">"Precision in every record turns scattered visits into continuous care."</h2>
              <p className="text-slate-300 text-[11px] font-bold uppercase tracking-[0.12em] mb-8">
                Multi-branch routing · Doctor-verified OCR · Audit trails
              </p>
              <button
                onClick={toggleMode}
                className="px-10 py-3 rounded-full border border-[#38BDF8] bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 text-white text-xs font-extrabold tracking-widest uppercase transition cursor-pointer shadow-sm"
              >
                Sign In
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
