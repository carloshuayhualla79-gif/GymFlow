import { useNavigate } from "react-router-dom";
import { Users, TrendingUp, CheckSquare, AlertTriangle, TrendingDown, Minus, Building2, ArrowRight } from "lucide-react";
import { useDashboardStats, usePlatformStats } from "@/api/dashboard";
import ExpiringWidget from "@/components/memberships/ExpiringWidget";
import AlertsPanel from "@/components/dashboard/AlertsPanel";
import { useAuthStore } from "@/store/authStore";
import { useGymContext } from "@/store/gymContext";

// ── KPI card ──────────────────────────────────────────────────

interface KpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  trend?: "up" | "down" | "neutral";
  trendLabel?: string;
  icon: React.ReactNode;
  iconBg: string;
  /** Clase de fondo para el filo de acento superior (p. ej. "bg-blue-500"). */
  accent: string;
  /** Índice para escalonar la entrada. */
  index?: number;
  loading?: boolean;
  /** Si se define, la tarjeta es clicable y navega a esta ruta. */
  to?: string;
}

function KpiCard({ label, value, sub, trend, trendLabel, icon, iconBg, accent, index = 0, loading, to }: KpiCardProps) {
  const navigate = useNavigate();
  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendColor =
    trend === "up"
      ? "text-emerald-600"
      : trend === "down"
      ? "text-red-500"
      : "text-slate-400";

  const clickable = !!to && !loading;
  const go = () => { if (clickable) navigate(to); };

  return (
    <div
      className={`fade-in card-lift group relative overflow-hidden bg-white border border-slate-200 rounded-2xl p-5 ${
        clickable ? "cursor-pointer hover:border-blue-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60" : ""
      }`}
      style={{ animationDelay: `${index * 70}ms` }}
      onClick={go}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } } : undefined}
    >
      {/* Filo de acento: identifica el KPI sin recargar la tarjeta */}
      <span className={`absolute inset-x-0 top-0 h-1 ${accent} opacity-80`} />

      <div className="flex items-start justify-between">
        <div className={`p-2.5 rounded-xl ${iconBg} transition-transform duration-300 group-hover:-rotate-6`}>
          {icon}
        </div>
        {trendLabel && trend && (
          <span className={`flex items-center gap-1 text-xs font-medium ${trendColor}`}>
            <TrendIcon size={13} />
            {trendLabel}
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-4 space-y-2">
          <div className="h-8 w-24 bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" />
        </div>
      ) : (
        <div className="mt-4">
          <p className="font-display text-[2rem] leading-none font-semibold text-slate-800 tabular-nums">
            {value}
          </p>
          <p className="text-sm text-slate-500 mt-2">{label}</p>
          {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
        </div>
      )}

      {/* Afordancia de clic: flecha que aparece al pasar el mouse */}
      {clickable && (
        <ArrowRight
          size={16}
          className="absolute bottom-4 right-4 text-slate-300 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-blue-600 transition-all"
        />
      )}
    </div>
  );
}

// ── Revenue bar chart (pure CSS) ─────────────────────────────

interface RevenueChartProps {
  data: { label: string; amount: string }[];
  loading: boolean;
}

