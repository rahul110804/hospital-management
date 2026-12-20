import { fmtDate } from "./format";

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function printPrescription(rx) {
  const w = window.open("", "_blank", "width=820,height=900");
  if (!w) return alert("Please allow pop-ups to download the prescription");

  const rows = rx.medicines
    .map(
      (m, i) =>
        `<tr><td>${i + 1}</td><td><b>${esc(m.name)}</b></td><td>${esc(m.dosage)}</td><td>${esc(
          m.frequency
        )}</td><td>${esc(m.duration)}</td><td>${esc(m.notes)}</td></tr>`
    )
    .join("");

  w.document.write(`<!doctype html><html><head><title>Prescription - ${esc(rx.patient?.user?.name)}</title>
<style>
  body{font-family:Inter,Arial,sans-serif;color:#111;margin:40px;font-size:14px}
  .top{display:flex;justify-content:space-between;border-bottom:3px solid #7b3fe4;padding-bottom:12px;margin-bottom:18px}
  h1{margin:0;font-size:22px;color:#7b3fe4}
  .muted{color:#666;font-size:12px}
  table{width:100%;border-collapse:collapse;margin-top:10px}
  th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:13px}
  th{background:#f3eefe}
  .sig{margin-top:70px;text-align:right}
</style></head><body>
  <div class="top">
    <div><h1>MediSync HMS</h1><div class="muted">Digital Prescription</div></div>
    <div style="text-align:right"><b>${esc(rx.doctor?.user?.name)}</b>
      <div class="muted">${esc(rx.doctor?.specialization)}</div>
      <div class="muted">${fmtDate(rx.createdAt)}</div></div>
  </div>
  <p><b>Patient:</b> ${esc(rx.patient?.user?.name)} <span class="muted">&nbsp;${esc(rx.patient?.age)} yrs, ${esc(rx.patient?.gender)}</span></p>
  <p><b>Diagnosis:</b> ${esc(rx.diagnosis)}</p>
  <table><thead><tr><th>#</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Notes</th></tr></thead>
  <tbody>${rows}</tbody></table>
  ${rx.notes ? `<p><b>Advice:</b> ${esc(rx.notes)}</p>` : ""}
  <div class="sig">______________________<br/>${esc(rx.doctor?.user?.name)}</div>
</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}