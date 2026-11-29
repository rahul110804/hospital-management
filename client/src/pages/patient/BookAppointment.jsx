import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Search, Loader2 } from "lucide-react";
import api, { errMsg } from "../../lib/api";
import { inr, initials, todayISO } from "../../lib/format";
import PageHeader from "../../components/ui/PageHeader";
import Spinner from "../../components/ui/Spinner";
import Modal from "../../components/ui/Modal";
import Field from "../../components/ui/Field";

export default function BookAppointment() {
  const navigate = useNavigate();
  const [doctors, setDoctors] = useState(null);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState(null);
  const [date, setDate] = useState(todayISO());
  const [slots, setSlots] = useState([]);
  const [slot, setSlot] = useState("");
  const [reason, setReason] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api
      .get("/patient/doctors")
      .then((r) => setDoctors(r.data.doctors))
      .catch((e) => {
        toast.error(errMsg(e));
        setDoctors([]);
      });
  }, []);

  useEffect(() => {
    if (!pick || !date) return;
    setSlot("");
    setLoadingSlots(true);
    api
      .get(`/patient/doctors/${pick._id}/slots`, { params: { date } })
      .then((r) => setSlots(r.data.slots))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoadingSlots(false));
  }, [pick, date, tick]);

  const open = (d) => {
    setPick(d);
    setDate(todayISO());
    setReason("");
    setSlots([]);
  };

  const confirm = async (e) => {
    e.preventDefault();
    if (!slot) return toast.error("Pick a time slot");
    setBusy(true);
    try {
      await api.post("/patient/appointments", { doctorId: pick._id, date, slot, reason });
      toast.success("Appointment booked!");
      navigate("/patient/appointments");
    } catch (err) {
      toast.error(errMsg(err));
      setTick((t) => t + 1);
    } finally {
      setBusy(false);
    }
  };

  if (!doctors) return <Spinner />;
  const shown = doctors.filter((d) =>
    `${d.user?.name} ${d.specialization}`.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div>
      <PageHeader title="Book appointment" subtitle="Choose a doctor, then pick a date and time">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search doctor or specialty..."
            className="bg-jet-3/80 border border-line rounded-xl py-2.5 pl-9 pr-3 text-sm outline-none focus:border-cyan-electric w-64"
          />
        </div>
      </PageHeader>

      {shown.length === 0 ? (
        <div className="glass py-16 text-center text-white/40">No doctors found</div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {shown.map((d) => (
            <div key={d._id} className="glass p-5 hover:shadow-[0_0_24px_rgba(123,63,228,.25)] transition">
              <div className="flex items-center gap-4">
                <div className="size-14 rounded-2xl grid place-items-center font-display font-bold text-jet bg-gradient-to-br from-cyan-electric to-amethyst-soft">
                  {initials(d.user?.name)}
                </div>
                <div>
                  <p className="font-medium">{d.user?.name}</p>
                  <p className="text-sm text-amethyst-soft">{d.specialization}</p>
                </div>
              </div>
              <div className="flex justify-between mt-5 text-sm">
                <span className="text-white/50">
                  Experience <span className="font-mono text-white">{d.experience} yrs</span>
                </span>
                <span className="font-mono text-cyan-electric">{inr(d.fees)}</span>
              </div>
              <button className="btn-primary w-full mt-4" onClick={() => open(d)}>
                Book appointment
              </button>
            </div>
          ))}
        </div>
      )}

      {pick && (
        <Modal wide title={`Book ${pick.user?.name}`} onClose={() => setPick(null)}>
          <form onSubmit={confirm} className="space-y-5">
            <div className="flex justify-between text-sm">
              <span className="text-amethyst-soft">{pick.specialization}</span>
              <span className="font-mono text-cyan-electric">Fees {inr(pick.fees)}</span>
            </div>

            <Field
              label="Date"
              type="date"
              min={todayISO()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />

            <div>
              <p className="text-xs text-white/50 mb-2 flex items-center gap-2">
                Available slots {loadingSlots && <Loader2 size={14} className="animate-spin" />}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {slots.map((s) => (
                  <button
                    key={s.time}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setSlot(s.time)}
                    className={`py-2 rounded-xl text-xs font-mono border transition ${
                      slot === s.time
                        ? "bg-gradient-to-r from-cyan-electric to-amethyst-soft text-jet border-transparent"
                        : s.available
                        ? "border-line text-white/80 hover:border-cyan-electric"
                        : "border-line text-white/20 line-through cursor-not-allowed"
                    }`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            </div>

            <Field
              label="Reason for visit (optional)"
              placeholder="e.g. fever since 2 days"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />

            <button className="btn-primary w-full flex justify-center items-center gap-2" disabled={busy || !slot}>
              {busy && <Loader2 size={18} className="animate-spin" />} Confirm booking
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}