import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api, { errMsg } from "../../lib/api";
import { fmtDate } from "../../lib/format";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import Tabs from "../../components/ui/Tabs";
import Badge from "../../components/ui/Badge";

const TABS = ["all", "booked", "completed", "cancelled"];

export default function MyAppointments() {
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState("all");

  const load = () =>
    api
      .get("/patient/appointments")
      .then((r) => setRows(r.data.appointments))
      .catch((e) => {
        toast.error(errMsg(e));
        setRows([]);
      });
  useEffect(() => { load(); }, []);

  const cancel = async (id) => {
    if (!window.confirm("Cancel this appointment?")) return;
    try {
      await api.patch(`/patient/appointments/${id}/cancel`);
      toast.success("Appointment cancelled");
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (!rows) return <Spinner />;
  const shown = tab === "all" ? rows : rows.filter((a) => a.status === tab);

  return (
    <div>
      <PageHeader title="My appointments" subtitle="Track and manage your visits">
        <Link to="/patient/book" className="btn-primary">Book new</Link>
      </PageHeader>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
              {["Doctor", "Date", "Slot", "Reason", "Status"].map((h) => (
                <th key={h} className="px-5 py-4 font-medium">{h}</th>
              ))}
              <th className="px-5 py-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr><td colSpan={6} className="py-16 text-center text-white/40">No appointments found</td></tr>
            ) : (
              shown.map((a) => (
                <tr key={a._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                  <td className="px-5 py-4">
                    <p className="font-medium">{a.doctor?.user?.name || "—"}</p>
                    <p className="text-xs text-white/40">{a.doctor?.specialization}</p>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs">{fmtDate(a.date)}</td>
                  <td className="px-5 py-4 font-mono text-xs">{a.slot}</td>
                  <td className="px-5 py-4 text-white/70">{a.reason || "—"}</td>
                  <td className="px-5 py-4"><Badge status={a.status} /></td>
                  <td className="px-5 py-4 text-right">
                    {a.status === "booked" && (
                      <button
                        onClick={() => cancel(a._id)}
                        className="text-xs px-3 py-1.5 rounded-lg border border-line text-white/70 hover:border-rose-400 hover:text-rose-300 transition"
                      >
                        Cancel
                      </button>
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