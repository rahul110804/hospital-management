import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Stethoscope, Users, UserCog, CalendarCheck, IndianRupee, Clock, Loader2 } from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, PieChart, Pie, Cell,
} from "recharts";
import api, { errMsg } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const STATUS_COLORS = { booked: "#00f0ff", completed: "#a77bff", cancelled: "#ff4d6d" };
const tip = {
  contentStyle: { background: "#12121a", border: "1px solid #262636", borderRadius: 12, fontSize: 12 },
  labelStyle: { color: "#fff" },
};
const axis = { stroke: "#6b6b80", fontSize: 12, tickLine: false, axisLine: false };

export default function AdminDashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);

  useEffect(() => {
    api.get("/admin/stats").then((r) => setD(r.data)).catch((e) => toast.error(errMsg(e)));
  }, []);

  if (!d)
    return (
      <div className="grid place-items-center h-64">
        <Loader2 className="animate-spin text-cyan-electric" size={32} />
      </div>
    );

  const t = d.totals;
  const cards = [
    ["Doctors", t.doctors, Stethoscope, "text-cyan-electric"],
    ["Patients", t.patients, Users, "text-amethyst-soft"],
    ["Staff", t.staff, UserCog, "text-cyan-electric"],
    ["Appointments", t.appointments, CalendarCheck, "text-amethyst-soft"],
    ["Revenue", inr(t.revenue), IndianRupee, "text-emerald-300"],
    ["Pending bills", inr(t.pending), Clock, "text-amber-300"],
  ];

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-widest text-cyan-electric">Admin dashboard</p>
      <h1 className="font-display text-4xl font-bold mt-1">
        Hello,{" "}
        <span className="bg-gradient-to-r from-cyan-electric to-amethyst-soft bg-clip-text text-transparent">
          {user.name}
        </span>
      </h1>
      <p className="text-white/50 mt-2">Here is how your clinic is doing.</p>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mt-8">
        {cards.map(([label, value, Icon, color]) => (
          <div key={label} className="glass p-5 flex items-center gap-4 hover:shadow-[0_0_24px_rgba(0,240,255,.15)] transition">
            <div className="size-12 rounded-xl bg-jet-3 grid place-items-center">
              <Icon className={color} size={22} />
            </div>
            <div>
              <p className="text-sm text-white/50">{label}</p>
              <p className={`font-mono text-2xl ${color}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <div className="glass p-5 lg:col-span-2">
          <h3 className="font-display font-semibold mb-4">Appointments (3 days back, 3 days ahead)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d.appointmentsByDay}>
                <defs>
                  <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00f0ff" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="#00f0ff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#262636" vertical={false} />
                <XAxis dataKey="day" {...axis} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tip} />
                <Area type="monotone" dataKey="count" name="Appointments" stroke="#00f0ff" strokeWidth={2} fill="url(#gc)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass p-5">
          <h3 className="font-display font-semibold mb-4">Status split</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={d.statusBreakdown} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3} stroke="none">
                  {d.statusBreakdown.map((s) => (
                    <Cell key={s.name} fill={STATUS_COLORS[s.name]} />
                  ))}
                </Pie>
                <Tooltip {...tip} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-2 text-sm">
            {d.statusBreakdown.map((s) => (
              <div key={s.name} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: STATUS_COLORS[s.name] }} />
                <span className="capitalize text-white/70">{s.name}</span>
                <span className="ml-auto font-mono">{s.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass p-5 mt-4">
        <h3 className="font-display font-semibold mb-4">Revenue, last 6 months</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={d.revenueByMonth}>
              <defs>
                <linearGradient id="gb" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00f0ff" />
                  <stop offset="100%" stopColor="#7b3fe4" />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#262636" vertical={false} />
              <XAxis dataKey="month" {...axis} />
              <YAxis {...axis} />
              <Tooltip {...tip} cursor={{ fill: "rgba(255,255,255,.04)" }} formatter={(v) => inr(v)} />
              <Bar dataKey="revenue" name="Revenue" fill="url(#gb)" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}