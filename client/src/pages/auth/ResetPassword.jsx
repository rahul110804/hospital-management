import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Activity, Check, Eye, EyeOff, Loader2, Lock, ShieldAlert, X } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";

const RULES = [
  ["At least 10 characters", (p) => p.length >= 10],
  ["Contains a letter", (p) => /[A-Za-z]/.test(p)],
  ["Contains a number", (p) => /\d/.test(p)],
];

export default function ResetPassword() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  // Read the token once, from the URL fragment (fragments are never sent to a server).
  const [token] = useState(() => new URLSearchParams(hash.replace(/^#/, "")).get("token"));
  const [status, setStatus] = useState("checking"); // checking | ready | invalid
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  // Never leak this page's URL through the Referer header
  useEffect(() => {
    const m = document.createElement("meta");
    m.name = "referrer";
    m.content = "no-referrer";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  // Remove the secret from the address bar and history, then check the link with the server
  useEffect(() => {
    navigate("/reset-password", { replace: true });
    if (!token) {
      setStatus("invalid");
      return;
    }
    let alive = true;
    api
      .post("/auth/reset-password/verify", { token })
      .then(() => alive && setStatus("ready"))
      .catch(() => alive && setStatus("invalid"));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const rulesOk = RULES.every(([, test]) => test(password));
  const matches = password.length > 0 && password === confirm;

  const submit = async (e) => {
    e.preventDefault();
    if (!rulesOk || !matches) return;
    setBusy(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      try {
        await logout(); // clear any local session on this browser
      } catch {
        /* nothing to end */
      }
      toast.success("Password updated. Please sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (err) {
      const msg = errMsg(err);
      if (err.response?.status === 400 && /invalid or has expired/i.test(msg)) setStatus("invalid");
      else toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-white/10 bg-black/30 py-3 pl-11 pr-11 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-[#00f0ff]/60";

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

        {status === "checking" && (
          <div className="py-10 flex flex-col items-center gap-3 text-slate-400 text-sm">
            <Loader2 className="h-6 w-6 animate-spin text-[#00f0ff]" />
            Verifying your link...
          </div>
        )}

        {status === "invalid" && (
          <div className="text-center">
            <div className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-rose-400/10 border border-rose-400/30 flex items-center justify-center">
              <ShieldAlert className="h-6 w-6 text-rose-300" />
            </div>
            <h1 className="text-2xl font-bold text-white">Link not valid</h1>
            <p className="text-sm text-slate-400 mt-2">
              This reset link is invalid, has expired, or was already used. Request a new one to continue.
            </p>
            <Link
              to="/forgot-password"
              className="mt-6 block w-full rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#7b3fe4] py-3 text-sm font-semibold text-[#0a0a0f]"
            >
              Request a new link
            </Link>
            <Link to="/login" className="mt-4 inline-block text-sm text-[#00f0ff] hover:underline">
              Back to sign in
            </Link>
          </div>
        )}

        {status === "ready" && (
          <>
            <h1 className="text-2xl font-bold text-white">Choose a new password</h1>
            <p className="text-sm text-slate-400 mt-1.5 mb-6">You'll be signed out of all devices after this.</p>

            <form onSubmit={submit} className="space-y-4">
              <label className="block">
                <span className="block text-xs font-medium text-slate-300 mb-1.5">New password</span>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 cursor-pointer"
                    aria-label={show ? "Hide password" : "Show password"}
                  >
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="block text-xs font-medium text-slate-300 mb-1.5">Confirm new password</span>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                  <input
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </label>

              <ul className="space-y-1.5 text-xs">
                {[...RULES.map(([label, test]) => [label, test(password)]), ["Both passwords match", matches]].map(
                  ([label, ok]) => (
                    <li key={label} className={`flex items-center gap-2 ${ok ? "text-emerald-300" : "text-slate-500"}`}>
                      {ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                      {label}
                    </li>
                  )
                )}
              </ul>

              <button
                disabled={busy || !rulesOk || !matches}
                className="w-full rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#7b3fe4] py-3 text-sm font-semibold text-[#0a0a0f] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Update password
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}