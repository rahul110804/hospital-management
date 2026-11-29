const TONES = {
  booked: "text-cyan-electric bg-cyan-electric/10 border-cyan-electric/30",
  completed: "text-amethyst-soft bg-amethyst/15 border-amethyst-soft/30",
  cancelled: "text-rose-300 bg-rose-400/10 border-rose-400/30",
  pending: "text-amber-300 bg-amber-400/10 border-amber-400/30",
  paid: "text-emerald-300 bg-emerald-400/10 border-emerald-400/30",
  active: "text-emerald-300 bg-emerald-400/10 border-emerald-400/30",
  inactive: "text-rose-300 bg-rose-400/10 border-rose-400/30",
};

export default function Badge({ status }) {
  return (
    <span
      className={`inline-block px-2.5 py-0.5 rounded-full border text-xs font-medium capitalize ${
        TONES[status] || TONES.booked
      }`}
    >
      {status}
    </span>
  );
}