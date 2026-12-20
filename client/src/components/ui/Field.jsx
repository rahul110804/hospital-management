export default function Field({ icon: Icon, label, className = "", ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs text-white/50 mb-1.5">{label}</span>}
      <div className="relative">
        {Icon && (
          <Icon size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
        )}
        <input
          {...props}
          className={`w-full bg-jet-3/80 border border-line rounded-xl py-3 ${
            Icon ? "pl-11" : "pl-4"
          } pr-4 text-sm placeholder:text-white/30 outline-none transition
             focus:border-cyan-electric focus:shadow-[0_0_0_3px_rgba(0,240,255,.15)]`}
        />
      </div>
    </label>
  );
}