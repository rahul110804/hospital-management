import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { roleHomePath } from "../lib/api";

export function FullScreenLoader({ label = "Syncing clinical session..." }) {
  return (
    <div className="min-h-screen bg-[#0a0a0f] text-slate-100 flex flex-col items-center justify-center gap-4">
      <div className="h-11 w-11 rounded-full border-2 border-[#00f0ff]/20 border-t-[#00f0ff] animate-spin" />
      <p className="text-sm font-mono tracking-wide text-slate-400">{label}</p>
    </div>
  );
}

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullScreenLoader label="Verifying credentials..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={roleHomePath(user.role)} replace />;
  }

  return children;
}

export function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullScreenLoader label="Loading MediSync..." />;
  }

  if (user) {
    const target = location.state?.from?.pathname || roleHomePath(user.role);
    return <Navigate to={target} replace />;
  }

  return children;
}