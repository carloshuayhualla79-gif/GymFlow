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
  loading?: boolean;
}

function KpiCard({ label, value, sub, trend, trendLabel, icon, iconBg, loading }: KpiCardProps) {
  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendColor =
    trend === "up"
      ? "text-emerald-600"
      : trend === "down"
      ? "text-red-500"
      : "text-slate-400";

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-start justify-between">
        <div className={`p-2.5 rounded-xl ${iconBg}`}>{icon}</div>
        {trendLabel && trend && (
          <span className={`flex items-center gap-1 text-xs font-medium ${trendColor}`}>
            <TrendIcon size={13} />
            {trendLabel}
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2">
          <div className="h-7 w-24 bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" />
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-2xl font-bold text-slate-800">{value}</p>
          <p className="text-sm text-slate-500 mt-0.5">{label}</p>
          {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
        </div>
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
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-700">Ingresos — últimos 6 meses</h3>
        <span className="text-xs text-slate-400">PEN</span>
      </div>

      {loading ? (
        <div className="flex items-end gap-2 h-32">
          {[55, 40, 70, 50, 85, 60].map((h, i) => (
            <div
              key={i}
              className="flex-1 bg-slate-100 rounded-t animate-pulse"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-end gap-2 h-32">
            {data.map((d, i) => {
              const pct = max > 0 ? (parseFloat(d.amount) / max) * 100 : 0;
              const isLast = i === data.length - 1;
              return (
                <div key={d.label} className="flex-1 flex flex-col items-center gap-1 group">
                  <div className="w-full relative flex justify-center">
                    {/* Tooltip */}
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                      S/ {parseFloat(d.amount).toFixed(0)}
                    </div>
                  </div>
                  <div className="w-full flex items-end" style={{ height: "7rem" }}>
                    <div
                      className={`w-full rounded-t transition-all duration-500 ${
                        isLast ? "bg-blue-500" : "bg-blue-200 group-hover:bg-blue-300"
                      }`}
                      style={{ height: `${Math.max(pct, 2)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 mt-2">
            {data.map((d) => (
              <div key={d.label} className="flex-1 text-center text-xs text-slate-400">
                {d.label}
              </div>
            ))}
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

  return (
    <div>
      {/* Saludo */}
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-slate-800">
          {firstName ? `Hola, ${firstName} 👋` : "Dashboard"}
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          {new Date().toLocaleDateString("es-PE", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          label="Clientes activos"
          value={data?.active_clients ?? 0}
          icon={<Users size={18} className="text-blue-600" />}
          iconBg="bg-blue-50"
          loading={isLoading}
        />
        <KpiCard
          label="Check-ins hoy"
          value={data?.checkins_today ?? 0}
          icon={<CheckSquare size={18} className="text-emerald-600" />}
          iconBg="bg-emerald-50"
          loading={isLoading}
        />
        <KpiCard
          label="Ingresos este mes"
          value={data ? `S/ ${parseFloat(data.revenue_this_month).toFixed(0)}` : "—"}
          sub={data ? `Hoy: S/ ${parseFloat(data.payments_today).toFixed(0)}` : undefined}
          trend={revTrend?.trend}
          trendLabel={revTrend?.pct}
          icon={<TrendingUp size={18} className="text-violet-600" />}
          iconBg="bg-violet-50"
          loading={isLoading}
        />
        <KpiCard
          label="Por vencer (7 días)"
          value={data?.expiring_soon_count ?? 0}
          icon={<AlertTriangle size={18} className="text-amber-500" />}
          iconBg="bg-amber-50"
          loading={isLoading}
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
        <h2 className="text-xl font-semibold text-slate-800">Vista de plataforma</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Resumen de todos los gimnasios registrados.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          label="Gimnasios"
          value={data?.total_gyms ?? 0}
          sub={data ? `${data.active_gyms} activos` : undefined}
          icon={<Building2 size={18} className="text-blue-600" />}
          iconBg="bg-blue-50"
          loading={isLoading}
        />
        <KpiCard
          label="Socios (total)"
          value={data?.total_clients ?? 0}
          icon={<Users size={18} className="text-emerald-600" />}
          iconBg="bg-emerald-50"
          loading={isLoading}
        />
        <KpiCard
          label="Ingresos del mes"
          value={data ? `S/ ${parseFloat(data.revenue_this_month).toFixed(0)}` : "—"}
          sub="Todos los gimnasios"
          icon={<TrendingUp size={18} className="text-violet-600" />}
          iconBg="bg-violet-50"
          loading={isLoading}
        />
        <KpiCard
          label="Check-ins hoy"
          value={data?.checkins_today ?? 0}
          sub="Todos los gimnasios"
          icon={<CheckSquare size={18} className="text-amber-500" />}
          iconBg="bg-amber-50"
          loading={isLoading}
        />
      </div>

      <button
        onClick={() => navigate("/gyms")}
        className="w-full flex items-center justify-between bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 text-left transition-colors group"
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
