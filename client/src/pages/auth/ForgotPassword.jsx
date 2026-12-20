import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Activity, AlertCircle, ArrowLeft, Loader2, Mail, MailCheck } from "lucide-react";
import api, { errMsg } from "../../lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/forgot-password", { email: email.trim() });
      setSent(true);
      setCooldown(60);
    } catch (err) {
      const status = err.response?.status;
      // "no account", "disabled" and "wait a minute" are shown under the field; other errors as a toast
      if ([400, 403, 404, 429].includes(status)) setError(errMsg(err));
      else toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    send();
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-[#0a0a0f]">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#11111a] p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#00f0ff]/20 to-[#7b3fe4]/30 border border-[#00f0ff]/40 flex items-center justify-center">
            <Activity className="h-4 w-4 text-[#00f0ff]" />
          </div>
          <span className="font-bold tracking-tight text-white">
            MediSync <span className="text-[#00f0ff]">HMS</span>
          </span>
        </div>

        {!sent ? (
          <>
            <h1 className="text-2xl font-bold text-white">Forgot password?</h1>
            <p className="text-sm text-slate-400 mt-1.5 mb-6">
              Enter your account email and we'll send you a link to choose a new password.
            </p>

            <form onSubmit={submit} className="space-y-4">
              <label className="block">
                <span className="block text-xs font-medium text-slate-300 mb-1.5">Email address</span>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError("");
                    }}
                    placeholder="you@medisync.com"
                    className={`w-full rounded-xl border bg-black/30 py-3 pl-11 pr-4 text-sm text-slate-100 placeholder:text-slate-500 outline-none ${
                      error ? "border-rose-400/60" : "border-white/10 focus:border-[#00f0ff]/60"
                    }`}
                  />
                </div>
                {error && (
                  <p role="alert" className="mt-2 flex items-start gap-1.5 text-xs text-rose-300">
                    <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}
              </label>

              <button
                disabled={busy}
                className="w-full rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#7b3fe4] py-3 text-sm font-semibold text-[#0a0a0f] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Send reset link
              </button>
            </form>
          </>
        ) : (
          <div className="text-center">
            <div className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-emerald-400/10 border border-emerald-400/30 flex items-center justify-center">
              <MailCheck className="h-6 w-6 text-emerald-300" />
            </div>
            <h1 className="text-2xl font-bold text-white">Check your inbox</h1>
            <p className="text-sm text-slate-400 mt-2">
              We've sent a reset link to <span className="text-slate-200">{email}</span>. It works once and expires in
              15 minutes.
            </p>

            {error && (
              <p role="alert" className="mt-4 flex items-start justify-center gap-1.5 text-xs text-rose-300">
                <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            <button
              onClick={send}
              disabled={busy || cooldown > 0}
              className="mt-6 w-full rounded-xl border border-white/10 bg-white/[0.03] py-2.5 text-sm text-slate-200 hover:bg-white/[0.06] disabled:opacity-50 cursor-pointer"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend link"}
            </button>
            <button
              onClick={() => {
                setSent(false);
                setError("");
              }}
              className="mt-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Use a different email
            </button>
          </div>
        )}

        <Link
          to="/login"
          className="mt-6 flex items-center justify-center gap-1.5 text-sm text-[#00f0ff] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      </div>
    </div>
  );
}