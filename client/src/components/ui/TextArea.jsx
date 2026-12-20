export default function TextArea({ label, className = "", ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs text-white/50 mb-1.5">{label}</span>}
      <textarea
        rows={3}
        {...props}
        className="w-full bg-jet-3/80 border border-line rounded-xl py-3 px-4 text-sm placeholder:text-white/30 outline-none transition
                   focus:border-cyan-electric focus:shadow-[0_0_0_3px_rgba(0,240,255,.15)]"
      />
    </label>
  );
}