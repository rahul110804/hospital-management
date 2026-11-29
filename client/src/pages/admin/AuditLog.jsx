import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { RefreshCw, ShieldAlert } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  const loadLogs = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/audit");
      setLogs(Array.isArray(data) ? data : data.logs || []);
    } catch (err) {
      toast.error(errMsg(err, "Failed to load audit logs"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const filtered = logs.filter((entry) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      (entry.action || "").toLowerCase().includes(q) ||
      (entry.entity || entry.entityType || "").toLowerCase().includes(q) ||
      (entry.actorEmail || entry.user?.email || "").toLowerCase().includes(q) ||
      (entry.ip || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        subtitle="Immutable record of authentication, clinical, and administrative events"
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by action, entity, actor, or IP..."
          className="w-full sm:w-80 rounded-xl border border-white/10 bg-[#11111a] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#00f0ff]"
        />
        <button
          type="button"
          onClick={loadLogs}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 transition cursor-pointer"
        >
          <RefreshCw className="h-4 w-4 text-[#00f0ff]" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#11111a] p-10 text-center text-slate-400">
          <ShieldAlert className="h-8 w-8 mx-auto mb-2 text-[#a77bff]" />
          <p className="text-sm">No audit log entries match your current view.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#11111a]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-mono uppercase text-slate-400 bg-white/[0.02]">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">IP</th>
                <th className="py-3 px-4">Meta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((row, idx) => (
                <tr key={row.id || idx} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                    {row.createdAt ? new Date(row.createdAt).toLocaleString() : "—"}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#00f0ff]">{row.action}</td>
                  <td className="py-3 px-4 text-slate-300">
                    {row.entity || row.entityType || "—"}
                    {(row.entityId || row.targetId) && (
                      <span className="block font-mono text-[11px] text-slate-500 truncate max-w-[140px]">
                        {row.entityId || row.targetId}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    {row.actorEmail || row.user?.email || row.userId || "system"}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-400">{row.ip || "—"}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-400 max-w-xs truncate">
                    {row.meta ? JSON.stringify(row.meta) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}