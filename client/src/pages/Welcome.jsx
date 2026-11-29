import { useAuth } from "../context/AuthContext";

const STATS = {
  patient: [["Upcoming visits", "0"], ["Prescriptions", "0"], ["Reports", "0"]],
  doctor: [["Today's patients", "0"], ["Pending Rx", "0"], ["Digitized Rx", "0"]],
  admin: [["Doctors", "1"], ["Patients", "1"], ["Revenue", "₹0"]],
};

export default function Welcome() {
  const { user } = useAuth();

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-widest text-cyan-electric">{user.role} dashboard</p>
      <h1 className="font-display text-4xl font-bold mt-1">
        Hello, <span className="bg-gradient-to-r from-cyan-electric to-amethyst-soft bg-clip-text text-transparent">{user.name}</span>
      </h1>
      <p className="text-white/50 mt-2">Auth is working. Real features land here next.</p>

      <div className="grid sm:grid-cols-3 gap-4 mt-8">
        {STATS[user.role].map(([label, value]) => (
          <div key={label} className="glass p-5 hover:shadow-[0_0_24px_rgba(0,240,255,.15)] transition">
            <p className="text-sm text-white/50">{label}</p>
            <p className="font-mono text-3xl mt-2 text-cyan-electric">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}