import { HeartPulse } from "lucide-react";

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute -bottom-32 -left-32 size-96 rounded-full bg-amethyst/30 blur-3xl" />
        <div className="absolute top-20 right-10 size-72 rounded-full bg-cyan-electric/10 blur-3xl" />

        <div className="relative flex items-center gap-2 font-display text-2xl font-bold">
          <HeartPulse className="text-cyan-electric" />
          Medi<span className="text-amethyst-soft">Sync</span>
        </div>

        <div className="relative">
          <h1 className="font-display text-6xl font-bold leading-[1.05]">
            Healthcare,
            <br />
            <span className="bg-gradient-to-r from-cyan-electric to-amethyst-soft bg-clip-text text-transparent">
              synced.
            </span>
          </h1>
          <p className="mt-5 text-white/60 max-w-md">
            Appointments, records and AI-digitized prescriptions in one place for patients,
            doctors and clinics.
          </p>
        </div>

        <p className="relative text-xs text-white/30">© 2026 MediSync HMS</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="glass w-full max-w-md p-8">
          <h2 className="font-display text-3xl font-semibold">{title}</h2>
          <p className="text-white/50 mt-1 mb-6 text-sm">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}