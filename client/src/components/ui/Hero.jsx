export default function Hero({ label, name, subtitle }) {
  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-widest text-cyan-electric">{label}</p>
      <h1 className="font-display text-4xl font-bold mt-1">
        Hello,{" "}
        <span className="bg-gradient-to-r from-cyan-electric to-amethyst-soft bg-clip-text text-transparent">
          {name}
        </span>
      </h1>
      {subtitle && <p className="text-white/50 mt-2">{subtitle}</p>}
    </div>
  );
}