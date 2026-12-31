import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  RefreshCw,
  Coins,
  Wallet,
  Receipt,
  TrendingUp,
  Search,
} from 'lucide-react';

import {
  getIncome,
  createIncome,
  updateIncome,
  deleteIncome,
  getIncomeSummary,
  getInstitutions,
  getAssets,
} from '../services/api';

const TYPES = [
  ['DIVIDEND', 'Dividendos'],
  ['INTEREST', 'Juros'],
  ['COUPON', 'Cupões'],
  ['DISTRIBUTION', 'Distribuições'],
  ['OTHER', 'Outros'],
];

const CURRENCIES = [
  'EUR',
  'USD',
  'GBP',
  'CHF',
  'JPY',
  'CAD',
  'AUD',
  'SEK',
  'NOK',
  'DKK',
];

const emptyForm = {
  type: 'DIVIDEND',
  institution_id: '',
  asset_id: '',
  payment_date: new Date().toISOString().slice(0, 10),
  gross_amount: '',
  withholding_tax: '0',
  other_tax: '0',
  currency: 'EUR',
  exchange_rate_to_eur: '1',
  notes: '',
};

const money = (value) =>
  Number(value || 0).toLocaleString('pt-PT', {
    style: 'currency',
    currency: 'EUR',
  });

