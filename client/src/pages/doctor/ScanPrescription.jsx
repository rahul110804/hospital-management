import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Camera, Check, Loader2, Plus, Trash2, X, Upload } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import PageHeader from "../../components/ui/PageHeader";
import Field from "../../components/ui/Field";
import TextArea from "../../components/ui/TextArea";
import Spinner from "../../components/ui/Spinner";

const blankMed = () => ({
  id: "",
  name: "",
  dosage: "",
  frequency: "",
  duration: "",
  notes: "",
  ocrConfidence: null,
  needsReview: true,
  userConfirmed: false,
  editedByUser: false,
  originalName: null,
});

export default function ScanPrescription() {
  const navigate = useNavigate();
  const fileInput = useRef(null);

  const [patients, setPatients] = useState(null);
  const [patientId, setPatientId] = useState("");
  const [stage, setStage] = useState("upload"); // upload | review | verifying | done
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  // Review state
  const [scanId, setScanId] = useState("");
  const [prescriptionId, setPrescriptionId] = useState("");
  const [patientNameActual, setPatientNameActual] = useState("");
  const [patientNameAi, setPatientNameAi] = useState("");
  const [patientNameConfirmed, setPatientNameConfirmed] = useState(false);
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [meds, setMeds] = useState([]);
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

  const handleFile = (f) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) {
      toast.error("Only JPEG, PNG or WEBP images are allowed.");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      toast.error("Image must be under 8 MB.");
      return;
    }
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const upload = async () => {
    if (!patientId) {
      toast.error("Please select a patient first.");
      return;
    }
    if (!file) {
      toast.error("Please choose a prescription image.");
      return;
    }

    setBusy(true);
    const form = new FormData();
    form.append("image", file);
    form.append("patientId", patientId);

    try {
      const res = await api.post("/doctor/scan", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const { scan, prescriptionId: pid } = res.data;
      setScanId(scan.id);
      setPrescriptionId(pid);
      setPatientNameActual(scan.patientName || "");
      setPatientNameAi(scan.aiReading?.patient_name || "");
      setDiagnosis(scan.aiReading?.diagnosis || "");
      setNotes("");

      const reviewMeds = scan.items.map((i) => blankMed());
      reviewMeds.forEach((m, idx) => {
        const src = scan.items[idx];
        m.id = src.id;
        m.name = src.name;
        m.dosage = src.dosage;
        m.frequency = src.frequency;
        m.duration = src.duration;
        m.notes = src.notes;
        m.ocrConfidence = src.ocrConfidence;
        m.needsReview = src.needsReview;
        m.userConfirmed = src.userConfirmed;
        m.originalName = src.originalName ?? null;
      });
      setMeds(reviewMeds);
      setStage("review");
      toast.success("Prescription read by AI. Review every uncertain line before verifying.");
    } catch (err) {
      toast.error(errMsg(err, "Scan failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const setMed = (i, key, value) =>
    setMeds(meds.map((m, idx) => (idx === i ? { ...m, [key]: value } : m)));

  const toggleConfirm = (i) => {
    const next = [...meds];
    next[i].userConfirmed = !next[i].userConfirmed;
    setMeds(next);
  };

  const allRequiredConfirmed = meds.every((m) => !m.needsReview || m.userConfirmed);

  const submitReview = async () => {
    if (!patientNameConfirmed) {
      toast.error("Please confirm the patient name before verifying.");
      return;
    }
    if (!allRequiredConfirmed) {
      const unconfirmed = meds.filter((m) => m.needsReview && !m.userConfirmed).length;
      toast.error(`Please confirm the ${unconfirmed} uncertain line(s) before verifying.`);
      return;
    }

    setBusy(true);
    try {
      await api.post("/doctor/scan/" + scanId + "/review", {
        scanId,
        patientNameConfirmed: true,
        medicines: meds.map((m) => ({
          id: m.id,
          name: m.name,
          dosage: m.dosage,
          frequency: m.frequency,
          duration: m.duration,
          notes: m.notes,
          ocrConfidence: m.ocrConfidence,
          needsReview: m.needsReview,
          userConfirmed: m.userConfirmed,
          editedByUser: m.editedByUser,
        })),
        diagnosis: diagnosis.trim() || "To be reviewed",
        notes: notes.trim(),
      });
      toast.success("Prescription verified and shared with the patient.");
      setStage("done");
    } catch (err) {
      toast.error(errMsg(err, "Review failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  if (stage === "upload") {
    if (!patients) return <Spinner />;

    return (
      <div className="max-w-3xl">
        <PageHeader title="Scan & verify prescription" subtitle="Photograph a handwritten prescription, review the AI reading line-by-line, then verify." />

        <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
          <div className="glass p-5 grid sm:grid-cols-2 gap-4">
            <Select
              label="Patient"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              required
              options={[
                { value: "", label: "Select patient" },
                ...patients.map((p) => ({ value: p._id || p.id, label: p.name })),
              ]}
            />
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={!patientId || busy}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                <Upload size={18} /> Choose image
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>
          </div>

          {previewUrl && (
            <div className="glass p-4 rounded-xl border border-line relative">
              <img src={previewUrl} alt="Prescription" className="w-full h-48 object-cover rounded-lg border border-line/60" />
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPreviewUrl(null);
                  if (fileInput.current) fileInput.current.value = "";
                }}
                className="absolute top-2 right-2 p-1.5 text-white/40 hover:text-rose-400"
                title="Remove"
              >
                <X size={18} />
              </button>
            </div>
          )}

          <div className="glass p-4 text-xs text-white/40">
            <p>• Only JPEG, PNG or WEBP (max 8 MB).</p>
            <p>• The image is sent to Cloudflare AI for reading — never stored on disk.</p>
            <p>• Nothing reaches the patient until you confirm every uncertain line.</p>
          </div>

          <button
            type="button"
            onClick={upload}
            disabled={busy || !patientId || !file}
            className="btn-primary w-full flex justify-center items-center gap-2"
          >
            {busy && <Loader2 size={18} className="animate-spin" />} Read prescription with AI
          </button>
        </form>
      </div>
    );
  }

  if (stage === "review") {
    return (
      <div className="max-w-4xl">
        <PageHeader title="Review AI reading" subtitle="Confirm the patient name and tick every uncertain line before verifying." />

        <div className="glass p-5 space-y-4">
          <div className="rounded-xl border border-line p-4">
            <h3 className="font-display font-semibold mb-3">Patient name</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-white/40">AI read</p>
                <p className="font-mono text-amethyst-soft">{patientNameAi || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-white/40">Actual patient</p>
                <p className="font-mono text-cyan-electric">{patientNameActual}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input
                id="nameConfirm"
                type="checkbox"
                checked={patientNameConfirmed}
                onChange={(e) => setPatientNameConfirmed(e.target.checked)}
                className="w-4 h-4 rounded border-line text-cyan-electric focus:ring-cyan-electric"
              />
              <label htmlFor="nameConfirm" className="text-sm text-white/80">
                I confirm the patient name matches
              </label>
            </div>
          </div>

          <div>
            <h3 className="font-display font-semibold mb-3">Diagnosis</h3>
            <Field
              label="Diagnosis"
              placeholder="e.g. Viral fever"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
            />
          </div>

          <h3 className="font-display font-semibold mb-3">Medicines — confirm each uncertain line</h3>
          <div className="rounded-xl border border-line overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-white/40 text-xs uppercase border-b border-line">
                  <th className="px-4 py-3">Confirm</th>
                  <th className="px-4 py-3">Medicine</th>
                  <th className="px-4 py-3">Dosage</th>
                  <th className="px-4 py-3">Frequency</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3 text-right">Confidence</th>
                </tr>
              </thead>
              <tbody>
                {meds.map((m, i) => (
                  <tr key={m.id || i} className={`border-b border-line/60 last:border-0 ${m.needsReview && !m.userConfirmed ? "bg-rose-950/20" : ""}`}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={m.userConfirmed}
                        onChange={() => toggleConfirm(i)}
                        disabled={!m.needsReview}
                        className={`w-4 h-4 rounded border-line ${m.needsReview ? "text-cyan-electric" : "text-white/30"} focus:ring-cyan-electric`}
                      />
                      {m.needsReview && !m.userConfirmed && (
                        <span className="text-xs text-rose-400 ml-1">Confirm</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Field
                        label=""
                        value={m.name}
                        onChange={(e) => setMed(i, "name", e.target.value)}
                        className="bg-transparent border-0 pl-0 focus:ring-0"
                      />
                      {m.editedByUser && <span className="text-xs text-amethyst-soft ml-1">edited</span>}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Field
                        label=""
                        value={m.dosage}
                        onChange={(e) => setMed(i, "dosage", e.target.value)}
                        className="bg-transparent border-0 pl-0 focus:ring-0"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Field
                        label=""
                        value={m.frequency}
                        onChange={(e) => setMed(i, "frequency", e.target.value)}
                        className="bg-transparent border-0 pl-0 focus:ring-0"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Field
                        label=""
                        value={m.duration}
                        onChange={(e) => setMed(i, "duration", e.target.value)}
                        className="bg-transparent border-0 pl-0 focus:ring-0"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Field
                        label=""
                        value={m.notes}
                        onChange={(e) => setMed(i, "notes", e.target.value)}
                        className="bg-transparent border-0 pl-0 focus:ring-0"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-right text-white/50">
                      {m.ocrConfidence != null ? (m.ocrConfidence * 100).toFixed(0) + "%" : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meds.some((m) => m.needsReview && !m.userConfirmed) && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3">
              <p className="text-xs text-rose-300">
                Highlighted rows are low-confidence AI reads. You must tick "Confirm" on each before verifying.
              </p>
            </div>
          )}

          <div className="glass p-4">
            <h3 className="font-display font-semibold mb-3">Advice (optional)</h3>
            <TextArea label="Advice" placeholder="Rest, fluids, follow-up..." value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStage("upload")}
              className="flex-1 flex items-center justify-center gap-2 text-sm text-white/50 hover:text-white"
            >
              <X size={16} /> Rescan
            </button>
            <button
              type="button"
              onClick={submitReview}
              disabled={busy || !patientNameConfirmed || !allRequiredConfirmed}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={18} className="animate-spin" />}
              {!busy ? <Check size={18} /> : null} Verify & share with patient
            </button>
          </div>
        </div>
      </div>
    );
  }

  // done
  return (
    <div className="max-w-lg grid place-items-center min-h-[60vh]">
      <div className="glass p-10 text-center">
        <Check size={48} className="text-cyan-electric mb-4" />
        <h2 className="text-2xl font-bold mb-2">Prescription verified</h2>
        <p className="text-white/50 text-sm mb-6">
          The scanned prescription is now verified and visible to the patient in their account.
        </p>
        <button
          onClick={() => navigate("/doctor/prescriptions")}
          className="btn-primary flex items-center justify-center gap-2"
        >
          <Plus size={18} /> Scan another
        </button>
      </div>
    </div>
  );
}

function Select({ label, options, value, onChange, required }) {
  return (
    <label className="block">
      {label && <span className="block text-xs text-white/50 mb-1.5">{label}</span>}
      <select
        value={value}
        onChange={onChange}
        required={required}
        className="w-full bg-jet-3/80 border border-line rounded-xl py-3 px-4 text-sm outline-none transition
                   focus:border-cyan-electric focus:shadow-[0_0_0_3px_rgba(0,240,255,.15)]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
