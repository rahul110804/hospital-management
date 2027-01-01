import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  Calendar,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Shield,
  Stethoscope,
  Users,
  UserCog,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import api from "../../lib/api";
import { Building2, GitBranch } from "lucide-react";

const NAV_BY_ROLE = {
  admin: [
    { label: "Overview", icon: LayoutDashboard, to: "/admin" },
    { label: "Doctors", icon: Stethoscope, to: "/admin/doctors" },
    { label: "Patients", icon: Users, to: "/admin/patients" },
    { label: "Staff", icon: UserCog, to: "/admin/staff" },
    { label: "Appointments", icon: Calendar, to: "/admin/appointments" },
    { label: "Billing", icon: CreditCard, to: "/admin/billing" },
    { label: "Audit log", icon: ScrollText, to: "/admin/audit" },
  ],
  doctor: [
    { label: "Overview", icon: LayoutDashboard, to: "/doctor" },
    { label: "Appointments", icon: Calendar, to: "/doctor/appointments" },
    { label: "Patients", icon: Users, to: "/doctor/patients" },
    { label: "Prescriptions", icon: FileText, to: "/doctor/prescriptions" },
  ],
  patient: [
    { label: "Overview", icon: LayoutDashboard, to: "/patient" },
    { label: "Book Slot", icon: Calendar, to: "/patient/book" },
    { label: "Appointments", icon: Stethoscope, to: "/patient/appointments" },
    { label: "Prescriptions", icon: FileText, to: "/patient/prescriptions" },
    { label: "Billing", icon: CreditCard, to: "/patient/billing" },
  ],
};

const SETTINGS_NAV = {
  admin: [
    { label: "Change Password", icon: UserCog, to: "/admin/change-password" },
    { label: "MFA Setup", icon: Shield, to: "/admin/mfa-setup" },
  ],
  doctor: [
    { label: "Change Password", icon: UserCog, to: "/doctor/change-password" },
    { label: "MFA Setup", icon: Shield, to: "/doctor/mfa-setup" },
  ],
  patient: [
    { label: "Change Password", icon: UserCog, to: "/patient/change-password" },
  ],
};

export default function DashboardLayout({ children }) {
  const { user, logout, switchContext, activeOrganizationId, activeBranchId } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [orgs, setOrgs] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedOrg, setSelectedOrg] = useState(user?.activeOrganizationId ?? null);
  const [selectedBranch, setSelectedBranch] = useState(user?.activeBranchId ?? null);
  const [switching, setSwitching] = useState(false);

  // Keep local selects in sync with auth context (reacts to context changes).
  useEffect(() => {
    setSelectedOrg(activeOrganizationId ?? null);
  }, [activeOrganizationId]);
  useEffect(() => {
    setSelectedBranch(activeBranchId ?? null);
  }, [activeBranchId]);

  const loadOrgs = useCallback(async () => {
    if (user?.role !== "admin") return;
    try {
      const { data } = await api.get("/admin/organizations");
      setOrgs(data.organizations || []);
    } catch {
      setOrgs([]);
    }
  }, [user?.role]);

  const loadBranches = useCallback(async (orgId) => {
    if (!orgId) { setBranches([]); return; }
    try {
      const { data } = await api.get("/admin/branches", { params: { organizationId: orgId } });
      setBranches(data.branches || []);
    } catch {
      setBranches([]);
    }
  }, []);

  useEffect(() => {
    loadOrgs();
  }, [loadOrgs]);

  useEffect(() => {
    if (selectedOrg) loadBranches(selectedOrg);
  }, [selectedOrg, loadBranches]);

  const role = user?.role || "patient";
  const navItems = NAV_BY_ROLE[role] || NAV_BY_ROLE.patient;

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-100 flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 border-r border-white/10 bg-[#11111a] flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between">
            <Link to={`/${role}`} className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7b3fe4]/30 border border-[#00f0ff]/40 flex items-center justify-center">
                <Activity className="h-4 w-4 text-[#00f0ff]" />
              </div>
              <span className="font-bold tracking-tight text-white">
                MediSync <span className="text-[#00f0ff]">HMS</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === `/${role}`}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? "bg-gradient-to-r from-[#00f0ff]/15 to-[#7b3fe4]/20 text-[#00f0ff] border border-[#00f0ff]/30"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Settings Navigation */}
          <nav className="p-3 space-y-1 border-t border-white/10">
            <p className="px-3 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Settings
            </p>
            {(SETTINGS_NAV[role] || []).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? "bg-gradient-to-r from-[#00f0ff]/15 to-[#7b3fe4]/20 text-[#00f0ff] border border-[#00f0ff]/30"
                        : "text-slate-400 hover:text-white hover:bg-white/[0.04]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2.5">
            <p className="text-sm font-medium text-white truncate">{user?.name || "User"}</p>
            <p className="text-xs font-mono text-slate-400 truncate">{user?.email}</p>
            <span className="mt-1.5 inline-block text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#7b3fe4]/20 text-[#a77bff] border border-[#7b3fe4]/30">
              {role}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-rose-500/15 hover:border-rose-500/40 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 border-b border-white/10 bg-[#0a0a0f]/80 backdrop-blur-md flex items-center justify-between lg:justify-end gap-3 sticky top-0 z-20">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 cursor-pointer"
          >
            <Menu className="h-4 w-4 text-[#00f0ff]" />
            <span>Menu</span>
          </button>

          {user?.role === "admin" && (
            <div className="hidden sm:flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#a77bff]" />
              <select
                value={selectedOrg ?? ""}
                onChange={async (e) => {
                  const orgId = e.target.value || null;
                  setSelectedOrg(orgId);
                  setSelectedBranch(null);
                  setSwitching(true);
                  try {
                    await switchContext(orgId, null);
                  } finally {
                    setSwitching(false);
                  }
                }}
                disabled={switching}
                className="bg-[#11111a] border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
              >
                <option value="">All organizations</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>

              <GitBranch className="h-4 w-4 text-[#00f0ff]" />
              <select
                value={selectedBranch ?? ""}
                onChange={async (e) => {
                  const branchId = e.target.value || null;
                  setSelectedBranch(branchId);
                  setSwitching(true);
                  try {
                    await switchContext(selectedOrg, branchId);
                  } finally {
                    setSwitching(false);
                  }
                }}
                disabled={switching || !selectedOrg}
                className="bg-[#11111a] border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
              >
                <option value="">All branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>POSTGRES CONNECTED</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!activeOrganizationId && user?.role !== "admin" && (
            <div className="mb-6 rounded-2xl border border-[#7b3fe4]/30 bg-[#7b3fe4]/10 p-5 text-sm text-white/80">
              <p className="font-semibold text-white mb-1">Select Hospital / Organization</p>
              <p className="text-white/60">Please choose a hospital/organization to continue. Contact your administrator if none are available.</p>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}