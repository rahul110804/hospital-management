import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarCheck, Clock, Users, FileText } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import StatCard from "../../components/ui/StatCard";
import Spinner from "../../components/ui/Spinner";
import Hero from "../../components/ui/Hero";
import Badge from "../../components/ui/Badge";

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);

  useEffect(() => {
    api.get("/doctor/stats").then((r) => setD(r.data)).catch((e) => toast.error(errMsg(e)));
  }, []);

  if (!d) return <Spinner />;
  const { stats: s, today } = d;

  return (
    <div>
      <Hero label="Doctor dashboard" name={user.name} subtitle="Here is your day at a glance." />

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