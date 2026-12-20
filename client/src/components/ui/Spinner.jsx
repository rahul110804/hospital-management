import { Loader2 } from "lucide-react";

export default function Spinner() {
  return (
    <div className="grid place-items-center h-48">
      <Loader2 className="animate-spin text-cyan-electric" size={28} />
    </div>
  );
}