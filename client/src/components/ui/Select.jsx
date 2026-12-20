export default function Select({ label, options, className = "", ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs text-white/50 mb-1.5">{label}</span>}
      <select
        {...props}
        className="w-full bg-jet-3/80 border border-line rounded-xl py-3 px-4 text-sm outline-none transition
                   [color-scheme:dark] focus:border-cyan-electric focus:shadow-[0_0_0_3px_rgba(0,240,255,.15)]"
      >
        {options.map((o) => {
          const value = typeof o === "string" ? o : o.value;
          const text = typeof o === "string" ? o : o.label;
          return (
            <option key={value} value={value} className="bg-jet-2">
              {text}
            </option>
          );
        })}
      </select>
    </label>
  );
}