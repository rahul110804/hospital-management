import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Mail, Lock, User, Loader2 } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import Field from "../../components/ui/Field";
import { useAuth } from "../../context/AuthContext";
import { errMsg } from "../../lib/api";

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", consent: false });
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={`/${user.role}`} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await register(form);
      toast.success(result.message || "Account created! Please check your email to verify your address.");
      navigate("/login");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create account" subtitle="Register as a patient. Doctors are added by the clinic admin.">
      <form onSubmit={submit} className="space-y-4">
        <Field icon={User} placeholder="Full name" value={form.name} onChange={set("name")} required />
        <Field icon={Mail} type="email" placeholder="Email" value={form.email} onChange={set("email")} required />
        <Field
          icon={Lock}
          type="password"
          placeholder="Password (10+ characters, letters and numbers)"
          value={form.password}
          onChange={set("password")}
          required
        />

        <label className="flex items-start gap-3 text-xs text-white/60 cursor-pointer">
          <input
            type="checkbox"
            checked={form.consent}
            onChange={(e) => setForm({ ...form, consent: e.target.checked })}
            className="mt-0.5 accent-cyan-400"
            required
          />
          <span>
            I agree that MediSync may store and process my health information to provide my care and
            records. I can withdraw this consent at any time.
          </span>
        </label>

        <button className="btn-primary w-full flex justify-center items-center gap-2" disabled={busy}>
          {busy && <Loader2 size={18} className="animate-spin" />} Create account
        </button>
      </form>

      <p className="text-sm text-white/50 mt-6 text-center">
        Already registered? <Link to="/login" className="text-cyan-electric hover:underline">Sign in</Link>
      </p>
    </AuthLayout>
  );
}