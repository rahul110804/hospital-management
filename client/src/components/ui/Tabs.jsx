export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-2 mb-5 flex-wrap">
      {tabs.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`px-4 py-2 rounded-xl text-sm capitalize border transition ${
            value === t
              ? "bg-gradient-to-r from-cyan-electric/20 to-amethyst/20 border-cyan-electric/40 text-cyan-electric"
              : "border-line text-white/60 hover:text-white"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
  );
}