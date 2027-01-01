import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarCheck, Clock, Users, FileText, RefreshCw } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { Building2, GitBranch } from "lucide-react";
import StatCard from "../../components/ui/StatCard";
import Spinner from "../../components/ui/Spinner";
import Hero from "../../components/ui/Hero";
import Badge from "../../components/ui/Badge";

export default function DoctorDashboard() {
  const { user, activeOrganizationId, activeBranchId } = useAuth();
  const [orgName, setOrgName] = useState(null);
  const [branchName, setBranchName] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/admin/organizations");
        const org = (data.organizations || []).find((o) => o.id === activeOrganizationId);
        setOrgName(org?.name || null);
      } catch { setOrgName(null); }
    })();
  }, [activeOrganizationId]);

  useEffect(() => {
    if (!activeOrganizationId) return;
    (async () => {
      try {
        const { data } = await api.get("/admin/branches", { params: { organizationId: activeOrganizationId } });
        const br = (data.branches || []).find((b) => b.id === activeBranchId);
        setBranchName(br?.name || null);
      } catch { setBranchName(null); }
    })();
  }, [activeOrganizationId, activeBranchId]);
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.get("/doctor/stats", signal ? { signal } : {});
      setD(r.data);
    } catch (e) {
      if (signal?.aborted) return;
      setError(errMsg(e));
      toast.error(errMsg(e));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, []);

  if (loading) return <Spinner />;
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-white/60">
        <p>{error}</p>
        <button
          type="button"
          onClick={() => load()}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-line hover:border-cyan-electric hover:text-cyan-electric transition"
        >
          <RefreshCw size={16} /> Retry
        </button>
      </div>
    );
  }
  if (!d) return <Spinner />;
  const { stats: s, today } = d;

  return (
    <div>
      <Hero label="Doctor dashboard" name={user.name} subtitle="Here is your day at a glance." />
      {(orgName || branchName) && (
        <div className="flex flex-wrap items-center gap-2 mt-4">
          {orgName && (
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-[#7b3fe4]/15 text-[#a77bff] border border-[#7b3fe4]/30">
              <Building2 className="h-3.5 w-3.5" /> {orgName}
            </span>
          )}
          {branchName && (
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30">
              <GitBranch className="h-3.5 w-3.5" /> {branchName}
            </span>
          )}
        </div>
      )}

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-8">
        <StatCard label="Today's appointments" value={s.today} icon={CalendarCheck} />
        <StatCard label="Upcoming" value={s.upcoming} icon={Clock} tone="text-amethyst-soft" />
        <StatCard label="Total patients" value={s.patients} icon={Users} />
        <StatCard label="Prescriptions written" value={s.prescriptions} icon={FileText} tone="text-amethyst-soft" />
      </div>

      <div className="glass p-6 mt-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold">Today's schedule</h3>
          <Link to="/doctor/schedule" className="text-sm text-cyan-electric hover:underline">View all</Link>
        </div>

        {today.length === 0 ? (
          <p className="text-white/40 py-6 text-center">No appointments today.</p>
        ) : (
          <div className="space-y-2">
            {today.map((a) => (
              <div key={a._id} className="flex flex-wrap items-center gap-4 p-3 rounded-xl bg-jet-3/50 border border-line">
                <span className="font-mono text-cyan-electric w-24">{a.slot}</span>
                <div className="flex-1 min-w-40">
                  <p className="font-medium">{a.patient?.user?.name}</p>
                  <p className="text-xs text-white/40">{a.reason || "No reason given"}</p>
                </div>
                <Badge status={a.status} />
                <Link
                  to={`/doctor/prescriptions/new?patient=${a.patient?._id}&appointment=${a._id}`}
                  className="text-xs px-3 py-1.5 rounded-lg border border-line text-white/70 hover:border-cyan-electric hover:text-cyan-electric transition"
                >
                  Write Rx
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}