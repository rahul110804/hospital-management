import { Printer } from "lucide-react";
import Modal from "./ui/Modal";
import { fmtDate } from "../lib/format";
import { printPrescription } from "../lib/printRx";

export default function PrescriptionView({ rx, onClose }) {
  return (
    <Modal wide title="Prescription" onClose={onClose}>
      <div className="text-sm space-y-5">
        <div className="flex justify-between gap-4 flex-wrap">
          <div>
            <p className="text-white/40 text-xs">Doctor</p>
            <p className="font-medium">{rx.doctor?.user?.name}</p>
            <p className="text-xs text-white/50">{rx.doctor?.specialization}</p>
          </div>
          <div>
            <p className="text-white/40 text-xs">Patient</p>
            <p className="font-medium">{rx.patient?.user?.name}</p>
            <p className="text-xs text-white/50 capitalize">
              {rx.patient?.age} yrs, {rx.patient?.gender}
            </p>
          </div>
          <div>
            <p className="text-white/40 text-xs">Date</p>
            <p className="font-mono">{fmtDate(rx.createdAt)}</p>
          </div>
        </div>

        <div>
          <p className="text-white/40 text-xs">Diagnosis</p>
          <p>{rx.diagnosis}</p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full">
            <thead>
              <tr className="text-left text-white/40 text-xs uppercase border-b border-line">
                {["Medicine", "Dosage", "Frequency", "Duration", "Notes"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rx.medicines.map((m, i) => (
                <tr key={i} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-3 font-mono text-cyan-electric">{m.name}</td>
                  <td className="px-4 py-3 font-mono">{m.dosage || "—"}</td>
                  <td className="px-4 py-3 font-mono">{m.frequency || "—"}</td>
                  <td className="px-4 py-3 font-mono">{m.duration || "—"}</td>
                  <td className="px-4 py-3 text-white/60">{m.notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rx.notes && (
          <div>
            <p className="text-white/40 text-xs">Advice</p>
            <p>{rx.notes}</p>
          </div>
        )}

        <button
          onClick={() => printPrescription(rx)}
          className="btn-primary w-full flex items-center justify-center gap-2"
        >
          <Printer size={18} /> Download / Print PDF
        </button>
      </div>
    </Modal>
  );
}