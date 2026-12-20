import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { CheckCircle2, XCircle } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { fmtDate } from "../../lib/format";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import Tabs from "../../components/ui/Tabs";
import Badge from "../../components/ui/Badge";

const TABS = ["today", "upcoming", "all"];

export default function Schedule() {
  const [tab, setTab] = useState("today");
  const [rows, setRows] = useState(null);

  const load = () =>
    api
      .get("/doctor/appointments", { params: { range: tab } })
      .then((r) => setRows(r.data.appointments))
      .catch((e) => {
        toast.error(errMsg(e));
        setRows([]);
      });

  useEffect(() => {
    setRows(null);
    load();
  }, [tab]);

  const setStatus = async (id, status) => {
    try {
      await api.patch(`/doctor/appointments/${id}/status`, { status });
      toast.success(`Marked ${status}`);
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div>
      <PageHeader title="Schedule" subtitle="Your appointments, in time order" />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {!rows ? (
        <Spinner />
      ) : (
        <div className="glass overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
                {["Date", "Slot", "Patient", "Reason", "Status"].map((h) => (
                  <th key={h} className="px-5 py-4 font-medium">{h}</th>
                ))}
                <th className="px-5 py-4 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6} className="py-16 text-center text-white/40">No appointments found</td></tr>
              ) : (
                rows.map((a) => (
                  <tr key={a._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                    <td className="px-5 py-4 font-mono text-xs">{fmtDate(a.date)}</td>
                    <td className="px-5 py-4 font-mono text-xs text-cyan-electric">{a.slot}</td>
                    <td className="px-5 py-4">
                      <p className="font-medium">{a.patient?.user?.name || "—"}</p>
                      <p className="text-xs text-white/40 capitalize">
                        {a.patient?.age} yrs, {a.patient?.gender}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-white/70">{a.reason || "—"}</td>
                    <td className="px-5 py-4"><Badge status={a.status} /></td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end items-center gap-1">
                        {a.status !== "cancelled" && (
                          <Link
                            to={`/doctor/prescriptions/new?patient=${a.patient?._id}&appointment=${a._id}`}
                            className="text-xs px-3 py-1.5 rounded-lg border border-line text-white/70 hover:border-cyan-electric hover:text-cyan-electric transition"
                          >
                            Write Rx
                          </Link>
                        )}
                        {a.status === "booked" && (
                          <>
                            <button title="Mark completed" onClick={() => setStatus(a._id, "completed")} className="p-2 rounded-lg text-white/50 hover:text-emerald-300 hover:bg-jet-3">
                              <CheckCircle2 size={18} />
                            </button>
                            <button title="Cancel" onClick={() => setStatus(a._id, "cancelled")} className="p-2 rounded-lg text-white/50 hover:text-rose-400 hover:bg-jet-3">
                              <XCircle size={18} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}