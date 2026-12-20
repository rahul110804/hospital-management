import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Plus, Trash2, Loader2, BadgeCheck } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import Modal from "../../components/ui/Modal";
import Field from "../../components/ui/Field";
import Select from "../../components/ui/Select";
import Badge from "../../components/ui/Badge";

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const blankItems = () => [{ description: "Consultation", amount: 500 }];

export default function Billing() {
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [items, setItems] = useState(blankItems());
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [i, p] = await Promise.all([api.get("/admin/invoices"), api.get("/admin/patients")]);
      setInvoices(i.data.invoices);
      setPatients(p.data.patients);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const paid = invoices.filter((i) => i.status === "paid").reduce((s, i) => s + i.total, 0);
  const pending = invoices.filter((i) => i.status === "pending").reduce((s, i) => s + i.total, 0);
  const total = items.reduce((s, i) => s + Number(i.amount || 0), 0);

  const setItem = (idx, key, value) =>
    setItems(items.map((it, i) => (i === idx ? { ...it, [key]: value } : it)));

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/admin/invoices", { patientId, items });
      toast.success("Invoice created");
      setOpen(false);
      setPatientId("");
      setItems(blankItems());
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async (id) => {
    try {
      await api.patch(`/admin/invoices/${id}/pay`);
      toast.success("Marked as paid");
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Billing</h1>
          <p className="text-white/50 text-sm mt-1">Create invoices and track payments</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setOpen(true)}>
          <Plus size={18} /> New invoice
        </button>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        {[
          ["Collected", inr(paid), "text-emerald-300"],
          ["Pending", inr(pending), "text-amber-300"],
          ["Invoices", invoices.length, "text-cyan-electric"],
        ].map(([label, value, color]) => (
          <div key={label} className="glass p-5">
            <p className="text-sm text-white/50">{label}</p>
            <p className={`font-mono text-2xl mt-2 ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
              {["Invoice", "Patient", "Items", "Date", "Total", "Status"].map((h) => (
                <th key={h} className="px-5 py-4 font-medium">{h}</th>
              ))}
              <th className="px-5 py-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="py-16 text-center"><Loader2 className="animate-spin inline text-cyan-electric" /></td></tr>
            ) : invoices.length === 0 ? (
              <tr><td colSpan={7} className="py-16 text-center text-white/40">No invoices yet</td></tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                  <td className="px-5 py-4 font-mono text-cyan-electric">{inv.invoiceNo}</td>
                  <td className="px-5 py-4 font-medium">{inv.patient?.user?.name || "—"}</td>
                  <td className="px-5 py-4 text-white/60 text-xs">{inv.items.map((i) => i.description).join(", ")}</td>
                  <td className="px-5 py-4 font-mono text-xs">{new Date(inv.createdAt).toLocaleDateString("en-IN")}</td>
                  <td className="px-5 py-4 font-mono">{inr(inv.total)}</td>
                  <td className="px-5 py-4"><Badge status={inv.status} /></td>
                  <td className="px-5 py-4 text-right">
                    {inv.status === "pending" && (
                      <button
                        onClick={() => markPaid(inv._id)}
                        className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-line text-white/70 hover:border-emerald-400 hover:text-emerald-300 transition"
                      >
                        <BadgeCheck size={14} /> Mark paid
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal title="New invoice" onClose={() => setOpen(false)}>
          <form onSubmit={create} className="space-y-4">
            <Select
              label="Patient"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              required
              options={[
                { value: "", label: "Select patient" },
                ...patients.map((p) => ({ value: p._id, label: p.user?.name })),
              ]}
            />

            <div className="space-y-2">
              <p className="text-xs text-white/50">Items</p>
              {items.map((it, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <Field className="flex-1" placeholder="Description" value={it.description} onChange={(e) => setItem(idx, "description", e.target.value)} required />
                  <Field className="w-28" type="number" min="0" placeholder="₹" value={it.amount} onChange={(e) => setItem(idx, "amount", e.target.value)} required />
                  {items.length > 1 && (
                    <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="p-2 text-white/40 hover:text-rose-400">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => setItems([...items, { description: "", amount: 0 }])}
                className="text-sm text-cyan-electric hover:underline"
              >
                + Add item
              </button>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-line">
              <span className="text-white/50 text-sm">Total</span>
              <span className="font-mono text-xl text-cyan-electric">{inr(total)}</span>
            </div>

            <button className="btn-primary w-full flex justify-center items-center gap-2" disabled={busy}>
              {busy && <Loader2 size={18} className="animate-spin" />} Create invoice
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}