export default function Income({ token }) {
  const [items, setItems] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState({
    count: 0,
    gross_amount_eur: 0,
    total_tax_eur: 0,
    net_amount_eur: 0,
  });

  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [modal, setModal] = useState(false);

  const [typeFilter, setTypeFilter] = useState('');
  const [institutionFilter, setInstitutionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function load() {
    try {
      setLoading(true);
      setError('');

      const filters = {
        type: typeFilter,
        institution_id: institutionFilter,
        date_from: dateFrom,
        date_to: dateTo,
      };

      const [incomeData, summaryData] = await Promise.all([
        getIncome(token, filters),
        getIncomeSummary(token, {
          date_from: dateFrom,
          date_to: dateTo,
        }),
      ]);

      setItems(incomeData);
      setSummary(summaryData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadCatalogues() {
    try {
      const [institutionData, assetData] = await Promise.all([
        getInstitutions(token),
        getAssets(token),
      ]);

      setInstitutions(institutionData);
      setAssets(assetData);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadCatalogues();
  }, [token]);

  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [token, typeFilter, institutionFilter, dateFrom, dateTo]);

  function openNew() {
    setEditing(null);
    setForm({
      ...emptyForm,
      institution_id: institutions[0]?.id || '',
    });
    setError('');
    setModal(true);
  }

  function openEdit(item) {
    setEditing(item.id);
    setForm({
      type: item.type,
      institution_id: item.institution_id,
      asset_id: item.asset_id || '',
      payment_date: item.payment_date,
      gross_amount: String(item.gross_amount),
      withholding_tax: String(item.withholding_tax),
      other_tax: String(item.other_tax),
      currency: item.currency,
      exchange_rate_to_eur: String(item.exchange_rate_to_eur),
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

      const payload = {
        ...form,
        gross_amount: Number(form.gross_amount),
        withholding_tax: Number(form.withholding_tax || 0),
        other_tax: Number(form.other_tax || 0),
        exchange_rate_to_eur: Number(form.exchange_rate_to_eur),
      };

      if (editing) {
        await updateIncome(token, editing, payload);
        setSuccess('Rendimento atualizado com sucesso.');
      } else {
        await createIncome(token, payload);
        setSuccess('Rendimento registado com sucesso.');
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
    if (
      !window.confirm(`Eliminar o rendimento de ${money(item.net_amount_eur)}?`)
    )
      return;

    try {
      setError('');
      await deleteIncome(token, item.id);
      setSuccess('Rendimento eliminado com sucesso.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return items;

    return items.filter((item) =>
      [
        item.asset_name,
        item.asset_symbol,
        item.institution_name,
        item.notes,
        item.type,
      ].some((value) =>
        String(value || '')
          .toLowerCase()
          .includes(term),
      ),
    );
  }, [items, search]);

  const typeLabel = (value) =>
    TYPES.find((type) => type[0] === value)?.[1] || value;

  const previewNet =
    Number(form.gross_amount || 0) -
    Number(form.withholding_tax || 0) -
    Number(form.other_tax || 0);

  const previewEur = previewNet * Number(form.exchange_rate_to_eur || 0);

  return (
    <div className="space-y-7">
      {/* Cabeçalho */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Rendimentos</h2>
          <p className="text-slate-400 text-sm mt-1">
            Dividendos, juros, cupões e outros rendimentos recebidos.
          </p>
        </div>

        <button
          onClick={openNew}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-3 rounded-lg text-sm font-semibold text-white"
        >
          <Plus size={18} />
          Registar rendimento
        </button>
      </div>

      {/* Indicadores */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <div className="flex justify-between items-center">
            <p className="text-slate-400 text-sm">Rendimentos brutos</p>
            <TrendingUp className="text-blue-400" size={20} />
          </div>
          <p className="text-2xl font-bold text-white mt-3">
            {money(summary.gross_amount_eur)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total convertido para EUR
          </p>
        </div>

        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <div className="flex justify-between items-center">
            <p className="text-slate-400 text-sm">Impostos</p>
            <Receipt className="text-orange-400" size={20} />
          </div>
          <p className="text-2xl font-bold text-white mt-3">
            {money(summary.total_tax_eur)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Retenção e outros impostos
          </p>
        </div>

        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <div className="flex justify-between items-center">
            <p className="text-slate-400 text-sm">Rendimentos líquidos</p>
            <Wallet className="text-emerald-400" size={20} />
          </div>
          <p className="text-2xl font-bold text-emerald-400 mt-3">
            {money(summary.net_amount_eur)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Valor efetivamente recebido
          </p>
        </div>

        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
          <div className="flex justify-between items-center">
            <p className="text-slate-400 text-sm">Pagamentos</p>
            <Coins className="text-purple-400" size={20} />
          </div>
          <p className="text-2xl font-bold text-white mt-3">
            {summary.count || 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">Registos de rendimento</p>
        </div>
      </div>

      {/* Mensagens */}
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

      {/* Histórico */}
      <div className="bg-[#111a2b] border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 space-y-4">
          <div>
            <h3 className="font-semibold text-white">
              Histórico de rendimentos
            </h3>
            <p className="text-slate-500 text-xs mt-1">
              Consulta e gere os pagamentos recebidos.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-3 text-slate-500"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar..."
                className="w-full bg-[#080d18] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value="">Todos os tipos</option>
              {TYPES.map((type) => (
                <option key={type[0]} value={type[0]}>
                  {type[1]}
                </option>
              ))}
            </select>

            <select
              value={institutionFilter}
              onChange={(e) => setInstitutionFilter(e.target.value)}
              className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value="">Todas as instituições</option>
              {institutions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="Data inicial"
              className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />

            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="Data final"
              className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="animate-spin inline mr-2" size={17} />A
            carregar rendimentos...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center">
            <Coins size={40} className="mx-auto text-slate-600 mb-3" />
            <p className="text-white font-medium">
              Ainda não existem rendimentos registados
            </p>
            <p className="text-slate-500 text-sm mt-2">
              Regista o teu primeiro dividendo, juro ou cupão.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0c1423] text-slate-400">
                <tr>
                  <th className="p-4">Data</th>
                  <th className="p-4">Tipo / Ativo</th>
                  <th className="p-4">Instituição</th>
                  <th className="p-4 text-right">Bruto</th>
                  <th className="p-4 text-right">Impostos</th>
                  <th className="p-4 text-right">Líquido EUR</th>
                  <th className="p-4 text-right">Ações</th>
                </tr>
              </thead>

              <tbody>
                {filteredItems.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-slate-800 hover:bg-[#17243a]/50"
                  >
                    <td className="p-4 text-slate-300 whitespace-nowrap">
                      {new Date(
                        `${item.payment_date}T12:00:00`,
                      ).toLocaleDateString('pt-PT')}
                    </td>

                    <td className="p-4">
                      <div className="text-white font-medium">
                        {typeLabel(item.type)}
                      </div>
                      <div className="text-slate-500 text-xs mt-1">
                        {item.asset_name
                          ? `${item.asset_name} ${item.asset_symbol ? `(${item.asset_symbol})` : ''}`
                          : 'Sem ativo associado'}
                      </div>
                    </td>

                    <td className="p-4 text-slate-300">
                      {item.institution_name || '—'}
                    </td>

                    <td className="p-4 text-right text-slate-300 whitespace-nowrap">
                      {Number(item.gross_amount).toLocaleString('pt-PT', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      {item.currency}
                    </td>

                    <td className="p-4 text-right text-orange-300 whitespace-nowrap">
                      {money(item.withholding_tax_eur + item.other_tax_eur)}
                    </td>

                    <td className="p-4 text-right font-semibold text-emerald-400 whitespace-nowrap">
                      {money(item.net_amount_eur)}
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

        {!loading && (
          <div className="px-5 py-3 border-t border-slate-800 text-xs text-slate-500">
            A mostrar {filteredItems.length} registo(s).
          </div>
        )}
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={save}
            className="w-full max-w-3xl bg-[#111a2b] border border-slate-700 rounded-2xl shadow-2xl my-6"
          >
            <div className="flex items-center justify-between p-5 border-b border-slate-800">
              <h3 className="text-lg font-semibold text-white">
                {editing ? 'Editar rendimento' : 'Novo rendimento'}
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
              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Tipo de rendimento *
                </label>
                <select
                  required
                  value={form.type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      type: e.target.value,
                    })
                  }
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
                  Data de pagamento *
                </label>
                <input
                  required
                  type="date"
                  value={form.payment_date}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      payment_date: e.target.value,
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Instituição *
                </label>
                <select
                  required
                  value={form.institution_id}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      institution_id: e.target.value,
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                >
                  <option value="">Selecionar instituição</option>
                  {institutions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Ativo (opcional)
                </label>
                <select
                  value={form.asset_id}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      asset_id: e.target.value,
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                >
                  <option value="">Sem ativo associado</option>
                  {assets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} {item.symbol ? `(${item.symbol})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Valor bruto *
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.00000001"
                  value={form.gross_amount}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      gross_amount: e.target.value,
                    })
                  }
                  placeholder="100.00"
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Moeda *
                </label>
                <select
                  value={form.currency}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      currency: e.target.value,
                      exchange_rate_to_eur: e.target.value === 'EUR' ? '1' : '',
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Retenção na fonte
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.00000001"
                  value={form.withholding_tax}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      withholding_tax: e.target.value,
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Outros impostos
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.00000001"
                  value={form.other_tax}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      other_tax: e.target.value,
                    })
                  }
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-slate-300 mb-2">
                  Câmbio para EUR *
                </label>
                <input
                  required
                  type="number"
                  min="0.00000001"
                  step="0.00000001"
                  value={form.exchange_rate_to_eur}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      exchange_rate_to_eur: e.target.value,
                    })
                  }
                  disabled={form.currency === 'EUR'}
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white disabled:opacity-50"
                />
                <p className="text-xs text-slate-500 mt-1">
                  1 unidade da moeda original equivale a este valor em EUR.
                </p>
              </div>

              <div className="sm:col-span-2 bg-[#080d18] border border-slate-700 rounded-xl p-4">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="text-slate-400">
                    Valor líquido na moeda original
                  </span>
                  <span className="text-white font-semibold">
                    {Math.max(0, previewNet).toLocaleString('pt-PT', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {form.currency}
                  </span>
                </div>

                <div className="flex justify-between gap-3 mt-3">
                  <span className="text-slate-400 text-sm">
                    Valor líquido convertido para EUR
                  </span>
                  <span className="text-emerald-400 text-lg font-bold">
                    {money(Math.max(0, previewEur))}
                  </span>
                </div>
              </div>

              <div className="sm:col-span-2">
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
                  placeholder="Observações sobre o pagamento..."
                  className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white resize-y"
                />
              </div>

              {error && (
                <div className="sm:col-span-2 bg-red-500/10 border border-red-500/20 text-red-300 p-3 rounded-lg text-sm">
                  {error}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 p-5 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setModal(false)}
                className="px-4 py-2 rounded-lg text-slate-300 hover:bg-slate-700"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-2 rounded-lg text-white font-semibold"
              >
                <Save size={17} />
                {saving ? 'A guardar...' : 'Guardar rendimento'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
