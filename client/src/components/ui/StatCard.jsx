export default function StatCard({ label, value, icon: Icon, tone = "text-cyan-electric" }) {
  return (
    <div className="glass p-5 flex items-center gap-4 hover:shadow-[0_0_24px_rgba(0,240,255,.15)] transition">
      <div className="size-12 rounded-xl bg-jet-3 grid place-items-center">
        <Icon className={tone} size={22} />
      </div>
      <div>
        <p className="text-sm text-white/50">{label}</p>
        <p className={`font-mono text-2xl ${tone}`}>{value}</p>
      </div>
    </div>
  );
}