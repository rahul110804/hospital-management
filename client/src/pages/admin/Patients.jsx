import CrudPage from "../../components/CrudPage";

const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function Patients() {
  return (
    <CrudPage
      title="Patients"
      subtitle="Register and manage patient records"
      singular="Patient"
      endpoint="/admin/patients"
      listKey="patients"
      searchOf={(p) => `${p.user?.name} ${p.user?.email} ${p.phone}`}
      columns={[
        {
          label: "Patient",
          render: (p) => (
            <div>
              <p className="font-medium">{p.user?.name}</p>
              <p className="text-xs text-white/40">{p.user?.email}</p>
            </div>
          ),
        },
        { label: "Age / Gender", render: (p) => <span className="capitalize">{p.age} / {p.gender}</span> },
        { label: "Blood", render: (p) => <span className="font-mono text-amethyst-soft">{p.bloodGroup || "—"}</span> },
        { label: "Phone", render: (p) => <span className="font-mono">{p.phone || "—"}</span> },
        { label: "Address", render: (p) => p.address || "—" },
      ]}
      emptyForm={{ name: "", email: "", password: "", age: "", gender: "male", bloodGroup: "O+", phone: "", address: "" }}
      fromRow={(p) => ({
        name: p.user?.name,
        age: p.age,
        gender: p.gender,
        bloodGroup: p.bloodGroup || "O+",
        phone: p.phone,
        address: p.address,
      })}
      fields={[
        { name: "name", label: "Full name", wide: true },
        { name: "email", label: "Email", type: "email", createOnly: true },
        { name: "password", label: "Password", type: "password", createOnly: true },
        { name: "age", label: "Age", type: "number" },
        { name: "gender", label: "Gender", options: ["male", "female", "other"] },
        { name: "bloodGroup", label: "Blood group", options: BLOOD },
        { name: "phone", label: "Phone", optional: true },
        { name: "address", label: "Address", optional: true, wide: true },
      ]}
    />
  );
}