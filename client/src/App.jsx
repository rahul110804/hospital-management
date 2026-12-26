import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { GuestRoute, ProtectedRoute } from "./components/ProtectedRoute";
import { roleHomePath } from "./lib/api";
import DashboardLayout from "./components/layout/DashboardLayout";
import Login from "./pages/auth/Login";
import Landing from "./pages/Landing";
import Register from "./pages/auth/Register";
import VerifyEmail from "./pages/VerifyEmail";
import ChangePassword from "./pages/ChangePassword";
import MFASetup from "./pages/MFASetup";
import MFAVerify from "./pages/MFAVerify";

import AdminDashboard from "./pages/admin/AdminDashboard";
import Doctors from "./pages/admin/Doctors";
import Patients from "./pages/admin/Patients";
import Staff from "./pages/admin/Staff";
import Appointments from "./pages/admin/Appointments";
import Billing from "./pages/admin/Billing";
import AuditLog from "./pages/admin/AuditLog";

import PatientDashboard from "./pages/patient/PatientDashboard";
import BookAppointment from "./pages/patient/BookAppointment";
import MyAppointments from "./pages/patient/MyAppointments";
import PatientPrescriptions from "./pages/patient/Prescriptions";
import Bills from "./pages/patient/Bills";

import DoctorDashboard from "./pages/doctor/DoctorDashboard";
import Schedule from "./pages/doctor/Schedule";
import MyPatients from "./pages/doctor/MyPatients";
import WritePrescription from "./pages/doctor/WritePrescription";
import DoctorPrescriptions from "./pages/doctor/Prescriptions";
import ScanPrescription from "./pages/doctor/ScanPrescription";

import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

// One shell per role. The layout stays mounted while you move between pages.
function Shell({ role }) {
  return (
    <ProtectedRoute allowedRoles={[role]}>
      <DashboardLayout>
        <Outlet />
      </DashboardLayout>
    </ProtectedRoute>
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
        <Route path="/" element={<Landing />} />

        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/mfa-verify" element={<MFAVerify />} />
        <Route path="/forgot-password" element={<GuestRoute><ForgotPassword /></GuestRoute>} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Admin */}
        <Route element={<Shell role="admin" />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/doctors" element={<Doctors />} />
          <Route path="/admin/patients" element={<Patients />} />
          <Route path="/admin/staff" element={<Staff />} />
          <Route path="/admin/appointments" element={<Appointments />} />
          <Route path="/admin/billing" element={<Billing />} />
          <Route path="/admin/audit" element={<AuditLog />} />
          <Route path="/admin/change-password" element={<ChangePassword />} />
          <Route path="/admin/mfa-setup" element={<MFASetup />} />
        </Route>

        {/* Doctor */}
        <Route element={<Shell role="doctor" />}>
          <Route path="/doctor" element={<DoctorDashboard />} />
          <Route path="/doctor/appointments" element={<Schedule />} />
          <Route path="/doctor/schedule" element={<Schedule />} />
          <Route path="/doctor/patients" element={<MyPatients />} />
          <Route path="/doctor/prescriptions" element={<DoctorPrescriptions />} />
          <Route path="/doctor/prescriptions/new" element={<WritePrescription />} />
          <Route path="/doctor/prescriptions/scan" element={<ScanPrescription />} />
          <Route path="/doctor/change-password" element={<ChangePassword />} />
          <Route path="/doctor/mfa-setup" element={<MFASetup />} />
        </Route>

        {/* Patient */}
        <Route element={<Shell role="patient" />}>
          <Route path="/patient" element={<PatientDashboard />} />
          <Route path="/patient/book" element={<BookAppointment />} />
          <Route path="/patient/appointments" element={<MyAppointments />} />
          <Route path="/patient/prescriptions" element={<PatientPrescriptions />} />
          <Route path="/patient/billing" element={<Bills />} />
          <Route path="/patient/change-password" element={<ChangePassword />} />
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </AuthProvider>
  );
}