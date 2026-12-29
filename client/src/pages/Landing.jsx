import { useState, useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import { Menu, X, Calendar, Search, ShieldCheck, GitBranch, ScanLine, FileCheck2, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV_LINKS = ["Home", "Features", "Security", "Workflow"];

const KPIS = [
  { value: "Branch-scoped", label: "Multi-tenant routing" },
  { value: "Doctor-verified", label: "OCR extraction" },
  { value: "Append-only", label: "Audit log" },
  { value: "MFA + RBAC", label: "Access control" },
];

const OBJECT_POSITIONS = {
  "[50%_30%]": "50% 30%",
  "[40%_25%]": "40% 25%",
  "[60%_35%]": "60% 35%",
  "[70%_40%]": "70% 40%",
};

function FeatureCard({ title, copy, image, imageAlt, objectPosition }) {
  return (
    <div className="relative group overflow-hidden rounded-2xl bg-white border border-slate-200/80 aspect-[4/4.6] max-h-[360px] flex flex-col">
      <div className="relative h-[62%] w-full overflow-hidden">
        <img
          src={image}
          alt={imageAlt}
          className="w-full h-full object-cover object-[65%_30%] transition-transform duration-250 ease-out group-hover:scale-[1.03]"
          style={{ objectPosition: OBJECT_POSITIONS[objectPosition] }}
        />
        <div className="absolute inset-x-0 bottom-0 h-[35%] bg-gradient-to-t from-[#0F2942]/92 via-[#0F2942]/45 to-transparent" />
      </div>
      <div className="p-4 flex flex-col gap-2">
        <h3 className="font-bold text-[#0F2942] tracking-tight text-base leading-snug">
          {title}
        </h3>
        <p className="text-[13px] leading-relaxed text-slate-600">{copy}</p>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState("Home");

  const [reduced, setReduced] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const h = (e) => setReduced(e.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Capitalize first letter to match NAV_LINKS
            const id = entry.target.id;
            const label = id.charAt(0).toUpperCase() + id.slice(1);
            if (NAV_LINKS.includes(label)) {
              setActive(label);
            }
          }
        });
      },
      { rootMargin: "-20% 0% -60% 0%", threshold: 0 }
    );

    document.querySelectorAll("[id]").forEach((el) => {
      if (NAV_LINKS.some(link => link.toLowerCase() === el.id)) {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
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
    <div className="w-full min-h-svh flex flex-col font-sans overflow-x-hidden text-white bg-[#0F2942] scroll-mt-24">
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
                onClick={() => {
                  setActive(label);
                  const el = document.getElementById(label.toLowerCase());
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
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
                  const el = document.getElementById(label.toLowerCase());
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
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
                <span>MULTI-BRANCH</span>
                <span>CLINICAL</span>
                <span className="flex items-center gap-2">WORKFLOW</span>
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
              MediSync unifies multi-branch scheduling, doctor-verified OCR prescriptions, and immutable care records under one calm, auditable clinical workflow.
            </p>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 backdrop-blur-md border border-white/25 px-4 py-1.5 text-xs font-medium text-white shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 text-white/90" />
              <span>ABDM-aligned</span>
            </div>
          </div>
        </main>
      </div>

      {/* ===================== #features ===================== */}
      <section id="features" className="relative w-full bg-[#FAFBFD] text-[#0F2942] overflow-hidden">
        <div className="relative z-10 px-4 sm:px-6 lg:px-8 py-16 lg:py-20 max-w-[1380px] mx-auto">
          {/* Top header row */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-10 lg:mb-14">
            <div className="flex-1 max-w-xl">
              <p className="text-[10px] md:text-[11px] uppercase tracking-[0.16em] text-[#0F2942]/70 font-semibold mb-2">
                CORE PLATFORM MODULES
              </p>
              <h2 className="font-bold tracking-tight leading-[1.12] text-[#0F2942] text-2xl sm:text-3xl lg:text-[34px] mb-4 max-w-2xl">
                Everything you need for<br />
                Connected care—in one place.
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 mt-3 max-w-xl">
                From multi-branch queues to AI-verified prescriptions, MediSync
                unifies scheduling, diagnostics, and clinical records into one
                calm workflow.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="h-11 w-11 rounded-full border border-slate-200 text-[#0F2942] hover:bg-slate-50 flex items-center justify-center transition-colors duration-200"
                aria-label="Scroll features left"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="h-11 w-11 rounded-full border border-slate-200 text-[#0F2942] hover:bg-slate-50 flex items-center justify-center transition-colors duration-200"
                aria-label="Scroll features right"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* 4-card feature grid */}
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5"
            role="region"
            aria-label="Platform modules"
          >
            <FeatureCard
              title="Multi-Branch Queues"
              copy="Branch-scoped slot syncing and conflict-free scheduling across clinics."
              image="/card-1.png"
              imageAlt="Multi-branch clinic queue"
              objectPosition="[50%_30%]"
            />
            <FeatureCard
              title="Doctor-Verified OCR"
              copy="AI-assisted extraction with mandatory clinician review and sign-off."
              image="/card-2.png"
              imageAlt="OCR prescription scanning"
              objectPosition="[40%_25%]"
            />
            <FeatureCard
              title="RBAC + Audit Logs"
              copy="Role-scoped workspaces with append-only, break-glass audit trails."
              image="/card-3.png"
              imageAlt="Role-based dashboards"
              objectPosition="[60%_35%]"
            />
            <FeatureCard
              title="Unified Records"
              copy="Encrypted visit histories, lab attachments, and follow-ups in one timeline."
              image="/card-4.png"
              imageAlt="Unified patient timeline"
              objectPosition="[70%_40%]"
            />
          </div>

          {/* Mobile scroll hint */}
          <p className="mt-8 md:hidden text-[11px] text-[#0F2942]/40 tracking-wider uppercase text-center">
            Swipe to explore modules
          </p>
        </div>
      </section>

{/* ===================== #workflow ===================== */}
      {(() => {
        const WORKFLOW_STEPS = [
          {
            num: "1",
            title: "Intake & Triage",
            desc: "Arrival capture, symptom intake, and branch routing across connected clinics.",
            metric: "Branch-scoped",

          },
          {
            num: "2",
            title: "Slot & Branch Sync",
            desc: "Conflict-free scheduling and queue balancing across connected clinics.",
            metric: "Multi-tenant",

          },
          {
            num: "3",
            title: "OCR Prescription Check",
            desc: "AI-assisted extraction with dosage flags and mandatory clinician sign-off.",
            metric: "Human-in-the-loop",

          },
          {
            num: "4",
            title: "Unified Record & Follow-Up",
            desc: "Past consults, lab PDFs, and scheduled recalls in one audit-ready view.",
            metric: "Audit-ready",

          },
          {
            num: "5",
            title: "Care Continuity & Discharge",
            desc: "Medication reconciliation, referral handoffs, and proactive recovery check-ins.",
            metric: "Break-glass logged",

          },
        ];

        return (
          <section
            id="workflow"
            className="relative w-screen left-1/2 -translate-x-1/2 bg-[#0F2942] text-white pt-10 pb-12 lg:pt-14 lg:pb-16 overflow-x-clip"
          >
            <div className="w-full max-w-[1440px] mx-auto px-6 lg:px-10">
              {/* Top header block */}
              <div className="max-w-2xl mb-4 lg:mb-5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#38BDF8] font-semibold mb-1.5">
                  HOW MEDISYNC RUNS
                </p>
                <h2 className="font-extrabold text-white tracking-tight leading-[1.06] text-2xl sm:text-3xl lg:text-[34px] mb-2">
                  From Intake to Audit Trail.
                </h2>
                <p className="text-sm sm:text-base text-slate-200 leading-relaxed mb-3.5">
                  MediSync coordinates arrival triage, cross-branch slot locking, OCR prescription verification, immutable records, and post-visit continuity in one calm workflow.
                </p>
                <a
                  href="#contact"
                  className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-medium text-white hover:bg-white/15 transition-colors"
                >
                  View Workflow
                </a>
              </div>

              {/* Desktop: full-width 1-5 giant numerals with inline right-side expansion */}
              <div className="hidden lg:flex items-start justify-between w-full overflow-hidden pt-1">
                {WORKFLOW_STEPS.map((step, i) => {
                  const isActive = activeStep === i;
                  return (
                    <div
                      key={step.num}
                      onMouseEnter={() => setActiveStep(i)}
                      onClick={() => setActiveStep(i)}
                      className="flex items-start shrink-0 cursor-pointer select-none"
                    >
                      <button
                        type="button"
                        onFocus={() => setActiveStep(i)}
                        aria-expanded={isActive}
                        className="group text-left focus:outline-none pr-4 xl:pr-6"
                      >
                        <span
                          className={
                            "block tabular-nums leading-[0.86] tracking-tighter font-semibold text-[124px] xl:text-[156px] " +
                            (isActive
                              ? "text-[#38BDF8]"
                              : "text-white/20 group-hover:text-[#38BDF8]/80")
                          }
                          style={{
                            transition: reduced ? "none" : "color 200ms ease",
                          }}
                        >
                          {step.num}
                        </span>
                      </button>

                      <div
                        className="overflow-hidden pt-2"
                        style={{
                          width: isActive ? "300px" : "0px",
                          opacity: isActive ? 1 : 0,
                          marginRight: isActive ? "16px" : "0px",
                          transition: reduced
                            ? "none"
                            : "width 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, margin-right 320ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                      >
                        <div className="w-[280px] pr-3">
                          <h3 className="text-base font-bold text-white mb-1.5">
                            {step.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-3">
                            {step.desc}
                          </p>
                          <span className="inline-flex items-center rounded-full bg-white/10 border border-white/20 px-3 py-1 text-[10px] font-semibold tabular-nums text-[#38BDF8]">
                            {step.metric}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile / tablet fallback */}
              <div className="lg:hidden divide-y divide-white/15 border-t border-white/15">
                {WORKFLOW_STEPS.map((step, i) => {
                  const isOpen = activeStep === i;
                  return (
                    <div key={step.num} className="py-3.5">
                      <button
                        type="button"
                        onClick={() => setActiveStep(i)}
                        aria-expanded={isOpen}
                        className="flex w-full items-baseline justify-between gap-4 text-left"
                      >
                        <div className="flex items-baseline gap-4 min-w-0">
                          <span
                            className={
                              "tabular-nums text-5xl font-semibold leading-none " +
                              (isOpen ? "text-[#38BDF8]" : "text-white/35")
                            }
                          >
                            {step.num}
                          </span>
                          <h3 className="text-base font-bold text-white truncate">
                            {step.title}
                          </h3>
                        </div>
                        <span className="text-sm text-slate-300 shrink-0">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>

                      <div
                        className={
                          "grid transition-[grid-template-rows] duration-200 " +
                          (isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
                        }
                        style={{ transition: reduced ? "none" : undefined }}
                      >
                        <div className="overflow-hidden">
                          <p className="text-xs text-slate-300 leading-relaxed mt-2.5 pl-12">
                            {step.desc}
                          </p>
                          <span className="inline-flex items-center rounded-full bg-white/10 border border-white/20 px-3 py-1 text-[10px] font-semibold tabular-nums text-[#38BDF8] mt-2 ml-12">
                            {step.metric}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Inspirational clinical closing line */}
              <div className="mt-5 lg:mt-6 pt-3.5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-300">
                <p className="italic text-slate-200">
                  &ldquo;Technology in medicine should never distance a clinician from a patient—it should clear the noise so every decision carries certainty.&rdquo;
                </p>
                <span className="text-[11px] uppercase tracking-[0.14em] text-[#38BDF8] shrink-0">
                  Clinical Precision · Human Care
                </span>
              </div>
            </div>
          </section>
        );
      })()}

      {/* ===================== #security ===================== */}
      <section id="security" className="relative w-full bg-white text-[#0F2942] overflow-hidden">
        <div className="relative z-10 px-6 md:px-10 py-12 lg:py-16 max-w-[1300px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left column */}
            <div className="lg:col-span-5">
              <p className="text-[10px] md:text-[11px] uppercase tracking-[0.16em] text-[#0F2942]/70 font-semibold mb-4">
                GOVERNANCE &amp; TRUST
              </p>
              <h2 className="font-extrabold uppercase text-[#0F2942] tracking-tight leading-[0.96] text-3xl sm:text-4xl lg:text-5xl mb-6">
                Audit-ready by default.
              </h2>
              <p className="text-[14px] leading-relaxed text-[#0F2942]/70 mb-8 max-w-lg">
                MediSync is architected for compliance from the ground up—role-scoped
                route guards, MFA-protected sessions, and immutable action logs so
                every clinical event is traceable. ABDM alignment is
                treated as architectural readiness, not a marketing claim.

              </p>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#0F2942]/10 border border-[#0F2942]/20 px-4 py-1.5 text-[11px] font-medium text-[#0F2942]/90 uppercase tracking-wider">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>ABDM-aligned</span>
              </div>
            </div>

            {/* Right column: 2x2 spec grid */}
            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200/80 p-6 bg-[#FAFBFD]/40">
                  <div className="flex items-start gap-3 mb-4">
                    <ShieldCheck className="h-5 w-5 text-[#0F2942] shrink-0" />
                    <span className="text-xs font-medium text-[#0F2942]/50 uppercase tracking-wider">Authentication</span>
                  </div>
                  <h4 className="font-bold text-[#0F2942] tracking-tight text-base mb-2">JWT + OAuth2 &amp; MFA</h4>
                  <p className="text-[13px] leading-relaxed text-[#0F2942]/60">
                    Cookie-based JWT sessions with optional TOTP MFA for admins
                    and doctors. Every auth event is logged.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 p-6 bg-[#FAFBFD]/40">
                  <div className="flex items-start gap-3 mb-4">
                    <GitBranch className="h-5 w-5 text-[#0F2942] shrink-0" />
                    <span className="text-xs font-medium text-[#0F2942]/50 uppercase tracking-wider">Authorization</span>
                  </div>
                  <h4 className="font-bold text-[#0F2942] tracking-tight text-base mb-2">Role-Scoped Route Guards</h4>
                  <p className="text-[13px] leading-relaxed text-[#0F2942]/60">
                    Middleware-enforced access on `/admin`, `/doctor`, `/patient`,
                    and `/settings` routes—users only reach what their role allows.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 p-6 bg-[#FAFBFD]/40">
                  <div className="flex items-start gap-3 mb-4">
                    <ScanLine className="h-5 w-5 text-[#0F2942] shrink-0" />
                    <span className="text-xs font-medium text-[#0F2942]/50 uppercase tracking-wider">Audit Trail</span>
                  </div>
                  <h4 className="font-bold text-[#0F2942] tracking-tight text-base mb-2">Immutable Action Logs</h4>
                  <p className="text-[13px] leading-relaxed text-[#0F2942]/60">
                    Every clinical action is written to an append-only audit log
                    with actor, timestamp, and payload for full traceability.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 p-6 bg-[#FAFBFD]/40">
                  <div className="flex items-start gap-3 mb-4">
                    <FileCheck2 className="h-5 w-5 text-[#0F2942] shrink-0" />
                    <span className="text-xs font-medium text-[#0F2942]/50 uppercase tracking-wider">Documents</span>
                  </div>
                  <h4 className="font-bold text-[#0F2942] tracking-tight text-base mb-2">Encrypted Document Handling</h4>
                  <p className="text-[13px] leading-relaxed text-[#0F2942]/60">
                    OCR prescriptions and uploaded records are handled with
                    encryption at rest and in transit, with doctor sign-off gates.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================== CTA + Footer band ===================== */}
      <div className="relative w-full bg-[#F1F5F9] overflow-x-clip">
        <div className="max-w-[1280px] mx-auto px-6 lg:px-10 pt-10 lg:pt-14">
          <div className="rounded-3xl bg-[#0F2942] px-7 py-10 sm:px-12 sm:py-14 lg:px-16 lg:py-16 border border-white/15">
            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] lg:items-center gap-10 lg:gap-12">
              <div>
                <h3 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.08] text-white">
                  Bring every branch onto one calm workflow.
                </h3>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md mt-4">
                  Connected branch scheduling, verified OCR prescriptions, and immutable care records — built for multi-branch hospitals.
                </p>
              </div>
              <div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <a
                    href="#contact"
                    className="inline-flex items-center justify-center rounded-full bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0F2942] font-semibold text-sm px-7 py-3 shrink-0 transition-colors focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                  >
                    Book a Walkthrough
                  </a>
                  <a
                    href="#workflow"
                    className="inline-flex items-center justify-center rounded-full bg-white/10 border border-white/15 text-white font-semibold text-sm px-7 py-3 shrink-0 transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                  >
                    Explore Workflow
                  </a>
                </div>
                <p className="text-[11px] text-slate-400 mt-4">
                  Multi-branch routing · OCR sign-off · Immutable audit log
                </p>
              </div>
            </div>
          </div>
        </div>

        <footer aria-label="Site footer" className="max-w-[1280px] mx-auto px-6 lg:px-10 pt-14 pb-12 lg:pt-16 lg:pb-14">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-10 lg:gap-16">
            <div className="max-w-xs">
              <span className="text-[#0F2942] font-extrabold text-2xl tracking-tight">MediSync</span>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                Connected branch scheduling, verified OCR prescriptions, and immutable care records.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 sm:gap-12 lg:gap-16">
              <div>
                <h4 className="text-[#0F2942] font-extrabold text-sm mb-3">Platform</h4>
                <ul className="space-y-2 text-sm text-slate-700 font-semibold">
                  <li><Link to="#features" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Features</Link></li>
                  <li><Link to="#workflow" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Workflow</Link></li>
                  <li><Link to="#security" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Security</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="text-[#0F2942] font-extrabold text-sm mb-3">Support</h4>
                <ul className="space-y-2 text-sm text-slate-700 font-semibold">
                  <li><a href="#contact" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Contact</a></li>
                  <li><Link to="/login" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Sign In</Link></li>
                  <li><Link to="/register" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Get Started</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="text-[#0F2942] font-extrabold text-sm mb-3">Legal</h4>
                <ul className="space-y-2 text-sm text-slate-700 font-semibold">
                  <li><a href="#contact" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Privacy Policy</a></li>
                  <li><a href="#contact" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Terms of Service</a></li>
                  <li><a href="#contact" className="hover:text-[#0F2942] focus:text-[#38BDF8]">Cookies</a></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-200/80 mt-10 pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span className="tabular-nums">© 2026 MediSync. All rights reserved.</span>
            <span>Clinical Precision · Human Care</span>
          </div>
        </footer>
      </div>
    </div>
  );
}