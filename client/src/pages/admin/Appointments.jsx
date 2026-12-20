import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import Badge from "../../components/ui/Badge";

const TABS = ["all", "booked", "completed", "cancelled"];

export default function Appointments() {
  const [rows, setRows] = useState([]);
  const [tab, setTab] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const { data } = await api.get("/admin/appointments", {
        params: tab === "all" ? {} : { status: tab },
      });
      setRows(data.appointments);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { setLoading(true); load(); }, [tab]);

  const setStatus = async (id, status) => {
    try {
      await api.patch(`/admin/appointments/${id}/status`, { status });
      toast.success(`Marked ${status}`);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const fmt = (d) =>
    new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Appointments</h1>
      <p className="text-white/50 text-sm mt-1 mb-6">Oversee every booking across all doctors</p>

      <div className="flex gap-2 mb-5 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm capitalize border transition ${
              tab === t
                ? "bg-gradient-to-r from-cyan-electric/20 to-amethyst/20 border-cyan-electric/40 text-cyan-electric"
                : "border-line text-white/60 hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
              {["Patient", "Doctor", "Date", "Slot", "Reason", "Status"].map((h) => (
                <th key={h} className="px-5 py-4 font-medium">{h}</th>
              ))}
              <th className="px-5 py-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="py-16 text-center"><Loader2 className="animate-spin inline text-cyan-electric" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="py-16 text-center text-white/40">No appointments found</td></tr>
            ) : (
              rows.map((a) => (
                <tr key={a._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                  <td className="px-5 py-4 font-medium">{a.patient?.user?.name || "—"}</td>
                  <td className="px-5 py-4">
                    {a.doctor?.user?.name || "—"}
                    <p className="text-xs text-white/40">{a.doctor?.specialization}</p>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs">{fmt(a.date)}</td>
                  <td className="px-5 py-4 font-mono text-xs">{a.slot}</td>
                  <td className="px-5 py-4 text-white/70">{a.reason || "—"}</td>
                  <td className="px-5 py-4"><Badge status={a.status} /></td>
                  <td className="px-5 py-4">
                    {a.status === "booked" && (
                      <div className="flex justify-end gap-1">
                        <button title="Mark completed" onClick={() => setStatus(a._id, "completed")} className="p-2 rounded-lg text-white/50 hover:text-emerald-300 hover:bg-jet-3">
                          <CheckCircle2 size={18} />
                        </button>
                        <button title="Cancel" onClick={() => setStatus(a._id, "cancelled")} className="p-2 rounded-lg text-white/50 hover:text-rose-400 hover:bg-jet-3">
                          <XCircle size={18} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}