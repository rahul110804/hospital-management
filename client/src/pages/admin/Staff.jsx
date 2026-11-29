import CrudPage from "../../components/CrudPage";
import Badge from "../../components/ui/Badge";

const ROLES = ["Nurse", "Receptionist", "Pharmacist", "Lab Technician", "Accountant"];

export default function Staff() {
  return (
    <CrudPage
      title="Staff"
      subtitle="Manage nurses, reception, pharmacy and lab staff"
      singular="Staff"
      endpoint="/admin/staff"
      listKey="staff"
      searchOf={(s) => `${s.name} ${s.role} ${s.phone}`}
      columns={[
        { label: "Name", render: (s) => <span className="font-medium">{s.name}</span> },
        { label: "Role", render: (s) => s.role },
        { label: "Shift", render: (s) => <span className="capitalize">{s.shift}</span> },
        { label: "Phone", render: (s) => <span className="font-mono">{s.phone || "—"}</span> },
        { label: "Status", render: (s) => <Badge status={s.status} /> },
      ]}
      emptyForm={{ name: "", role: "Nurse", phone: "", shift: "morning" }}
      fromRow={(s) => ({ name: s.name, role: s.role, phone: s.phone, shift: s.shift, status: s.status })}
      fields={[
        { name: "name", label: "Full name", wide: true },
        { name: "role", label: "Role", options: ROLES },
        { name: "shift", label: "Shift", options: ["morning", "evening", "night"] },
        { name: "phone", label: "Phone", optional: true },
        { name: "status", label: "Status", options: ["active", "inactive"], editOnly: true },
      ]}
    />
  );
}