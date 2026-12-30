import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  BriefcaseBusiness,
  RefreshCw,
  Search,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  CircleDollarSign,
  PackageOpen,
} from 'lucide-react';

import { getPositions } from '../services/api';

function money(value) {
  return new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
  }).format(Number(value) || 0);
}

function number(value, decimals = 4) {
  return new Intl.NumberFormat('pt-PT', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(Number(value) || 0);
}

function StatCard({ title, value, description, icon: Icon }) {
  return (
    <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-5">
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0">
          <p className="text-slate-400 text-sm">{title}</p>
          <p className="text-2xl font-bold text-white mt-3 break-words">
            {value}
          </p>
        </div>

        <div className="bg-blue-500/10 text-blue-400 p-3 rounded-xl">
          <Icon size={22} />
        </div>
      </div>

      <p className="text-slate-500 text-xs mt-4">{description}</p>
    </div>
  );
}

export default function Portfolio({ token }) {
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('invested');

  const loadPositions = useCallback(
    async (showRefresh = false) => {
      try {
        if (showRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError('');

        const data = await getPositions(token);
        setPositions(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.message || 'Não foi possível carregar a carteira.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token],
  );

  useEffect(() => {
    loadPositions();
  }, [loadPositions]);

  const filteredPositions = useMemo(() => {
    const term = search.trim().toLowerCase();

    const filtered = positions.filter((position) => {
      return (
        !term ||
        position.asset_name?.toLowerCase().includes(term) ||
        position.asset_symbol?.toLowerCase().includes(term)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') {
        return (a.asset_name || '').localeCompare(b.asset_name || '', 'pt-PT');
      }

      if (sortBy === 'quantity') {
        return Number(b.quantity) - Number(a.quantity);
      }

      if (sortBy === 'average') {
        return Number(b.average_cost_eur) - Number(a.average_cost_eur);
      }

      return Number(b.invested_eur) - Number(a.invested_eur);
    });
  }, [positions, search, sortBy]);

  const totalInvested = positions.reduce(
    (total, position) => total + Number(position.invested_eur || 0),
    0,
  );

  const totalAssets = positions.length;

  const totalUnits = positions.reduce(
    (total, position) => total + Number(position.quantity || 0),
    0,
  );

  const totalRealized = positions.reduce(
    (total, position) => total + Number(position.realized_profit_eur || 0),
    0,
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <RefreshCw size={20} className="animate-spin mr-3" />A carregar
        carteira...
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Cabeçalho */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Carteira</h2>
          <p className="text-slate-400 text-sm mt-1">
            Posições atuais dos teus investimentos
          </p>
        </div>

        <button
          onClick={() => loadPositions(true)}
          disabled={refreshing}
          className="flex items-center gap-2 bg-[#17243a] hover:bg-[#22324c] disabled:opacity-50 px-4 py-2 rounded-lg text-sm transition"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </div>

      {/* Erro */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 p-4 rounded-xl">
          {error}
          <button onClick={() => loadPositions()} className="ml-3 underline">
            Tentar novamente
          </button>
        </div>
      )}

      {/* Indicadores */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Capital investido"
          value={money(totalInvested)}
          description="Custo atual das posições abertas"
          icon={Wallet}
        />

        <StatCard
          title="Ativos em carteira"
          value={totalAssets}
          description="Número de ativos com posição"
          icon={BriefcaseBusiness}
        />

        <StatCard
          title="Unidades detidas"
          value={number(totalUnits, 6)}
          description="Quantidade total de unidades"
          icon={PackageOpen}
        />

        <StatCard
          title="Resultado realizado"
          value={money(totalRealized)}
          description="Resultado das vendas parciais em posições abertas"
          icon={TrendingUp}
        />
      </div>

      {/* Tabela */}
      <div className="bg-[#111a2b] border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex flex-wrap justify-between items-center gap-4">
          <div>
            <h3 className="font-semibold text-white">Posições atuais</h3>
            <p className="text-slate-500 text-xs mt-1">
              {filteredPositions.length} ativos apresentados
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar ativo..."
                className="bg-[#080d18] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white outline-none focus:border-blue-500 w-full sm:w-56"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[#080d18] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            >
              <option value="invested">Maior investimento</option>
              <option value="name">Nome do ativo</option>
              <option value="quantity">Maior quantidade</option>
              <option value="average">Maior custo médio</option>
            </select>
          </div>
        </div>

        {filteredPositions.length === 0 ? (
          <div className="py-16 px-5 text-center">
            <CircleDollarSign
              size={42}
              className="mx-auto text-slate-600 mb-4"
            />

            <h3 className="text-white font-semibold">
              {positions.length === 0
                ? 'Ainda não tens posições'
                : 'Nenhum ativo encontrado'}
            </h3>

            <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
              {positions.length === 0
                ? 'Quando registares compras, os teus investimentos vão aparecer automaticamente nesta página.'
                : 'Experimenta alterar os termos da pesquisa.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0c1423] text-slate-400 text-xs uppercase">
                <tr>
                  <th className="px-5 py-4">Ativo</th>
                  <th className="px-5 py-4 text-right">Quantidade</th>
                  <th className="px-5 py-4 text-right">Custo médio</th>
                  <th className="px-5 py-4 text-right">Capital investido</th>
                  <th className="px-5 py-4 text-right">Resultado realizado</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800">
                {filteredPositions.map((position) => {
                  const realized = Number(position.realized_profit_eur || 0);

                  return (
                    <tr
                      key={position.asset_id}
                      className="hover:bg-[#17243a]/60 transition"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-white">
                          {position.asset_name}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {position.asset_symbol || 'Sem símbolo'}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right text-white tabular-nums">
                        {number(position.quantity, 8)}
                      </td>

                      <td className="px-5 py-4 text-right text-slate-300 tabular-nums">
                        {money(position.average_cost_eur)}
                      </td>

                      <td className="px-5 py-4 text-right font-semibold text-white tabular-nums">
                        {money(position.invested_eur)}
                      </td>

                      <td className="px-5 py-4 text-right tabular-nums">
                        <span
                          className={
                            realized > 0
                              ? 'text-emerald-400'
                              : realized < 0
                                ? 'text-red-400'
                                : 'text-slate-400'
                          }
                        >
                          {realized > 0 ? '+' : ''}
                          {money(realized)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              <tfoot className="bg-[#0c1423] border-t border-slate-700">
                <tr>
                  <td className="px-5 py-4 font-semibold text-white">
                    Total apresentado
                  </td>
                  <td className="px-5 py-4 text-right text-white font-semibold">
                    {number(
                      filteredPositions.reduce(
                        (sum, p) => sum + Number(p.quantity || 0),
                        0,
                      ),
                      8,
                    )}
                  </td>
                  <td className="px-5 py-4"></td>
                  <td className="px-5 py-4 text-right text-white font-bold">
                    {money(
                      filteredPositions.reduce(
                        (sum, p) => sum + Number(p.invested_eur || 0),
                        0,
                      ),
                    )}
                  </td>
                  <td className="px-5 py-4 text-right text-white font-semibold">
                    {money(
                      filteredPositions.reduce(
                        (sum, p) => sum + Number(p.realized_profit_eur || 0),
                        0,
                      ),
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Informação */}
      <div className="bg-blue-500/5 border border-blue-500/10 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <TrendingUp size={19} className="text-blue-400 mt-0.5" />
          <div>
            <p className="text-blue-300 text-sm font-medium">
              Método de valorização
            </p>
            <p className="text-slate-400 text-xs mt-1 leading-relaxed">
              O custo médio é calculado com base nas compras e vendas
              registadas. Ainda não estão incluídas cotações de mercado, pelo
              que o capital investido não representa o valor atual de mercado
              dos ativos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
