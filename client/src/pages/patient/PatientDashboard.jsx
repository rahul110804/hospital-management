import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarCheck, FileText, Receipt, CalendarPlus } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { inr, fmtDate } from "../../lib/format";
import StatCard from "../../components/ui/StatCard";
import Spinner from "../../components/ui/Spinner";
import Hero from "../../components/ui/Hero";

export default function PatientDashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);

  useEffect(() => {
    api.get("/patient/stats").then((r) => setD(r.data)).catch((e) => toast.error(errMsg(e)));
  }, []);

  if (!d) return <Spinner />;
  const n = d.next;

  return (
    <div>
      <Hero label="Patient dashboard" name={user.name} subtitle="Your health, all in one place." />

      <div className="grid sm:grid-cols-3 gap-4 mt-8">
        <StatCard label="Upcoming visits" value={d.upcoming} icon={CalendarCheck} />
        <StatCard label="Prescriptions" value={d.prescriptions} icon={FileText} tone="text-amethyst-soft" />
        <StatCard label="Pending bills" value={inr(d.pendingAmount)} icon={Receipt} tone="text-amber-300" />
      </div>

      <div className="glass p-6 mt-4">
        <h3 className="font-display font-semibold mb-4">Next appointment</h3>
        {n ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-lg font-medium">{n.doctor?.user?.name}</p>
              <p className="text-sm text-white/50">{n.doctor?.specialization}</p>
              {n.reason && <p className="text-sm text-white/60 mt-2">Reason: {n.reason}</p>}
            </div>
            <div className="text-right">
              <p className="font-mono text-cyan-electric text-lg">{n.slot}</p>
              <p className="font-mono text-sm text-white/60">{fmtDate(n.date)}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-white/50">You have no upcoming appointments.</p>
            <Link to="/patient/book" className="btn-primary flex items-center gap-2">
              <CalendarPlus size={18} /> Book now
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}