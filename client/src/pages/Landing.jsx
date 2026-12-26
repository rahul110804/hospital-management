import { useState, useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import { Menu, X, Calendar, Search, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV_LINKS = ["Home", "Features", "Security", "Workflow"];

const KPIS = [
  { value: "12+", label: "Connected Branches" },
  { value: "99.4%", label: "OCR Verification Accuracy" },
  { value: "0", label: "Double-Booked Slots" },
  { value: "100%", label: "MFA & Audit Traceability" },
];

export default function Landing() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState("Home");
  const [reduced, setReduced] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const h = (e) => setReduced(e.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);

  if (user) {
    const roleHome =
      user.role === "admin" ? "/admin" : user.role === "doctor" ? "/doctor" : "/patient";
    return <Navigate to={roleHome} replace />;
  }

  const motionTransition = reduced
    ? "none"
    : "transform 200ms cubic-bezier(0.22,1,0.36,1), opacity 200ms cubic-bezier(0.22,1,0.36,1), background-color 200ms cubic-bezier(0.22,1,0.36,1), color 200ms cubic-bezier(0.22,1,0.36,1)";

  return (
    <div className="w-full min-h-svh flex flex-col font-sans overflow-x-hidden text-white bg-[#0F2942]">
      {/* Full-bleed viewport-locked hero */}
      <div className="relative w-full h-svh min-h-[600px] max-h-[900px] flex flex-col justify-between overflow-hidden">
        {/* Background Image */}
        <img
          src="/gemini-bg.png"
          alt="MediSync Gemini Background"
          className="absolute inset-0 w-full h-full object-cover object-[65%_30%] pointer-events-none select-none"
        />

        {/* Single light edge-scrims (center subject stays clean) */}
        <div
          className="
            absolute inset-0 pointer-events-none
            bg-[linear-gradient(90deg,rgba(15,41,66,0.85)_0%,rgba(15,41,66,0.30)_35%,rgba(15,41,66,0.12)_60%,rgba(15,41,66,0.50)_100%)]
          "
        />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0F2942]/55 to-transparent pointer-events-none" />

        {/* Navbar Header */}
        <header className="relative z-50 flex items-center justify-between px-6 md:px-10 py-4 lg:py-5 shrink-0">
          <Link to="/" className="font-sans text-xl font-bold tracking-tight text-white">
            MediSync
          </Link>

          <div className="hidden md:flex items-center gap-1 rounded-full border border-white/25 bg-white/10 p-1 backdrop-blur-md absolute left-1/2 -translate-x-1/2">
            {NAV_LINKS.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => setActive(label)}
                className={
                  "rounded-full px-5 py-2 text-[14px] " +
                  (active === label
                    ? "bg-white font-semibold text-[#111827] shadow-sm"
                    : "font-medium text-white/90 hover:text-white")
                }
                style={{ transition: motionTransition }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-4">
            <Link to="/login" className="px-3 py-2 text-sm font-medium text-white/90 hover:text-white">
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#111827] shadow-sm hover:bg-white/90 active:scale-[0.98]"
              style={{ transition: motionTransition }}
            >
              Get Started
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md md:hidden"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {/* Mobile Navigation Drawer */}
        {menuOpen && (
          <div className="absolute inset-x-4 top-20 z-50 space-y-2 rounded-2xl border border-white/25 bg-[#0F2942]/92 p-4 backdrop-blur-md md:hidden">
            {NAV_LINKS.map((label) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setActive(label);
                  setMenuOpen(false);
                }}
                className="block w-full rounded-full px-4 py-2.5 text-left text-[14px] font-medium text-white/90 hover:text-white"
              >
                {label}
              </button>
            ))}
            <div className="flex gap-3 pt-2">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="flex-1 rounded-full border border-white/25 px-4 py-2.5 text-center text-[14px] font-medium text-white/90"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="flex-1 rounded-full bg-white px-4 py-2.5 text-center text-[14px] font-semibold text-[#111827]"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}

        {/* Hero Content Section */}
        <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between px-6 md:px-10 lg:px-12 py-5 lg:py-7">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-center flex-1 my-auto">
            {/* Left Column — Eyebrow, Major Display Headline, Dual CTAs */}
            <div className="md:col-span-7 flex flex-col justify-center">
              <p className="text-[10px] md:text-[11px] uppercase tracking-[0.16em] text-white/90 font-semibold mb-3">
                MULTI-BRANCH HOSPITAL PLATFORM
              </p>

              <h1 className="font-extrabold uppercase text-white tracking-tight leading-[0.94] text-4xl sm:text-5xl lg:text-6xl xl:text-7xl flex flex-col items-start">
                <span>HEALTHCARE</span>
                <span>DESIGNED</span>
                <span className="flex items-center gap-2">AROUND YOU</span>
              </h1>

              <div className="flex flex-wrap items-center justify-start gap-3 mt-5 lg:mt-7">
                <Link
                  to="/register"
                  className="rounded-full bg-[#141619] border border-white/20 text-white px-5 sm:px-6 py-3 text-xs font-semibold uppercase tracking-wider flex items-center gap-2 hover:bg-[#141619]/85 active:scale-[0.98]"
                  style={{ transition: motionTransition }}
                >
                  <span>BOOK AN APPOINTMENT</span>
                  <Calendar className="h-3.5 w-3.5" />
                </Link>

                <Link
                  to="/login"
                  className="rounded-full bg-white text-[#141619] px-5 sm:px-6 py-3 text-xs font-semibold uppercase tracking-wider flex items-center gap-2 hover:bg-white/90 active:scale-[0.98]"
                  style={{ transition: motionTransition }}
                >
                  <span>FIND A DOCTOR</span>
                  <Search className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Right Column — Vertical KPI Stack */}
            <div className="md:col-span-5 flex flex-col justify-center">
              <div className="grid grid-cols-2 md:grid-cols-1 gap-4 lg:gap-6 max-w-xs ml-auto">
                {KPIS.map((kpi) => (
                  <div key={kpi.label} className="flex flex-col items-end">
                    <span className="tabular-nums text-3xl sm:text-4xl lg:text-5xl font-semibold text-white tracking-tight">
                      {kpi.value}
                    </span>
                    <span className="text-[11px] md:text-xs text-white/85 font-medium tracking-wide mt-1 text-right">
                      {kpi.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Rail — Summary bottom-left, ABDM pill bottom-right */}
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 pt-5 mt-auto border-t border-white/10 shrink-0">
            <p className="max-w-md text-left md:text-left text-[13px] md:text-[14px] leading-relaxed text-white/90 font-normal">
              From multi-branch queues to AI-verified OCR prescriptions, MediSync unifies doctors, administrators, and patients under one calm, audit-ready clinical workflow.
            </p>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 backdrop-blur-md border border-white/25 px-4 py-1.5 text-xs font-medium text-white shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-white/90" />
              <span>ABDM · HIPAA</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}