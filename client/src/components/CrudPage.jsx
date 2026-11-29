import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Plus, Search, Pencil, Trash2, Loader2 } from "lucide-react";
import api, { errMsg } from "../lib/api";
import Modal from "./ui/Modal";
import Field from "./ui/Field";
import Select from "./ui/Select";

export default function CrudPage({
  title, subtitle, singular, endpoint, listKey,
  columns, fields, emptyForm, fromRow, searchOf,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState(null); // { id, form }
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get(endpoint);
      setRows(data[listKey]);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [endpoint]);

  const shown = useMemo(
    () => rows.filter((r) => searchOf(r).toLowerCase().includes(q.toLowerCase())),
    [rows, q]
  );

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (modal.id) await api.put(`${endpoint}/${modal.id}`, modal.form);
      else await api.post(endpoint, modal.form);
      toast.success(`${singular} ${modal.id ? "updated" : "added"}`);
      setModal(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete this ${singular.toLowerCase()}? This cannot be undone.`)) return;
    try {
      await api.delete(`${endpoint}/${row._id}`);
      toast.success(`${singular} deleted`);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const visibleFields = fields.filter((f) => (modal?.id ? !f.createOnly : !f.editOnly));
  const setField = (name) => (e) =>
    setModal({ ...modal, form: { ...modal.form, [name]: e.target.value } });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold">{title}</h1>
          <p className="text-white/50 text-sm mt-1">{subtitle}</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search..."
              className="bg-jet-3/80 border border-line rounded-xl py-2.5 pl-9 pr-3 text-sm outline-none focus:border-cyan-electric w-52"
            />
          </div>
          <button
            className="btn-primary flex items-center gap-2"
            onClick={() => setModal({ id: null, form: emptyForm })}
          >
            <Plus size={18} /> Add {singular}
          </button>
        </div>
      </div>

      <div className="glass overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-line">
              {columns.map((c) => (
                <th key={c.label} className="px-5 py-4 font-medium">{c.label}</th>
              ))}
              <th className="px-5 py-4 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-16 text-center">
                  <Loader2 className="animate-spin inline text-cyan-electric" />
                </td>
              </tr>
            ) : shown.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-16 text-center text-white/40">
                  No {title.toLowerCase()} found
                </td>
              </tr>
            ) : (
              shown.map((row) => (
                <tr key={row._id} className="border-b border-line/60 last:border-0 hover:bg-jet-3/40 transition">
                  {columns.map((c) => (
                    <td key={c.label} className="px-5 py-4">{c.render(row)}</td>
                  ))}
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-1">
                      <button
                        title="Edit"
                        onClick={() => setModal({ id: row._id, form: fromRow(row) })}
                        className="p-2 rounded-lg text-white/50 hover:text-cyan-electric hover:bg-jet-3"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        title="Delete"
                        onClick={() => remove(row)}
                        className="p-2 rounded-lg text-white/50 hover:text-rose-400 hover:bg-jet-3"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <Modal title={`${modal.id ? "Edit" : "Add"} ${singular}`} onClose={() => setModal(null)}>
          <form onSubmit={save} className="grid grid-cols-2 gap-4">
            {visibleFields.map((f) => {
              const common = {
                key: f.name,
                label: f.label,
                value: modal.form[f.name] ?? "",
                onChange: setField(f.name),
                className: f.wide ? "col-span-2" : "",
              };
              return f.options ? (
                <Select {...common} options={f.options} />
              ) : (
                <Field {...common} type={f.type || "text"} required={!f.optional} />
              );
            })}
            <button className="btn-primary col-span-2 mt-2 flex justify-center items-center gap-2" disabled={busy}>
              {busy && <Loader2 size={18} className="animate-spin" />}
              {modal.id ? "Save changes" : `Add ${singular}`}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}