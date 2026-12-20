import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Receipt, BadgeCheck } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { inr, fmtDate } from "../../lib/format";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import StatCard from "../../components/ui/StatCard";
import Badge from "../../components/ui/Badge";

export default function Bills() {
  const [rows, setRows] = useState(null);

  useEffect(() => {
    api
      .get("/patient/invoices")
      .then((r) => setRows(r.data.invoices))
      .catch((e) => {
        toast.error(errMsg(e));
        setRows([]);
      });
  }, []);

  if (!rows) return <Spinner />;
  const sum = (s) => rows.filter((i) => i.status === s).reduce((t, i) => t + i.total, 0);

  return (
    <div>
      <PageHeader title="Bills" subtitle="Invoices raised by the clinic" />

      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        <StatCard label="Pending" value={inr(sum("pending"))} icon={Receipt} tone="text-amber-300" />
        <StatCard label="Paid" value={inr(sum("paid"))} icon={BadgeCheck} tone="text-emerald-300" />
      </div>

      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
              {["Invoice", "Date", "Items", "Total", "Status"].map((h) => (
                <th key={h} className="px-5 py-4 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="py-16 text-center text-white/40">No bills yet</td></tr>
            ) : (
              rows.map((inv) => (
                <tr key={inv._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                  <td className="px-5 py-4 font-mono text-cyan-electric">{inv.invoiceNo}</td>
                  <td className="px-5 py-4 font-mono text-xs">{fmtDate(inv.createdAt)}</td>
                  <td className="px-5 py-4 text-white/60 text-xs">{inv.items.map((i) => i.description).join(", ")}</td>
                  <td className="px-5 py-4 font-mono">{inr(inv.total)}</td>
                  <td className="px-5 py-4"><Badge status={inv.status} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}