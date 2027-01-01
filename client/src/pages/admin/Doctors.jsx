import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Pencil, Plus, Stethoscope, Trash2, X, Building2, GitBranch } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";

const emptyForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  specialization: "",
  registrationNo: "",
  fees: 500,
  experience: 0,
  status: "active",
  organizationId: "",
  branchId: "",
};

const fromRow = (d) => ({
  name: d.user?.name || d.name || "",
  email: d.user?.email || d.email || "",
  password: "",
  phone: d.phone || "",
  specialization: d.specialization || "",
  registrationNo: d.registrationNo || "",
  fees: d.fees ?? 500,
  experience: d.experience ?? 0,
  status: d.status || "active",
  organizationId: d.organizationId || "",
  branchId: d.branchId || "",
});

const fields = [
  { name: "name", label: "Full name", type: "text", required: true },
  { name: "email", label: "Email address", type: "email", required: true, createOnly: true },
  { name: "password", label: "Password (min 10 chars)", type: "password", required: true, createOnly: true },
  { name: "phone", label: "Phone number", type: "text", optional: true },
  { name: "specialization", label: "Specialization", type: "text", required: true },
  { name: "registrationNo", label: "Medical registration no.", type: "text", optional: true },
  { name: "fees", label: "Consultation fee (INR)", type: "number", required: true },
  { name: "experience", label: "Experience (years)", type: "number", required: true },
];

export default function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [orgs, setOrgs] = useState([]);
  const [branches, setBranches] = useState([]);
  const [modalBranches, setModalBranches] = useState([]);

  const loadDoctors = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/admin/doctors");
      setDoctors(data.doctors || []);
    } catch (err) {
      toast.error(errMsg(err, "Failed to load doctors"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDoctors();
  }, []);

  // Load organizations for the modal selectors.
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/admin/organizations");
        setOrgs(data.organizations || []);
      } catch {
        setOrgs([]);
      }
    })();
  }, []);

  // Load branches whenever the selected org changes in the modal.
  useEffect(() => {
    const orgId = form.organizationId;
    if (!orgId) { setModalBranches([]); return; }
    (async () => {
      try {
        const { data } = await api.get("/admin/branches", { params: { organizationId: orgId } });
        setModalBranches(data.branches || []);
      } catch {
        setModalBranches([]);
      }
    })();
  }, [form.organizationId]);

  const orgName = (id) => orgs.find((o) => o.id === id)?.name || (doctors.find((d) => d.organizationId === id)?.organizationName) || "—";
  const branchName = (id) => modalBranches.find((b) => b.id === id)?.name || branches.find((b) => b.id === id)?.name || "—";

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (doc) => {
    setEditingId(doc.id);
    setForm(fromRow(doc));
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.organizationId) { toast.error("Organization is required"); setSaving(false); return; }
      if (editingId) {
        const { email, password, ...updatePayload } = payload;
        const { data } = await api.put(`/admin/doctors/${editingId}`, updatePayload);
        setDoctors((prev) => prev.map((item) => (item.id === editingId ? data.doctor : item)));
        toast.success("Doctor updated");
      } else {
        const { data } = await api.post("/admin/doctors", payload);
        setDoctors((prev) => [data.doctor, ...prev]);
        toast.success("Doctor created");
      }
      closeModal();
    } catch (err) {
      toast.error(errMsg(err, "Failed to save doctor"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (doc) => {
    try {
      await api.delete(`/admin/doctors/${doc.id}`);
      setDoctors((prev) => prev.filter((item) => item.id !== doc.id));
      toast.success("Doctor removed");
    } catch (err) {
      toast.error(errMsg(err, "Failed to remove doctor"));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="Doctors" subtitle="Manage specialists, registration numbers, consultation fees, and status" />
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#7b3fe4] px-4 py-2.5 text-sm font-semibold text-[#0a0a0f] hover:opacity-95 transition cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Doctor</span>
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Spinner />
        </div>
      ) : doctors.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#11111a] p-10 text-center text-slate-400">
          <Stethoscope className="h-8 w-8 mx-auto mb-2 text-[#00f0ff]" />
          <p className="text-sm">No doctors registered yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#11111a]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs font-mono uppercase text-slate-400 bg-white/[0.02]">
                <th className="py-3 px-4">Doctor</th>
                <th className="py-3 px-4">Specialization</th>
                <th className="py-3 px-4">Organization / Branch</th>
                <th className="py-3 px-4">Reg. No.</th>
                <th className="py-3 px-4">Exp.</th>
                <th className="py-3 px-4">Fee</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {doctors.map((doc) => (
                <tr key={doc.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 px-4">
                    <div className="font-medium text-white">{doc.user?.name || doc.name || "—"}</div>
                    <div className="text-xs text-slate-400">{doc.user?.email || doc.email || ""}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-200">{doc.specialization}</td>
                  <td className="py-3 px-4">
                    <div className="flex flex-col gap-1">
                      <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-[#7b3fe4]/15 text-[#a77bff] border border-[#7b3fe4]/30">
                        <Building2 className="h-3 w-3" /> {doc.organizationName || orgName(doc.organizationId) || "—"}
                      </span>
                      {doc.branchId && (
                        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/30">
                          <GitBranch className="h-3 w-3" /> {doc.branchName || "—"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-400">{doc.registrationNo || "—"}</td>
                  <td className="py-3 px-4 text-slate-300">{doc.experience ?? 0} yrs</td>
                  <td className="py-3 px-4 font-mono text-xs text-[#00f0ff]">₹{doc.fees ?? 0}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block text-xs font-mono px-2.5 py-0.5 rounded-full border ${doc.status === "active"
                          ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                          : "bg-slate-500/10 text-slate-400 border-slate-500/30"
                        }`}
                    >
                      {doc.status || "active"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(doc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10 mr-2 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#11111a] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-white">{editingId ? "Edit Doctor" : "Add New Doctor"}</h2>
              <button type="button" onClick={closeModal} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {fields
                .filter((f) => !(editingId && f.createOnly))
                .map((f) => (
                  <div key={f.name}>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      {f.label}
                      {f.optional && <span className="text-slate-500 ml-1">(optional)</span>}
                    </label>
                    <input
                      type={f.type}
                      required={Boolean(f.required && !f.optional)}
                      value={form[f.name] ?? ""}
                      onChange={(e) => setForm((prev) => ({ ...prev, [f.name]: e.target.value }))}
                      className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#00f0ff]"
                    />
                  </div>
                ))}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Organization <span className="text-slate-500">(required)</span></label>
                <select
                  value={form.organizationId}
                  onChange={(e) => setForm((prev) => ({ ...prev, organizationId: e.target.value, branchId: "" }))}
                  required
                  className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#00f0ff]"
                >
                  <option value="">Select organization</option>
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Branch <span className="text-slate-500">(optional)</span></label>
                <select
                  value={form.branchId}
                  onChange={(e) => setForm((prev) => ({ ...prev, branchId: e.target.value }))}
                  disabled={!form.organizationId}
                  className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#00f0ff] disabled:opacity-50"
                >
                  <option value="">All branches / none</option>
                  {modalBranches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                  ))}
                </select>
              </div>

              {editingId && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full rounded-xl border border-white/10 bg-[#0a0a0f] px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#00f0ff]"
                  >
                    <option value="active">active</option>
                    <option value="inactive">inactive</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-gradient-to-r from-[#00f0ff] to-[#7b3fe4] px-4 py-2 text-sm font-semibold text-[#0a0a0f] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Doctor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
