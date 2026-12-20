import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Search } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { fmtDate } from "../../lib/format";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";

export default function MyPatients() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    api
      .get("/doctor/patients")
      .then((r) => setRows(r.data.patients))
      .catch((e) => {
        toast.error(errMsg(e));
        setRows([]);
      });
  }, []);

  const shown = useMemo(
    () => (rows || []).filter((p) => `${p.name} ${p.email}`.toLowerCase().includes(q.toLowerCase())),
    [rows, q]
  );

  if (!rows) return <Spinner />;

  return (
    <div>
      <PageHeader title="My patients" subtitle="Everyone you have an appointment history with">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search..."
            className="bg-jet-3/80 border border-line rounded-xl py-2.5 pl-9 pr-3 text-sm outline-none focus:border-cyan-electric w-52"
          />
        </div>
      </PageHeader>

      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
              {["Patient", "Age / Gender", "Blood", "Phone", "Visits", "Last visit"].map((h) => (
                <th key={h} className="px-5 py-4 font-medium">{h}</th>
              ))}
              <th className="px-5 py-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr><td colSpan={7} className="py-16 text-center text-white/40">No patients found</td></tr>
            ) : (
              shown.map((p) => (
                <tr key={p._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                  <td className="px-5 py-4">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-white/40">{p.email}</p>
                  </td>
                  <td className="px-5 py-4 capitalize">{p.age} / {p.gender}</td>
                  <td className="px-5 py-4 font-mono text-amethyst-soft">{p.bloodGroup || "—"}</td>
                  <td className="px-5 py-4 font-mono">{p.phone || "—"}</td>
                  <td className="px-5 py-4 font-mono">{p.visits}</td>
                  <td className="px-5 py-4 font-mono text-xs">{p.lastVisit ? fmtDate(p.lastVisit) : "—"}</td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      to={`/doctor/prescriptions/new?patient=${p._id}`}
                      className="text-xs px-3 py-1.5 rounded-lg border border-line text-white/70 hover:border-cyan-electric hover:text-cyan-electric transition"
                    >
                      Write Rx
                    </Link>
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