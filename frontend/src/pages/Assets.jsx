import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  BriefcaseBusiness,
  RefreshCw,
} from 'lucide-react';

import {
  getAssets,
  createAsset,
  updateAsset,
  deleteAsset,
} from '../services/api';

const TYPES = [
  ['ETF', 'ETF'],
  ['Stock', 'Ações'],
  ['Fund', 'Fundos'],
  ['Bond', 'Obrigações'],
  ['Savings', 'Poupança'],
  ['Crowdfunding', 'Crowdfunding'],
  ['P2P', 'P2P'],
  ['Crypto', 'Criptomoedas'],
  ['Other', 'Outros'],
];

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'Other'];

const emptyForm = {
  name: '',
  symbol: '',
  isin: '',
  type: 'ETF',
  currency: 'EUR',
  exchange: '',
  country: '',
  quote_source: 'manual',
  website: '',
  notes: '',
};

export default function Assets({ token }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [modal, setModal] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    try {
      setLoading(true);
      setError('');
      const data = await getAssets(token, search, filter);
      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [token, search, filter]);

  function openNew() {
    setEditing(null);
    setForm({ ...emptyForm });
    setError('');
    setModal(true);
  }

  function openEdit(item) {
    setEditing(item.id);
    setForm({
      name: item.name,
      symbol: item.symbol || '',
      isin: item.isin || '',
      type: item.type,
      currency: item.currency,
      exchange: item.exchange || '',
      country: item.country || '',
      quote_source: item.quote_source || 'manual',
      website: item.website || '',
      notes: item.notes || '',
    });
    setError('');
    setModal(true);
  }

  async function save(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError('');

      if (editing) {
        await updateAsset(token, editing, form);
        setSuccess('Ativo atualizado com sucesso.');
      } else {
        await createAsset(token, form);
        setSuccess('Ativo criado com sucesso.');
      }

      setModal(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`Eliminar o ativo ${item.name}?`)) return;

    try {
      setError('');
      await deleteAsset(token, item.id);
      setSuccess('Ativo eliminado com sucesso.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const label = (value) =>
    TYPES.find((type) => type[0] === value)?.[1] || value;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Ativos</h2>
          <p className="text-slate-400 text-sm mt-1">
            Catálogo dos teus instrumentos financeiros.
          </p>
        </div>

        <button
          onClick={openNew}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-3 rounded-lg text-sm font-semibold"
        >
          <Plus size={18} /> Adicionar ativo
        </button>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <p className="text-slate-400 text-sm">Total de ativos</p>
          <p className="text-3xl font-bold text-white mt-2">{items.length}</p>
        </div>

        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <p className="text-slate-400 text-sm">Tipos de ativos</p>
          <p className="text-3xl font-bold text-white mt-2">
            {new Set(items.map((item) => item.type)).size}
          </p>
        </div>

        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <p className="text-slate-400 text-sm">Moedas utilizadas</p>
          <p className="text-3xl font-bold text-white mt-2">
            {new Set(items.map((item) => item.currency)).size}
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
        <div className="p-5 border-b border-slate-800 flex flex-wrap gap-3 justify-between">
          <div>
            <h3 className="font-semibold text-white">Catálogo de ativos</h3>
            <p className="text-slate-500 text-xs mt-1">
              Pesquisa por nome, símbolo ou ISIN
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-3 text-slate-500"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar ativo..."
                className="bg-[#080d18] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white outline-none focus:border-blue-500 w-52"
              />
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value="">Todos os tipos</option>
              {TYPES.map((type) => (
                <option key={type[0]} value={type[0]}>
                  {type[1]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="animate-spin inline mr-2" size={17} />A
            carregar ativos...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <BriefcaseBusiness
              size={40}
              className="mx-auto text-slate-600 mb-3"
            />
            <p className="text-white font-medium">
              {search || filter
                ? 'Não foram encontrados ativos'
                : 'Ainda não tens ativos registados'}
            </p>
            <p className="text-slate-500 text-sm mt-2">
              Adiciona o teu primeiro ETF, ação ou outro investimento.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0c1423] text-slate-400">
                <tr>
                  <th className="p-4">Ativo</th>
                  <th className="p-4">Tipo</th>
                  <th className="p-4">ISIN</th>
                  <th className="p-4">Bolsa</th>
                  <th className="p-4">Moeda</th>
                  <th className="p-4">Cotação</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-slate-800 hover:bg-[#17243a]/50"
                  >
                    <td className="p-4">
                      <div className="font-medium text-white">{item.name}</div>
                      <div className="text-slate-500 text-xs mt-1">
                        {item.symbol || 'Sem símbolo'}
                      </div>
                    </td>
                    <td className="p-4 text-slate-300">{label(item.type)}</td>
                    <td className="p-4 text-slate-400">{item.isin || '—'}</td>
                    <td className="p-4 text-slate-400">
                      {item.exchange || '—'}
                    </td>
                    <td className="p-4 text-slate-300">{item.currency}</td>
                    <td className="p-4">
                      <span className="text-xs text-slate-300">
                        {item.quote_source === 'crawler'
                          ? 'Automática'
                          : 'Manual'}
                      </span>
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
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={save}
            className="w-full max-w-2xl bg-[#111a2b] border border-slate-700 rounded-2xl shadow-2xl my-6"
          >
            <div className="flex items-center justify-between p-5 border-b border-slate-800">
              <h3 className="text-lg font-semibold text-white">
                {editing ? 'Editar ativo' : 'Novo ativo'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5 grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm text-slate-300 mb-2">
                  Nome do ativo *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex.: Vanguard FTSE All-World"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Símbolo / Ticker
                </label>
                <input
                  value={form.symbol}
                  onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                  placeholder="VWCE"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  ISIN
                </label>
                <input
                  value={form.isin}
                  maxLength={12}
                  onChange={(e) =>
                    setForm({ ...form, isin: e.target.value.toUpperCase() })
                  }
                  placeholder="IE00BK5BQT80"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Tipo *
                </label>
                <select
                  required
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                >
                  {TYPES.map((type) => (
                    <option key={type[0]} value={type[0]}>
                      {type[1]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Moeda de cotação *
                </label>
                <select
                  value={form.currency}
                  onChange={(e) =>
                    setForm({ ...form, currency: e.target.value })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency}>{currency}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Bolsa / Mercado
                </label>
                <input
                  value={form.exchange}
                  onChange={(e) =>
                    setForm({ ...form, exchange: e.target.value })
                  }
                  placeholder="Ex.: Xetra"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  País
                </label>
                <input
                  value={form.country}
                  onChange={(e) =>
                    setForm({ ...form, country: e.target.value })
                  }
                  placeholder="Irlanda"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Fonte de cotação
                </label>
                <select
                  value={form.quote_source}
                  onChange={(e) =>
                    setForm({ ...form, quote_source: e.target.value })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                >
                  <option value="manual">Manual</option>
                  <option value="crawler">Webcrawler</option>
                </select>
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Website
                </label>
                <input
                  type="url"
                  value={form.website}
                  onChange={(e) =>
                    setForm({ ...form, website: e.target.value })
                  }
                  placeholder="https://..."
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm text-slate-300 mb-2">
                  Observações
                </label>
                <textarea
                  rows="3"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <p className="sm:col-span-2 text-red-400 text-sm">{error}</p>
              )}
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
                {saving ? 'A guardar...' : 'Guardar ativo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
