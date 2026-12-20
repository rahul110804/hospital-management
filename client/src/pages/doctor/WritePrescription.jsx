import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Plus, Trash2, Loader2 } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import Field from "../../components/ui/Field";
import Select from "../../components/ui/Select";
import TextArea from "../../components/ui/TextArea";

const blank = () => ({ name: "", dosage: "", frequency: "", duration: "", notes: "" });

export default function WritePrescription() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const appointmentId = params.get("appointment") || "";

  const [patients, setPatients] = useState(null);
  const [patientId, setPatientId] = useState(params.get("patient") || "");
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [meds, setMeds] = useState([blank()]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get("/doctor/patients")
      .then((r) => setPatients(r.data.patients))
      .catch((e) => {
        toast.error(errMsg(e));
        setPatients([]);
      });
  }, []);

  const setMed = (i, key, value) => setMeds(meds.map((m, idx) => (idx === i ? { ...m, [key]: value } : m)));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/doctor/prescriptions", { patientId, appointmentId, diagnosis, notes, medicines: meds });
      toast.success("Prescription saved");
      navigate("/doctor/prescriptions");
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (!patients) return <Spinner />;

  return (
    <div className="max-w-3xl">
      <PageHeader title="Write prescription" subtitle="The patient sees it instantly in their account" />

      <form onSubmit={submit} className="space-y-4">
        <div className="glass p-5 grid sm:grid-cols-2 gap-4">
          <Select
            label="Patient"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            required
            options={[
              { value: "", label: "Select patient" },
              ...patients.map((p) => ({ value: p._id, label: p.name })),
            ]}
          />
          <Field
            label="Diagnosis"
            placeholder="e.g. Viral fever"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            required
          />
        </div>

        <div className="glass p-5 space-y-4">
          <h3 className="font-display font-semibold">Medicines</h3>

          {meds.map((m, i) => (
            <div key={i} className="rounded-xl border border-line bg-jet-3/40 p-4 grid sm:grid-cols-2 gap-3 relative">
              <Field className="sm:col-span-2" label={`Medicine ${i + 1}`} placeholder="Name and strength" value={m.name} onChange={(e) => setMed(i, "name", e.target.value)} required />
              <Field label="Dosage" placeholder="1 tablet" value={m.dosage} onChange={(e) => setMed(i, "dosage", e.target.value)} />
              <Field label="Frequency" list="freq" placeholder="1-0-1" value={m.frequency} onChange={(e) => setMed(i, "frequency", e.target.value)} />
              <Field label="Duration" placeholder="5 days" value={m.duration} onChange={(e) => setMed(i, "duration", e.target.value)} />
              <Field label="Notes" placeholder="After food" value={m.notes} onChange={(e) => setMed(i, "notes", e.target.value)} />
              {meds.length > 1 && (
                <button
                  type="button"
                  onClick={() => setMeds(meds.filter((_, idx) => idx !== i))}
                  className="absolute top-3 right-3 p-1.5 text-white/40 hover:text-rose-400"
                  title="Remove"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}

          <datalist id="freq">
            {["1-0-0", "0-0-1", "1-0-1", "1-1-1", "SOS"].map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>

          <button
            type="button"
            onClick={() => setMeds([...meds, blank()])}
            className="flex items-center gap-1.5 text-sm text-cyan-electric hover:underline"
          >
            <Plus size={16} /> Add medicine
          </button>
        </div>

        <div className="glass p-5">
          <TextArea label="Advice (optional)" placeholder="Rest, fluids, follow-up..." value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <button className="btn-primary w-full flex justify-center items-center gap-2" disabled={busy}>
          {busy && <Loader2 size={18} className="animate-spin" />} Save prescription
        </button>
      </form>
    </div>
  );
}