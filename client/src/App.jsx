import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { GuestRoute, ProtectedRoute } from "./components/ProtectedRoute";
import { roleHomePath } from "./lib/api";
import DashboardLayout from "./components/layout/DashboardLayout";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Doctors from "./pages/admin/Doctors";
import AuditLog from "./pages/admin/AuditLog";

function AdminShell({ children }) {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  );
}

function WorkspaceHome({ title, subtitle }) {
  const { user } = useAuth();
  return (
    <div className="rounded-2xl border border-white/10 bg-[#11111a] p-6">
      <p className="text-xs font-mono uppercase text-[#00f0ff]">{user?.role} workspace</p>
      <h1 className="text-2xl font-bold text-white mt-1">{title}</h1>
      <p className="text-sm text-slate-400 mt-1">{subtitle}</p>
    </div>
  );
}

function RootRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? roleHomePath(user.role) : "/login"} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#11111a",
            color: "#f1f5f9",
            border: "1px solid rgba(255,255,255,0.12)",
          },
        }}
      />
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        <Route
          path="/login"
          element={
            <GuestRoute>
              <Login />
            </GuestRoute>
          }
        />

        <Route
          path="/register"
          element={
            <GuestRoute>
              <Register />
            </GuestRoute>
          }
        />

        {/* Admin routes */}
        <Route
          path="/admin"
          element={
            <AdminShell>
              <WorkspaceHome
                title="Admin Command Center"
                subtitle="Monitor clinic throughput, revenue, and system activity."
              />
            </AdminShell>
          }
        />
        <Route
          path="/admin/doctors"
          element={
            <AdminShell>
              <Doctors />
            </AdminShell>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <AdminShell>
              <AuditLog />
            </AdminShell>
          }
        />

        {/* Doctor & Patient routes (plug in your existing sub-pages here) */}
        <Route
          path="/doctor/*"
          element={
            <ProtectedRoute allowedRoles={["doctor"]}>
              <DashboardLayout>
                <WorkspaceHome
                  title="Doctor Clinical Desk"
                  subtitle="Manage daily appointments, patient care, and prescriptions."
                />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/patient/*"
          element={
            <ProtectedRoute allowedRoles={["patient"]}>
              <DashboardLayout>
                <WorkspaceHome
                  title="Patient Health Portal"
                  subtitle="Book slots, check upcoming visits, view prescriptions, and pay invoices."
                />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </AuthProvider>
  );
}