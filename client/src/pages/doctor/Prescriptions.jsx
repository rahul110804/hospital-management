import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { fmtDate } from "../../lib/format";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import PrescriptionView from "../../components/PrescriptionView";
import { Camera } from "lucide-react";

export default function Prescriptions() {
  const [rows, setRows] = useState(null);
  const [view, setView] = useState(null);

  useEffect(() => {
    api
      .get("/doctor/prescriptions")
      .then((r) => setRows(r.data.prescriptions))
      .catch((e) => {
        toast.error(errMsg(e));
        setRows([]);
      });
  }, []);

  if (!rows) return <Spinner />;

  return (
    <div>
      <PageHeader title="Prescriptions" subtitle="Everything you have written">
        <div className="flex gap-2">
          <Link to="/doctor/prescriptions/scan" className="btn-primary flex items-center gap-2">
            <Camera size={18} /> Scan & verify
          </Link>
          <Link to="/doctor/prescriptions/new" className="btn-primary flex items-center gap-2">
            <Plus size={18} /> Write new
          </Link>
        </div>
      </PageHeader>

      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
              {["Date", "Patient", "Diagnosis", "Medicines"].map((h) => (
                <th key={h} className="px-5 py-4 font-medium">{h}</th>
              ))}
              <th className="px-5 py-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="py-16 text-center text-white/40">No prescriptions yet</td></tr>
            ) : (
              rows.map((rx) => (
                <tr key={rx._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                  <td className="px-5 py-4 font-mono text-xs">{fmtDate(rx.createdAt)}</td>
                  <td className="px-5 py-4 font-medium">{rx.patient?.user?.name || "—"}</td>
                  <td className="px-5 py-4">{rx.diagnosis}</td>
                  <td className="px-5 py-4 font-mono">{rx.medicines.length}</td>
                  <td className="px-5 py-4 text-right">
                    <button onClick={() => setView(rx)} className="text-sm text-cyan-electric hover:underline">
                      View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {view && <PrescriptionView rx={view} onClose={() => setView(null)} />}
    </div>
  );
}