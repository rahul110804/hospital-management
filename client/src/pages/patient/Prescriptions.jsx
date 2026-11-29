import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api, { errMsg } from "../../lib/api";
import { fmtDate } from "../../lib/format";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import PrescriptionView from "../../components/PrescriptionView";

export default function Prescriptions() {
  const [rows, setRows] = useState(null);
  const [view, setView] = useState(null);

  useEffect(() => {
    api
      .get("/patient/prescriptions")
      .then((r) => setRows(r.data.prescriptions))
      .catch((e) => {
        toast.error(errMsg(e));
        setRows([]);
      });
  }, []);

  if (!rows) return <Spinner />;

  return (
    <div>
      <PageHeader title="My prescriptions" subtitle="Digital prescriptions from your doctors" />

      {rows.length === 0 ? (
        <div className="glass py-16 text-center text-white/40">No prescriptions yet</div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {rows.map((rx) => (
            <div key={rx._id} className="glass p-5">
              <div className="flex justify-between gap-3">
                <div>
                  <p className="font-medium">{rx.doctor?.user?.name}</p>
                  <p className="text-xs text-white/40">{rx.doctor?.specialization}</p>
                </div>
                <span className="font-mono text-xs text-white/50">{fmtDate(rx.createdAt)}</span>
              </div>
              <p className="mt-3 text-sm">
                <span className="text-white/40">Diagnosis: </span>
                {rx.diagnosis}
              </p>
              <p className="text-xs text-white/40 mt-1">{rx.medicines.length} medicine(s)</p>
              <button onClick={() => setView(rx)} className="mt-4 text-sm text-cyan-electric hover:underline">
                View and download
              </button>
            </div>
          ))}
        </div>
      )}

      {view && <PrescriptionView rx={view} onClose={() => setView(null)} />}
    </div>
  );
}