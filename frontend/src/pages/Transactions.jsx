import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  X,
  CalendarDays,
  Building2,
  BriefcaseBusiness,
  Wallet,
  Receipt,
  AlertCircle,
  CheckCircle2,
  Ban,
} from 'lucide-react';

import {
  getTransactions,
  getInstitutions,
  getAssets,
  createTransaction,
  voidTransaction,
} from '../services/api';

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

const today = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
};

const money = (value, currency = 'EUR') =>
  new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: CURRENCIES.includes(currency) ? currency : 'EUR',
  }).format(Number(value || 0));

const number = (value) =>
  new Intl.NumberFormat('pt-PT', {
    maximumFractionDigits: 8,
  }).format(Number(value || 0));

const emptyForm = () => ({
  type: 'BUY',
  institution_id: '',
  asset_id: '',
  date: today(),
  quantity: '',
  unit_price: '',
  currency: 'EUR',
  exchange_rate_to_eur: '1',
  fee: '0',
  notes: '',
});

export default function Transactions({ token }) {
  const [transactions, setTransactions] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [assets, setAssets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm());

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterInstitution, setFilterInstitution] = useState('');
  const [filterStatus, setFilterStatus] = useState('active');

  const [voiding, setVoiding] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  async function loadData() {
    try {
      setError('');

      const [operations, institutionList, assetList] = await Promise.all([
        getTransactions(token, { status: 'all' }),
        getInstitutions(token),
        getAssets(token),
      ]);

      setTransactions(operations);
      setInstitutions(institutionList);
      setAssets(assetList);
    } catch (err) {
      setError(err.message || 'Erro ao carregar operações');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [token]);

  function updateField(field, value) {
    setForm((current) => {
      const updated = {
        ...current,
        [field]: value,
      };

      if (field === 'asset_id') {
        const selected = assets.find((asset) => asset.id === value);

        if (selected) {
          updated.currency = CURRENCIES.includes(selected.currency)
            ? selected.currency
            : 'EUR';

          updated.exchange_rate_to_eur = selected.currency === 'EUR' ? '1' : '';
        }
      }

      if (field === 'currency' && value === 'EUR') {
        updated.exchange_rate_to_eur = '1';
      }

      return updated;
    });
  }

  const selectedAsset = assets.find((asset) => asset.id === form.asset_id);

  const gross = Number(form.quantity || 0) * Number(form.unit_price || 0);

  const fee = Number(form.fee || 0);

  const total = form.type === 'BUY' ? gross + fee : gross - fee;

  const totalEur = total * Number(form.exchange_rate_to_eur || 0);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((item) => {
      const term = search.toLowerCase();

      const matchesSearch =
        !term ||
        item.asset_name?.toLowerCase().includes(term) ||
        item.asset_symbol?.toLowerCase().includes(term) ||
        item.institution_name?.toLowerCase().includes(term);

      const matchesType = !filterType || item.type === filterType;

      const matchesInstitution =
        !filterInstitution || item.institution_id === filterInstitution;

      const matchesStatus =
        filterStatus === 'all' || item.status === filterStatus;

      return (
        matchesSearch && matchesType && matchesInstitution && matchesStatus
      );
    });
  }, [transactions, search, filterType, filterInstitution, filterStatus]);

  const stats = useMemo(() => {
    const active = transactions.filter((item) => item.status === 'active');

    const buys = active.filter((item) => item.type === 'BUY');
    const sells = active.filter((item) => item.type === 'SELL');

    return {
      total: active.length,
      buys: buys.length,
      sells: sells.length,
      invested: buys.reduce(
        (sum, item) => sum + Number(item.total_amount_eur || 0),
        0,
      ),
    };
  }, [transactions]);

  async function handleSubmit(event) {
    event.preventDefault();

    setError('');
    setSuccess('');

    if (!form.institution_id || !form.asset_id) {
      setError('Seleciona uma instituição e um ativo.');
      return;
    }

    if (Number(form.quantity) <= 0 || Number(form.unit_price) <= 0) {
      setError('A quantidade e o preço devem ser superiores a zero.');
      return;
    }

    if (!form.exchange_rate_to_eur || Number(form.exchange_rate_to_eur) <= 0) {
      setError('Indica uma taxa de câmbio válida.');
      return;
    }

    if (total < 0) {
      setError('O valor da comissão não pode exceder o valor bruto.');
      return;
    }

    try {
      setSaving(true);

      await createTransaction(token, {
        ...form,
        quantity: Number(form.quantity),
        unit_price: Number(form.unit_price),
        fee: Number(form.fee || 0),
        exchange_rate_to_eur: Number(form.exchange_rate_to_eur),
      });

      setSuccess('Operação registada com sucesso.');
      setForm(emptyForm());
      setShowForm(false);

      await loadData();
    } catch (err) {
      setError(err.message || 'Não foi possível registar a operação.');
    } finally {
      setSaving(false);
    }
  }

  async function handleVoid() {
    if (!voiding || !voidReason.trim()) {
      setError('Indica o motivo da anulação.');
      return;
    }

    try {
      setError('');

      await voidTransaction(token, voiding.id, voidReason.trim());

      setSuccess('Operação anulada com sucesso.');
      setVoiding(null);
      setVoidReason('');

      await loadData();
    } catch (err) {
      setError(err.message || 'Não foi possível anular a operação.');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <RefreshCw className="animate-spin mr-3" size={20} />A carregar
        operações...
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Cabeçalho */}

      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Operações</h2>
          <p className="text-slate-400 text-sm mt-1">
            Gestão de compras e vendas da carteira
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadData}
            className="flex items-center gap-2 bg-[#17243a] hover:bg-[#22324c] px-4 py-2.5 rounded-lg text-sm"
          >
            <RefreshCw size={16} />
            Atualizar
          </button>

          <button
            onClick={() => {
              setForm(emptyForm());
              setError('');
              setSuccess('');
              setShowForm(true);
            }}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 px-4 py-2.5 rounded-lg text-sm font-semibold"
          >
            <Plus size={18} />
            Nova operação
          </button>
        </div>
      </div>

      {/* Mensagens */}

      {error && (
        <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-300 p-3 rounded-lg text-sm">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/20 text-green-300 p-3 rounded-lg text-sm">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {/* Indicadores */}

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat
          title="Operações ativas"
          value={stats.total}
          icon={Receipt}
          description="Total de operações válidas"
        />

        <Stat
          title="Compras"
          value={stats.buys}
          icon={ArrowDownLeft}
          description="Operações de aquisição"
        />

        <Stat
          title="Vendas"
          value={stats.sells}
          icon={ArrowUpRight}
          description="Operações de alienação"
        />

        <Stat
          title="Capital aplicado"
          value={money(stats.invested)}
          icon={Wallet}
          description="Compras, incluindo comissões"
        />
      </div>

      {/* Filtros */}

      <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-4">
        <div className="grid md:grid-cols-4 gap-3">
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3 top-3 text-slate-500"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar ativo ou instituição"
              className="w-full bg-[#080d18] border border-slate-700 rounded-lg pl-10 pr-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white"
          >
            <option value="">Todas as operações</option>
            <option value="BUY">Compras</option>
            <option value="SELL">Vendas</option>
          </select>

          <select
            value={filterInstitution}
            onChange={(e) => setFilterInstitution(e.target.value)}
            className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white"
          >
            <option value="">Todas as instituições</option>
            {institutions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-white"
          >
            <option value="active">Operações ativas</option>
            <option value="void">Operações anuladas</option>
            <option value="all">Todas as operações</option>
          </select>
        </div>
      </div>

      {/* Histórico */}

      <div className="bg-[#111a2b] border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex justify-between items-center">
          <div>
            <h3 className="font-semibold text-white">Histórico de operações</h3>
            <p className="text-slate-500 text-xs mt-1">
              {filteredTransactions.length} registo(s) encontrado(s)
            </p>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="text-center py-16 px-5">
            <Receipt size={38} className="mx-auto text-slate-600 mb-3" />
            <p className="text-slate-300 font-medium">
              Sem operações para apresentar
            </p>
            <p className="text-slate-500 text-sm mt-2">
              Regista a tua primeira compra ou venda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0c1423] text-slate-400 text-xs uppercase">
                <tr>
                  <th className="px-5 py-4">Data</th>
                  <th className="px-5 py-4">Operação</th>
                  <th className="px-5 py-4">Ativo</th>
                  <th className="px-5 py-4">Instituição</th>
                  <th className="px-5 py-4 text-right">Quantidade</th>
                  <th className="px-5 py-4 text-right">Preço unitário</th>
                  <th className="px-5 py-4 text-right">Total EUR</th>
                  <th className="px-5 py-4">Estado</th>
                  <th className="px-5 py-4 text-right">Ações</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800">
                {filteredTransactions.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#17243a]/50 transition"
                  >
                    <td className="px-5 py-4 text-slate-300 whitespace-nowrap">
                      {new Date(`${item.date}T12:00:00`).toLocaleDateString(
                        'pt-PT',
                      )}
                    </td>

                    <td className="px-5 py-4">
                      {item.type === 'BUY' ? (
                        <span className="inline-flex items-center gap-1.5 text-green-400 font-semibold">
                          <ArrowDownLeft size={16} />
                          Compra
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-red-400 font-semibold">
                          <ArrowUpRight size={16} />
                          Venda
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-white font-medium">
                        {item.asset_name}
                      </p>
                      <p className="text-slate-500 text-xs mt-1">
                        {item.asset_symbol || item.currency}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-slate-300 whitespace-nowrap">
                      {item.institution_name}
                    </td>

                    <td className="px-5 py-4 text-right text-slate-300 tabular-nums">
                      {number(item.quantity)}
                    </td>

                    <td className="px-5 py-4 text-right text-slate-300 whitespace-nowrap tabular-nums">
                      {money(item.unit_price, item.currency)}
                    </td>

                    <td className="px-5 py-4 text-right text-white font-semibold whitespace-nowrap tabular-nums">
                      {money(item.total_amount_eur)}
                    </td>

                    <td className="px-5 py-4">
                      {item.status === 'active' ? (
                        <span className="text-green-400 text-xs">Ativa</span>
                      ) : (
                        <span className="text-slate-500 text-xs">Anulada</span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-right">
                      {item.status === 'active' && (
                        <button
                          title="Anular operação"
                          onClick={() => {
                            setVoiding(item);
                            setVoidReason('');
                            setError('');
                          }}
                          className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                        >
                          <Ban size={17} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Formulário de operação */}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#111a2b] border border-slate-700 rounded-2xl w-full max-w-3xl shadow-2xl my-auto">
            <div className="flex justify-between items-center p-5 border-b border-slate-800">
              <div>
                <h3 className="text-xl font-bold text-white">Nova operação</h3>
                <p className="text-slate-400 text-sm mt-1">
                  Registar compra ou venda de um ativo
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-white p-2"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-5">
              {/* Tipo */}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => updateField('type', 'BUY')}
                  className={`p-3 rounded-lg border flex items-center justify-center gap-2 font-semibold ${
                    form.type === 'BUY'
                      ? 'bg-green-500/10 border-green-500 text-green-400'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  <ArrowDownLeft size={19} />
                  Compra
                </button>

                <button
                  type="button"
                  onClick={() => updateField('type', 'SELL')}
                  className={`p-3 rounded-lg border flex items-center justify-center gap-2 font-semibold ${
                    form.type === 'SELL'
                      ? 'bg-red-500/10 border-red-500 text-red-400'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  <ArrowUpRight size={19} />
                  Venda
                </button>
              </div>

              {/* Instituição e ativo */}

              <div className="grid md:grid-cols-2 gap-4">
                <Field label="Instituição financeira" icon={Building2}>
                  <select
                    required
                    value={form.institution_id}
                    onChange={(e) =>
                      updateField('institution_id', e.target.value)
                    }
                    className="field"
                  >
                    <option value="">Selecionar instituição</option>
                    {institutions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Ativo" icon={BriefcaseBusiness}>
                  <select
                    required
                    value={form.asset_id}
                    onChange={(e) => updateField('asset_id', e.target.value)}
                    className="field"
                  >
                    <option value="">Selecionar ativo</option>
                    {assets.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} {item.symbol ? `(${item.symbol})` : ''}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {/* Data, quantidade, preço */}

              <div className="grid md:grid-cols-3 gap-4">
                <Field label="Data da operação" icon={CalendarDays}>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => updateField('date', e.target.value)}
                    className="field"
                  />
                </Field>

                <Field label="Quantidade">
                  <input
                    type="number"
                    required
                    min="0.00000001"
                    step="any"
                    value={form.quantity}
                    onChange={(e) => updateField('quantity', e.target.value)}
                    placeholder="Ex.: 10"
                    className="field"
                  />
                </Field>

                <Field label="Preço unitário">
                  <input
                    type="number"
                    required
                    min="0.00000001"
                    step="any"
                    value={form.unit_price}
                    onChange={(e) => updateField('unit_price', e.target.value)}
                    placeholder="Ex.: 125.50"
                    className="field"
                  />
                </Field>
              </div>

              {/* Moeda e comissões */}

              <div className="grid md:grid-cols-3 gap-4">
                <Field label="Moeda">
                  <select
                    value={form.currency}
                    onChange={(e) => updateField('currency', e.target.value)}
                    className="field"
                  >
                    {CURRENCIES.map((currency) => (
                      <option key={currency} value={currency}>
                        {currency}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Comissão">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.fee}
                    onChange={(e) => updateField('fee', e.target.value)}
                    className="field"
                  />
                </Field>

                <Field label="Câmbio para EUR">
                  <input
                    type="number"
                    min="0.00000001"
                    step="any"
                    required
                    value={form.exchange_rate_to_eur}
                    onChange={(e) =>
                      updateField('exchange_rate_to_eur', e.target.value)
                    }
                    className="field"
                    disabled={form.currency === 'EUR'}
                  />
                </Field>
              </div>

              {selectedAsset && (
                <p className="text-xs text-slate-500">
                  Moeda de referência do ativo: {selectedAsset.currency}.
                  Confirma a moeda efetiva da operação.
                </p>
              )}

              {/* Resumo */}

              <div className="bg-[#080d18] border border-slate-700 rounded-xl p-4 space-y-3">
                <h4 className="text-white font-semibold text-sm">
                  Resumo da operação
                </h4>

                <SummaryLine
                  label="Valor bruto"
                  value={money(gross, form.currency)}
                />

                <SummaryLine
                  label="Comissão"
                  value={money(fee, form.currency)}
                />

                <div className="border-t border-slate-700 pt-3">
                  <SummaryLine
                    label={
                      form.type === 'BUY'
                        ? 'Total da compra'
                        : 'Valor líquido da venda'
                    }
                    value={money(total, form.currency)}
                    strong
                  />
                </div>

                <SummaryLine
                  label="Total convertido para EUR"
                  value={money(totalEur)}
                  strong
                />
              </div>

              {/* Observações */}

              <Field label="Observações">
                <textarea
                  rows="2"
                  value={form.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  placeholder="Observações opcionais..."
                  className="field resize-none"
                />
              </Field>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-5 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-2.5 rounded-lg font-semibold flex items-center gap-2"
                >
                  {saving ? (
                    <RefreshCw size={17} className="animate-spin" />
                  ) : (
                    <Plus size={17} />
                  )}
                  Registar operação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Anulação */}

      {voiding && (
        <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#111a2b] border border-slate-700 rounded-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-white">Anular operação</h3>

            <p className="text-slate-400 text-sm mt-2">
              Vais anular a operação de{' '}
              {voiding.type === 'BUY' ? 'compra' : 'venda'} de{' '}
              {voiding.asset_name}. Esta ação ficará registada no histórico.
            </p>

            <textarea
              rows="3"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Indica o motivo da anulação..."
              className="field mt-4 resize-none"
            />

            <div className="flex justify-end gap-3 mt-5">
              <button
                onClick={() => setVoiding(null)}
                className="px-4 py-2 rounded-lg text-slate-300 hover:bg-slate-800"
              >
                Cancelar
              </button>

              <button
                onClick={handleVoid}
                disabled={!voidReason.trim()}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 font-semibold"
              >
                Confirmar anulação
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .field {
          width: 100%;
          background: #080d18;
          border: 1px solid #334155;
          border-radius: 8px;
          padding: 10px 12px;
          color: white;
          outline: none;
          font-size: 14px;
        }
        .field:focus {
          border-color: #3b82f6;
        }
        .field:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .field option {
          background: #111a2b;
          color: white;
        }
      `}</style>
    </div>
  );
}

function Stat({ title, value, icon: Icon, description }) {
  return (
    <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-slate-400 text-sm">{title}</p>
          <p className="text-2xl font-bold text-white mt-3">{value}</p>
        </div>
        <div className="bg-blue-500/10 text-blue-400 p-3 rounded-xl">
          <Icon size={22} />
        </div>
      </div>
      <p className="text-slate-500 text-xs mt-4">{description}</p>
    </div>
  );
}

function Field({ label, icon: Icon, children }) {
  return (
    <label className="block min-w-0">
      <span className="flex items-center gap-2 text-sm text-slate-300 mb-2">
        {Icon && <Icon size={15} className="text-slate-500" />}
        {label}
      </span>
      {children}
    </label>
  );
}

function SummaryLine({ label, value, strong = false }) {
  return (
    <div className="flex justify-between items-center gap-3 text-sm">
      <span className={strong ? 'text-white font-semibold' : 'text-slate-400'}>
        {label}
      </span>
      <span className={strong ? 'text-white font-bold' : 'text-slate-300'}>
        {value}
      </span>
    </div>
  );
}
