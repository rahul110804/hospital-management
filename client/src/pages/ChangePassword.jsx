import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, Lock, CheckCircle, AlertCircle } from "lucide-react";

export default function ChangePassword() {
  const { changePassword, user } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [status, setStatus] = useState("idle"); // idle, loading, success, error
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState({});

  // Reset form state on mount to prevent page persistence issues
  useEffect(() => {
    setFormData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setStatus("idle");
    setMessage("");
    setErrors({});
  }, []);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.currentPassword) newErrors.currentPassword = "Current password is required";
    if (!formData.newPassword) newErrors.newPassword = "New password is required";
    else if (formData.newPassword.length < 8) newErrors.newPassword = "Password must be at least 8 characters";
    else if (!/[A-Z]/.test(formData.newPassword)) newErrors.newPassword = "Password must contain at least one uppercase letter";
    else if (!/[a-z]/.test(formData.newPassword)) newErrors.newPassword = "Password must contain at least one lowercase letter";
    else if (!/[0-9]/.test(formData.newPassword)) newErrors.newPassword = "Password must contain at least one number";
    else if (!/[^A-Za-z0-9]/.test(formData.newPassword)) newErrors.newPassword = "Password must contain at least one special character";
    if (formData.newPassword !== formData.confirmPassword) newErrors.confirmPassword = "Passwords do not match";
    if (formData.currentPassword === formData.newPassword) newErrors.newPassword = "New password must be different from current password";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setStatus("loading");
    setMessage("");
    try {
      await changePassword(formData.currentPassword, formData.newPassword);
      setStatus("success");
      setMessage("Password changed successfully! You will be logged out from all devices.");
      setFormData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setTimeout(() => navigate("/login"), 3000);
    } catch (err) {
      setStatus("error");
      setMessage(err.response?.data?.message || "Failed to change password. Please try again.");
    }
  };

  const PasswordInput = ({ name, label, value, onChange, show, toggleShow, error, disabled }) => (
    <div className="space-y-1">
      <label className="block text-sm font-medium text-white/70">{label}</label>
      <div className="relative">
        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/30" />
        <input
          type={show ? "text" : "password"}
          name={name}
          value={value}
          onChange={onChange}
          disabled={disabled}
          onBlur={() => error && validateForm()}
          className="w-full pl-10 pr-12 py-3 bg-dark-card border border-white/10 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-electric/50 focus:border-transparent disabled:opacity-50"
          placeholder={label}
        />
        <button
          type="button"
          onClick={toggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-dark-deep">
      <div className="w-full max-w-md glass p-8">
        <div className="text-center mb-8">
          <Lock className="w-16 h-16 mx-auto text-cyan-electric mb-4" />
          <h1 className="font-display text-2xl font-bold">Change Password</h1>
          <p className="text-white/50 mt-2">Update your password securely</p>
        </div>

        {status === "success" && (
          <div className="flex items-center justify-center gap-3 p-4 bg-green-500/10 border border-green-500/20 rounded-lg mb-6 animate-fade-in">
            <CheckCircle className="w-6 h-6 text-green-400 flex-shrink-0" />
            <p className="text-green-300">{message}</p>
          </div>
        )}

        {status === "error" && (
          <div className="flex items-center justify-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-lg mb-6 animate-fade-in">
            <AlertCircle className="w-6 h-6 text-red-400 flex-shrink-0" />
            <p className="text-red-300">{message}</p>
          </div>
        )}

        {status !== "success" && (
          <form onSubmit={handleSubmit} className="space-y-5">
            <PasswordInput
              name="currentPassword"
              label="Current Password"
              value={formData.currentPassword}
              onChange={handleChange}
              show={showCurrent}
              toggleShow={() => setShowCurrent(!showCurrent)}
              error={errors.currentPassword}
              disabled={status === "loading"}
            />

            <PasswordInput
              name="newPassword"
              label="New Password"
              value={formData.newPassword}
              onChange={handleChange}
              show={showNew}
              toggleShow={() => setShowNew(!showNew)}
              error={errors.newPassword}
              disabled={status === "loading"}
            />

            <PasswordInput
              name="confirmPassword"
              label="Confirm New Password"
              value={formData.confirmPassword}
              onChange={handleChange}
              show={showConfirm}
              toggleShow={() => setShowConfirm(!showConfirm)}
              error={errors.confirmPassword}
              disabled={status === "loading"}
            />

            <div className="text-sm text-white/40 space-y-1 pt-2">
              <p>Password requirements:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>At least 8 characters</li>
                <li>One uppercase letter</li>
                <li>One lowercase letter</li>
                <li>One number</li>
                <li>One special character</li>
              </ul>
            </div>

            <button
              type="submit"
              disabled={status === "loading"}
              className="w-full btn-primary py-3 disabled:opacity-50"
            >
              {status === "loading" ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Changing Password...
                </>
              ) : (
                "Change Password"
              )}
            </button>
          </form>
        )}

        <button
          onClick={() => navigate("/")}
          className="w-full btn-ghost py-3 mt-4"
        >
          Back to Dashboard
        </button>
      </div>
    </div>
  );
}