import Transactions from './pages/Transactions';
import Institutions from './pages/Institutions';
import Assets from './pages/Assets';
import Portfolio from './pages/Portfolio';
import Income from './pages/Income';
import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Building2,
  ChartNoAxesCombined,
  Landmark,
  Settings,
  LogOut,
  Menu,
  X,
  TrendingUp,
  Coins,
  BriefcaseBusiness,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

import { login, getCurrentUser, getDashboardSummary } from './services/api';

const menu = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Carteira', icon: Wallet },
  { label: 'Operações', icon: ArrowLeftRight },
  { label: 'Ativos', icon: BriefcaseBusiness },
  { label: 'Instituições', icon: Building2 },
  { label: 'Rendimentos', icon: Coins },
  { label: 'Cotações', icon: TrendingUp },
  { label: 'Relatórios', icon: ChartNoAxesCombined },
];

function money(value) {
  return new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
  }).format(value || 0);
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      await onLogin(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#080d18] p-5">
      <div className="w-full max-w-md">
        <div className="text-center mb-9">
          <div className="inline-flex p-4 rounded-2xl bg-blue-600 mb-4">
            <ChartNoAxesCombined size={32} />
          </div>
          <h1 className="text-3xl font-bold text-white">My Investments</h1>
          <p className="text-slate-400 mt-2">
            A tua carteira de investimentos, num só lugar.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="bg-[#111a2b] border border-slate-800 rounded-2xl p-8 shadow-2xl"
        >
          <h2 className="text-xl font-semibold text-white mb-6">
            Iniciar sessão
          </h2>

          <label className="block text-sm text-slate-300 mb-2">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500 mb-5"
            placeholder="email@exemplo.com"
          />

          <label className="block text-sm text-slate-300 mb-2">
            Palavra-passe
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-[#080d18] border border-slate-700 rounded-lg p-3 text-white outline-none focus:border-blue-500 mb-5"
            placeholder="A tua palavra-passe"
          />

          {error && <p className="text-red-400 text-sm mb-4">{error}</p>}

          <button
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold rounded-lg p-3 transition"
          >
            {loading ? 'A autenticar...' : 'Entrar'}
          </button>

          <div className="flex items-center justify-center gap-2 text-slate-500 text-xs mt-6">
            <ShieldCheck size={15} />
            Acesso protegido
          </div>
        </form>

        <p className="text-center text-slate-600 text-xs mt-6">
          MY INVESTMENTS · PERSONAL FINANCE
        </p>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, description }) {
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

function Dashboard({ user, summary, refresh }) {
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Dashboard</h2>
          <p className="text-slate-400 text-sm mt-1">
            Visão geral dos teus investimentos
          </p>
        </div>
        <button
          onClick={refresh}
          className="flex items-center gap-2 bg-[#17243a] hover:bg-[#22324c] px-4 py-2 rounded-lg text-sm"
        >
          <RefreshCw size={16} /> Atualizar
        </button>
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Património total"
          value={money(summary.total_value)}
          icon={Wallet}
          description="Valor atual da carteira"
        />
        <StatCard
          title="Capital investido"
          value={money(summary.invested_capital)}
          icon={BriefcaseBusiness}
          description="Capital aplicado"
        />
        <StatCard
          title="Resultado"
          value={money(summary.unrealized_result + summary.realized_result)}
          icon={TrendingUp}
          description="Mais e menos-valias"
        />
        <StatCard
          title="Rendimentos recebidos"
          value={money(summary.income_received)}
          icon={Coins}
          description="Dividendos, juros e cupões"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#111a2b] border border-slate-800 rounded-xl p-6">
          <h3 className="font-semibold text-white">Evolução patrimonial</h3>
          <p className="text-slate-400 text-sm mt-1">
            Histórico do valor da carteira
          </p>

          <div className="h-56 flex flex-col items-center justify-center text-center">
            <ChartNoAxesCombined size={38} className="text-slate-600 mb-3" />
            <p className="text-slate-300 font-medium">
              Ainda sem histórico disponível
            </p>
            <p className="text-slate-500 text-sm mt-2 max-w-sm">
              O gráfico será preenchido automaticamente após registares
              investimentos e recolhermos as primeiras cotações.
            </p>
          </div>
        </div>

        <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-6">
          <h3 className="font-semibold text-white mb-5">Resumo da carteira</h3>

          {[
            ['Instituições', summary.institutions_count],
            ['Ativos', summary.assets_count],
            ['Operações', summary.transactions_count],
            ['Rendimentos', summary.income_count],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex justify-between py-3 border-b border-slate-800 last:border-0"
            >
              <span className="text-slate-400 text-sm">{label}</span>
              <span className="text-white font-semibold">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {!summary.has_investments && (
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-5">
          <h3 className="text-blue-300 font-semibold">
            Bem-vindo ao My Investments!
          </h3>
          <p className="text-slate-300 text-sm mt-2">
            A tua conta está pronta. O próximo passo será registar as
            instituições financeiras e as primeiras operações.
          </p>
        </div>
      )}

      <p className="text-slate-500 text-xs">
        Sessão iniciada como {user.email} · Valores em EUR
      </p>
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(() =>
    sessionStorage.getItem('myinvestments_token'),
  );
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [active, setActive] = useState('Dashboard');

  async function loadDashboard(currentToken) {
    const [currentUser, dashboard] = await Promise.all([
      getCurrentUser(currentToken),
      getDashboardSummary(currentToken),
    ]);

    setUser(currentUser);
    setSummary(dashboard);
  }

  async function handleLogin(email, password) {
    const result = await login(email, password);

    sessionStorage.setItem('myinvestments_token', result.access_token);
    setToken(result.access_token);

    await loadDashboard(result.access_token);
  }

  function logout() {
    sessionStorage.removeItem('myinvestments_token');
    setToken(null);
    setUser(null);
    setSummary(null);
    setActive('Dashboard');
  }

  async function refresh() {
    try {
      setError('');
      await loadDashboard(token);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    let activeEffect = true;

    async function initialize() {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        await loadDashboard(token);
      } catch {
        sessionStorage.removeItem('myinvestments_token');
        if (activeEffect) setToken(null);
      } finally {
        if (activeEffect) setLoading(false);
      }
    }

    initialize();

    return () => {
      activeEffect = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080d18] flex items-center justify-center text-slate-400">
        A carregar My Investments...
      </div>
    );
  }

  if (!token || !user || !summary) {
    return (
      <>
        <Login onLogin={handleLogin} />
        {error && <p className="text-red-400 text-center">{error}</p>}
      </>
    );
  }

  const Sidebar = () => (
    <div className="flex flex-col h-full p-5">
      <div className="flex items-center gap-3 mb-10">
        <div className="bg-blue-600 p-2 rounded-lg">
          <ChartNoAxesCombined size={23} />
        </div>
        <div>
          <h1 className="font-bold text-white">My Investments</h1>
          <p className="text-xs text-slate-500">Personal portfolio</p>
        </div>
        <button
          className="ml-auto lg:hidden"
          onClick={() => setMobileMenu(false)}
        >
          <X size={20} />
        </button>
      </div>

      <p className="text-slate-500 text-xs uppercase tracking-wider mb-3">
        Menu principal
      </p>

      <nav className="space-y-1">
        {menu.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => {
                setActive(item.label);
                setMobileMenu(false);
              }}
              className={`w-full flex items-center gap-3 p-3 rounded-lg text-sm transition ${
                active === item.label
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-[#17243a] hover:text-white'
              }`}
            >
              <Icon size={19} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-slate-800 pt-4 space-y-2">
        <button
          onClick={() => setActive('Definições')}
          className="w-full flex items-center gap-3 p-3 rounded-lg text-slate-400 hover:bg-[#17243a]"
        >
          <Settings size={19} /> Definições
        </button>
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 p-3 rounded-lg text-red-400 hover:bg-red-500/10"
        >
          <LogOut size={19} /> Terminar sessão
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#080d18] text-white flex">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-[#0c1423]">
        <Sidebar />
      </aside>

      {mobileMenu && (
        <div className="fixed inset-0 z-50 bg-black/70 lg:hidden">
          <aside className="w-72 h-full bg-[#0c1423]">
            <Sidebar />
          </aside>
        </div>
      )}

      <main className="flex-1 min-w-0">
        <header className="h-16 border-b border-slate-800 flex items-center justify-between px-5 lg:px-8">
          <div className="flex items-center gap-3">
            <button className="lg:hidden" onClick={() => setMobileMenu(true)}>
              <Menu />
            </button>
            <span className="text-slate-400 text-sm">{active}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 hidden sm:block">
              {user.email}
            </span>
            <div className="bg-blue-600 rounded-full w-9 h-9 flex items-center justify-center font-bold">
              {user.email.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="p-5 lg:p-8 max-w-[1500px] mx-auto">
          {error && (
            <div className="bg-red-500/10 text-red-300 p-3 rounded-lg mb-5">
              {error}
            </div>
          )}

          {active === 'Dashboard' ? (
            <Dashboard user={user} summary={summary} refresh={refresh} />
          ) : active === 'Carteira' ? (
            <Portfolio token={token} />
          ) : active === 'Instituições' ? (
            <Institutions token={token} />
          ) : active === 'Ativos' ? (
            <Assets token={token} />
          ) : active === 'Operações' ? (
            <Transactions token={token} />
          ) : active === 'Rendimentos' ? (
            <Income token={token} />
          ) : (
            <div className="bg-[#111a2b] border border-slate-800 rounded-xl p-8">
              <h2 className="text-xl font-bold">{active}</h2>
              <p className="text-slate-400 mt-2">
                Este módulo será implementado na próxima fase.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
