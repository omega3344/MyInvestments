import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Building2,
  Landmark,
  Globe,
  Save,
} from 'lucide-react';

import {
  getInstitutions,
  createInstitution,
  updateInstitution,
  deleteInstitution,
} from '../services/api';

const TYPES = [
  { value: 'Broker', label: 'Corretora' },
  { value: 'Bank', label: 'Banco' },
  { value: 'Crowdfunding', label: 'Crowdfunding' },
  { value: 'Fund Manager', label: 'Gestora de fundos' },
  { value: 'Savings', label: 'Poupança' },
  { value: 'Other', label: 'Outro' },
];

const emptyForm = {
  name: '',
  type: 'Broker',
  country: 'Portugal',
  website: '',
  notes: '',
};

export default function Institutions({ token }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [modal, setModal] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    try {
      setLoading(true);
      setError('');
      const data = await getInstitutions(token);
      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [token]);

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setSuccess('');
    setModal(true);
  }

  function openEdit(item) {
    setEditing(item.id);
    setForm({
      name: item.name,
      type: item.type,
      country: item.country || '',
      website: item.website || '',
      notes: item.notes || '',
    });
    setError('');
    setSuccess('');
    setModal(true);
  }

  async function save(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError('');

      if (editing) {
        await updateInstitution(token, editing, form);
        setSuccess('Instituição atualizada com sucesso.');
      } else {
        await createInstitution(token, form);
        setSuccess('Instituição criada com sucesso.');
      }

      await load();
      setModal(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Pretendes eliminar a instituição ${item.name}?`))
      return;

    try {
      setError('');
      setSuccess('');
      await deleteInstitution(token, item.id);
      setSuccess('Instituição eliminada com sucesso.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = items.filter(
    (item) =>
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.type.toLowerCase().includes(search.toLowerCase()),
  );

  function label(type) {
    return TYPES.find((t) => t.value === type)?.label || type;
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Instituições</h2>
          <p className="text-slate-400 text-sm mt-1">
            Gere as tuas corretoras, bancos e plataformas.
          </p>
        </div>

        <button
          onClick={openNew}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-3 rounded-lg text-sm font-semibold"
        >
          <Plus size={18} />
          Adicionar instituição
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <p className="text-slate-400 text-sm">Total de instituições</p>
          <p className="text-3xl font-bold text-white mt-2">{items.length}</p>
        </div>

        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <p className="text-slate-400 text-sm">Tipos de instituição</p>
          <p className="text-3xl font-bold text-white mt-2">
            {new Set(items.map((item) => item.type)).size}
          </p>
        </div>
      </div>

      {error && !modal && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 p-4 rounded-lg">
          {success}
        </div>
      )}

      <div className="bg-[#111a2b] border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex flex-wrap justify-between gap-4">
          <div>
            <h3 className="font-semibold text-white">As minhas instituições</h3>
            <p className="text-slate-500 text-xs mt-1">
              {items.length} registo(s)
            </p>
          </div>

          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-3 text-slate-500"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar..."
              className="bg-[#080d18] border border-slate-700 rounded-lg pl-10 pr-4 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            A carregar instituições...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 size={38} className="mx-auto text-slate-600 mb-3" />
            <p className="text-white font-medium">
              {items.length === 0
                ? 'Ainda não tens instituições registadas'
                : 'Não foram encontrados resultados'}
            </p>
            <p className="text-slate-500 text-sm mt-2">
              Adiciona a tua primeira instituição financeira.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0c1423] text-slate-400">
                <tr>
                  <th className="p-4">Instituição</th>
                  <th className="p-4">Tipo</th>
                  <th className="p-4">País</th>
                  <th className="p-4">Website</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-slate-800 hover:bg-[#17243a]/50"
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="bg-blue-500/10 text-blue-400 p-2 rounded-lg">
                          <Landmark size={19} />
                        </div>
                        <span className="text-white font-medium">
                          {item.name}
                        </span>
                      </div>
                    </td>

                    <td className="p-4 text-slate-300">{label(item.type)}</td>

                    <td className="p-4 text-slate-400">
                      {item.country || '—'}
                    </td>

                    <td className="p-4">
                      {item.website ? (
                        <a
                          href={item.website}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-400 hover:underline flex items-center gap-2"
                        >
                          <Globe size={15} />
                          Visitar
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>

                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(item)}
                          title="Editar"
                          className="p-2 rounded-lg text-slate-400 hover:bg-blue-500/10 hover:text-blue-400"
                        >
                          <Pencil size={17} />
                        </button>

                        <button
                          onClick={() => remove(item)}
                          title="Eliminar"
                          className="p-2 rounded-lg text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={save}
            className="w-full max-w-lg bg-[#111a2b] border border-slate-700 rounded-2xl shadow-2xl"
          >
            <div className="flex items-center justify-between p-5 border-b border-slate-800">
              <h3 className="text-lg font-semibold text-white">
                {editing ? 'Editar instituição' : 'Nova instituição'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Nome *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      name: e.target.value,
                    })
                  }
                  placeholder="Ex.: DEGIRO"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Tipo *
                </label>
                <select
                  value={form.type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      type: e.target.value,
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                >
                  {TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  País
                </label>
                <input
                  value={form.country}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      country: e.target.value,
                    })
                  }
                  placeholder="Portugal"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Website
                </label>
                <input
                  type="url"
                  value={form.website}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      website: e.target.value,
                    })
                  }
                  placeholder="https://..."
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Observações
                </label>
                <textarea
                  rows="3"
                  value={form.notes}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      notes: e.target.value,
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              {error && <p className="text-red-400 text-sm">{error}</p>}
            </div>

            <div className="p-5 border-t border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModal(false)}
                className="px-4 py-2 text-slate-300 hover:bg-slate-800 rounded-lg"
              >
                Cancelar
              </button>
              <button
                disabled={saving}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-2 rounded-lg text-white font-semibold"
              >
                <Save size={17} />
                {saving ? 'A guardar...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