function RevenueChart({ data, loading }: RevenueChartProps) {
  const amounts = data.map((d) => parseFloat(d.amount));
  const max = Math.max(...amounts, 1);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="flex items-end justify-between mb-5">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-800">Ingresos</h3>
          <p className="text-xs text-slate-400 mt-0.5">Últimos 6 meses</p>
        </div>
        <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400 bg-slate-50 border border-slate-200 rounded-full px-2 py-0.5">
          PEN
        </span>
      </div>

      {loading ? (
        <div className="flex items-end gap-2.5 h-32">
          {[55, 40, 70, 50, 85, 60].map((h, i) => (
            <div
              key={i}
              className="flex-1 bg-slate-100 rounded-t-md animate-pulse"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-end gap-2.5 h-32 border-b border-slate-100">
            {data.map((d, i) => {
              const pct = max > 0 ? (parseFloat(d.amount) / max) * 100 : 0;
              const isLast = i === data.length - 1;
              return (
                <div key={d.label} className="flex-1 flex flex-col items-center gap-1 group h-full justify-end">
                  <div className="w-full relative flex justify-center">
                    {/* Tooltip */}
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10 tabular-nums shadow-warm">
                      S/ {parseFloat(d.amount).toFixed(0)}
                    </div>
                  </div>
                  <div
                    className={`w-full rounded-t-md transition-all duration-500 ${
                      isLast
                        ? "bg-gradient-to-t from-blue-600 to-blue-400 shadow-[0_4px_14px_-4px_rgba(80,57,43,0.45)]"
                        : "bg-blue-100 group-hover:bg-blue-200"
                    }`}
                    style={{ height: `${Math.max(pct, 2)}%`, transitionTimingFunction: "var(--ease-warm)" }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex gap-2.5 mt-2">
            {data.map((d, i) => {
              const isLast = i === data.length - 1;
              return (
                <div
                  key={d.label}
                  className={`flex-1 text-center text-xs ${isLast ? "text-blue-700 font-semibold" : "text-slate-400"}`}
                >
                  {d.label}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────

function pctChange(current: string, previous: string): { pct: string; trend: "up" | "down" | "neutral" } {
  const curr = parseFloat(current);
  const prev = parseFloat(previous);
  if (prev === 0 && curr === 0) return { pct: "—", trend: "neutral" };
  if (prev === 0) return { pct: "Nuevo", trend: "up" };
  const diff = ((curr - prev) / prev) * 100;
  const sign = diff > 0 ? "+" : "";
  return {
    pct: `${sign}${diff.toFixed(0)}% vs mes ant.`,
    trend: diff > 0 ? "up" : diff < 0 ? "down" : "neutral",
  };
}

// El superadmin sin gimnasio activo ve el panel de plataforma; al "entrar" a un
// gimnasio (o si es admin/trainer) ve el dashboard operativo de ese gym.
export default function DashboardPage() {
  const role = useAuthStore((s) => s.user?.role);
  const activeGym = useGymContext((s) => s.activeGym);

  if (role === "superadmin" && !activeGym) {
    return <PlatformDashboard />;
  }
  return <GymDashboard />;
}

function GymDashboard() {
  const { data, isLoading } = useDashboardStats();
  const user = useAuthStore((s) => s.user);
  const firstName = user?.full_name?.split(" ")[0] ?? "";

  const revTrend = data ? pctChange(data.revenue_this_month, data.revenue_last_month) : null;

  // Rango del mes en curso (YYYY-MM-DD) para abrir Pagos ya filtrado.
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const monthEnd = now.toISOString().slice(0, 10);

  return (
    <div>
      {/* Saludo */}
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
          {new Date().toLocaleDateString("es-PE", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
        <h2 className="font-display text-3xl font-semibold text-slate-800 mt-1">
          {firstName ? (
            <>
              Hola, <span className="text-blue-700">{firstName}</span>
            </>
          ) : (
            "Dashboard"
          )}
        </h2>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          index={0}
          label="Clientes activos"
          value={data?.active_clients ?? 0}
          icon={<Users size={18} className="text-blue-600" />}
          iconBg="bg-blue-50"
          accent="bg-blue-500"
          loading={isLoading}
          to="/clients?status=active"
        />
        <KpiCard
          index={1}
          label="Check-ins hoy"
          value={data?.checkins_today ?? 0}
          icon={<CheckSquare size={18} className="text-emerald-600" />}
          iconBg="bg-emerald-50"
          accent="bg-emerald-500"
          loading={isLoading}
          to="/attendance"
        />
        <KpiCard
          index={2}
          label="Ingresos este mes"
          value={data ? `S/ ${parseFloat(data.revenue_this_month).toFixed(0)}` : "—"}
          sub={data ? `Hoy: S/ ${parseFloat(data.payments_today).toFixed(0)}` : undefined}
          trend={revTrend?.trend}
          trendLabel={revTrend?.pct}
          icon={<TrendingUp size={18} className="text-violet-600" />}
          iconBg="bg-violet-50"
          accent="bg-violet-500"
          loading={isLoading}
          to={`/payments?from=${monthStart}&to=${monthEnd}`}
        />
        <KpiCard
          index={3}
          label="Por vencer (7 días)"
          value={data?.expiring_soon_count ?? 0}
          icon={<AlertTriangle size={18} className="text-amber-500" />}
          iconBg="bg-amber-50"
          accent="bg-amber-400"
          loading={isLoading}
          to="/memberships/expiring"
        />
      </div>

      {/* Gráfica + Alertas + Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <RevenueChart
            data={data?.monthly_revenue ?? []}
            loading={isLoading}
          />
          <AlertsPanel />
        </div>
        <div className="lg:col-span-1">
          <ExpiringWidget />
        </div>
      </div>
    </div>
  );
}

// ── Dashboard de plataforma (superadmin) ──────────────────────

function PlatformDashboard() {
  const { data, isLoading } = usePlatformStats();
  const navigate = useNavigate();

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
          Resumen general
        </p>
        <h2 className="font-display text-3xl font-semibold text-slate-800 mt-1">
          Vista de plataforma
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Todos los gimnasios registrados, de un vistazo.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          index={0}
          label="Gimnasios"
          value={data?.total_gyms ?? 0}
          sub={data ? `${data.active_gyms} activos` : undefined}
          icon={<Building2 size={18} className="text-blue-600" />}
          iconBg="bg-blue-50"
          accent="bg-blue-500"
          loading={isLoading}
          to="/gyms"
        />
        <KpiCard
          index={1}
          label="Socios (total)"
          value={data?.total_clients ?? 0}
          icon={<Users size={18} className="text-emerald-600" />}
          iconBg="bg-emerald-50"
          accent="bg-emerald-500"
          loading={isLoading}
        />
        <KpiCard
          index={2}
          label="Ingresos del mes"
          value={data ? `S/ ${parseFloat(data.revenue_this_month).toFixed(0)}` : "—"}
          sub="Todos los gimnasios"
          icon={<TrendingUp size={18} className="text-violet-600" />}
          iconBg="bg-violet-50"
          accent="bg-violet-500"
          loading={isLoading}
        />
        <KpiCard
          index={3}
          label="Check-ins hoy"
          value={data?.checkins_today ?? 0}
          sub="Todos los gimnasios"
          icon={<CheckSquare size={18} className="text-amber-500" />}
          iconBg="bg-amber-50"
          accent="bg-amber-400"
          loading={isLoading}
        />
      </div>

      <button
        onClick={() => navigate("/gyms")}
        className="card-lift w-full flex items-center justify-between bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 text-left group"
      >
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-blue-50">
            <Building2 size={18} className="text-blue-600" />
          </span>
          <div>
            <p className="font-medium text-slate-800">Administrar gimnasios</p>
            <p className="text-sm text-slate-500">
              Da de alta nuevos gimnasios o entra a administrar uno existente.
            </p>
          </div>
        </div>
        <ArrowRight
          size={18}
          className="text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all"
        />
      </button>
    </div>
  );
}
