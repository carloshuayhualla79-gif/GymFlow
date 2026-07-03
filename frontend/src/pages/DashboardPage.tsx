import { useNavigate } from "react-router-dom";
import { Users, TrendingUp, CheckSquare, AlertTriangle, TrendingDown, Minus, Building2, ArrowRight, CalendarDays, Dumbbell } from "lucide-react";
import { useDashboardStats, usePlatformStats, type AttendanceDay, type RevenueByPlan } from "@/api/dashboard";
import ExpiringWidget from "@/components/memberships/ExpiringWidget";
import AlertsPanel from "@/components/dashboard/AlertsPanel";
import { useAuthStore } from "@/store/authStore";
import { useGymContext } from "@/store/gymContext";
import Card from "@/components/ui/Card";
import { localTodayISO } from "@/lib/utils";

// ── Encabezado editorial del dashboard ────────────────────────

interface DashHeaderProps {
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
}

function DashHeader({ eyebrow, title, subtitle }: DashHeaderProps) {
  return (
    <div className="mb-7 border-b border-slate-200 pb-5 rise-in">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-600 mb-2">{eyebrow}</p>
      <h2 className="font-display text-[2.1rem] sm:text-[2.6rem] leading-[1.02] font-semibold text-slate-900">
        {title}
      </h2>
      {subtitle && <p className="text-sm text-slate-500 mt-2.5 max-w-md">{subtitle}</p>}
    </div>
  );
}

// ── KPI card ──────────────────────────────────────────────────

interface KpiCardProps {
  label: string;
  value: string | number;
  sub?: string;
  trend?: "up" | "down" | "neutral";
  trendLabel?: string;
  icon: React.ReactNode;
  /** Índice para escalonar la entrada. */
  index?: number;
  loading?: boolean;
  /** Si se define, la tarjeta es clicable y navega a esta ruta. */
  to?: string;
}

// Tarjeta-dato editorial: etiqueta pequeña en mayúsculas arriba, cifra enorme
// en serif debajo. Sin chips de color, sin barras de acento, sin glows.
function KpiCard({ label, value, sub, trend, trendLabel, icon, index = 0, loading, to }: KpiCardProps) {
  const navigate = useNavigate();
  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendColor =
    trend === "up"
      ? "text-emerald-600"
      : trend === "down"
      ? "text-red-600"
      : "text-slate-400";

  const clickable = !!to && !loading;
  const go = () => { if (to) navigate(to); };

  return (
    <Card
      lift
      onClick={clickable ? go : undefined}
      className="fade-in group relative p-5"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          {label}
        </p>
        <span className="shrink-0 opacity-60 group-hover:opacity-100 transition-opacity">{icon}</span>
      </div>

      {loading ? (
        <div className="mt-4 h-11 w-24 bg-slate-100 rounded animate-pulse" />
      ) : (
        <p className="font-display text-[2.75rem] leading-none font-semibold text-slate-900 tabular-nums mt-4">
          {value}
        </p>
      )}

      <div className="mt-2.5 flex items-center gap-2.5 flex-wrap min-h-[18px]">
        {sub && <span className="text-xs text-slate-500">{sub}</span>}
        {trendLabel && trend && (
          <span className={`inline-flex items-center gap-1 text-xs font-medium ${trendColor}`}>
            <TrendIcon size={12} />
            {trendLabel}
          </span>
        )}
      </div>

      {clickable && (
        <ArrowRight
          size={15}
          className="absolute bottom-5 right-5 text-slate-300 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-blue-600 transition-all"
        />
      )}
    </Card>
  );
}

// ── Revenue area chart (SVG con degradado) ───────────────────

interface RevenueChartProps {
  data: { label: string; amount: string }[];
  loading: boolean;
}

function RevenueChart({ data, loading }: RevenueChartProps) {
  const amounts = data.map((d) => parseFloat(d.amount));
  const max = Math.max(...amounts, 1);
  const n = data.length;
  const last = data[n - 1];

  // Puntos en un lienzo 0..100 (x e y). preserveAspectRatio="none" estira el
  // SVG al contenedor; los trazos usan vector-effect para no deformarse.
  const pts = data.map((d, i) => {
    const x = n <= 1 ? 50 : (i / (n - 1)) * 100;
    const pct = parseFloat(d.amount) / max;
    const y = 100 - pct * 82 - 9; // 9% de aire arriba; base en y=100
    return { x, y };
  });
  const lineD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ");
  const areaD = pts.length
    ? `${lineD} L ${pts[pts.length - 1].x.toFixed(2)} 100 L ${pts[0].x.toFixed(2)} 100 Z`
    : "";

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-800">Ingresos</h3>
          <p className="text-xs text-slate-400 mt-0.5">Últimos 6 meses · PEN</p>
        </div>
        {!loading && last && (
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 capitalize">{last.label}</p>
            <p className="font-display text-xl font-semibold text-blue-700 tabular-nums leading-tight">
              S/ {parseFloat(last.amount).toFixed(0)}
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-40 bg-slate-100 rounded-xl animate-pulse" />
      ) : n === 0 ? (
        <div className="h-40 flex items-center justify-center text-sm text-slate-400">
          Aún no hay ingresos registrados.
        </div>
      ) : (
        <>
          <div className="relative h-40">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full overflow-visible"
            >
              <defs>
                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-blue-400)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="var(--color-blue-400)" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Líneas guía horizontales */}
              {[25, 50, 75].map((gy) => (
                <line
                  key={gy}
                  x1="0"
                  y1={gy}
                  x2="100"
                  y2={gy}
                  stroke="var(--color-slate-100)"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              ))}

              <path d={areaD} fill="url(#revFill)" />
              <path
                d={lineD}
                fill="none"
                stroke="var(--color-blue-600)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />

              {pts.map((p, i) => {
                const isLast = i === pts.length - 1;
                return (
                  <circle
                    key={i}
                    cx={p.x}
                    cy={p.y}
                    r={isLast ? 3 : 2}
                    fill={isLast ? "var(--color-blue-600)" : "var(--color-white)"}
                    stroke="var(--color-blue-600)"
                    strokeWidth={isLast ? 3 : 2}
                    vectorEffect="non-scaling-stroke"
                  >
                    <title>
                      {data[i].label}: S/ {parseFloat(data[i].amount).toFixed(0)}
                    </title>
                  </circle>
                );
              })}
            </svg>
          </div>

          <div className="flex mt-3">
            {data.map((d, i) => {
              const isLast = i === n - 1;
              return (
                <div
                  key={d.label}
                  className={`flex-1 text-center text-xs capitalize ${isLast ? "text-blue-700 font-semibold" : "text-slate-400"}`}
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

// ── Asistencia últimos 7 días (barras) ────────────────────────

function AttendanceWeekChart({ data, loading }: { data: AttendanceDay[]; loading: boolean }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const total = data.reduce((sum, d) => sum + d.count, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-800">Asistencia</h3>
          <p className="text-xs text-slate-400 mt-0.5">Últimos 7 días</p>
        </div>
        {!loading && (
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Semana</p>
            <p className="font-display text-xl font-semibold text-slate-800 tabular-nums leading-tight">
              {total}
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-28 bg-slate-100 rounded-xl animate-pulse" />
      ) : total === 0 ? (
        <div className="h-28 flex flex-col items-center justify-center text-center">
          <CalendarDays size={22} className="text-slate-300 mb-1.5" />
          <p className="text-sm text-slate-400">Sin check-ins esta semana.</p>
        </div>
      ) : (
        <div className="flex items-end gap-2 h-28" role="img" aria-label={`Asistencia de los últimos 7 días: ${total} check-ins en total`}>
          {data.map((d, i) => {
            const isToday = i === data.length - 1;
            const heightPct = Math.max((d.count / max) * 100, d.count > 0 ? 8 : 3);
            return (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1 min-w-0" title={`${d.label}: ${d.count} ${d.count === 1 ? "entrada" : "entradas"}`}>
                <span className={`text-xs tabular-nums ${isToday ? "font-semibold text-blue-700" : "text-slate-400"}`}>
                  {d.count}
                </span>
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all ${isToday ? "bg-blue-600" : "bg-slate-200"}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className={`text-[11px] ${isToday ? "font-semibold text-slate-700" : "text-slate-400"}`}>
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Ingresos por plan (este mes) ──────────────────────────────

function RevenueByPlanCard({ data, loading }: { data: RevenueByPlan[]; loading: boolean }) {
  const max = Math.max(...data.map((r) => parseFloat(r.total)), 1);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold text-slate-800">Ingresos por plan</h3>
        <p className="text-xs text-slate-400 mt-0.5">Este mes · qué producto sostiene el negocio</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-9 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <div className="py-6 flex flex-col items-center text-center">
          <Dumbbell size={22} className="text-slate-300 mb-1.5" />
          <p className="text-sm text-slate-400">Aún no hay cobros este mes.</p>
        </div>
      ) : (
        <ul className="space-y-3.5">
          {data.map((r) => {
            const amount = parseFloat(r.total);
            const pct = (amount / max) * 100;
            return (
              <li key={r.plan}>
                <div className="flex items-baseline justify-between gap-2 mb-1">
                  <span className="text-sm font-medium text-slate-700 truncate">{r.plan}</span>
                  <span className="text-sm font-semibold text-slate-800 tabular-nums shrink-0">
                    S/ {amount.toFixed(0)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                    {r.count} {r.count === 1 ? "pago" : "pagos"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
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
  const activeGym = useGymContext((s) => s.activeGym);
  const firstName = user?.full_name?.split(" ")[0] ?? "";
  const gymName = activeGym?.name ?? user?.gym_name;

  const revTrend = data ? pctChange(data.revenue_this_month, data.revenue_last_month) : null;

  // Rango del mes en curso (YYYY-MM-DD) para abrir Pagos ya filtrado.
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const monthEnd = localTodayISO();

  const fechaHoy = new Date().toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div>
      {/* Encabezado editorial */}
      <DashHeader
        eyebrow={fechaHoy}
        title={firstName ? <>Hola, {firstName}</> : "Dashboard"}
        subtitle={gymName ? `Esto es lo que pasa hoy en ${gymName}.` : "Resumen operativo de tu gimnasio."}
      />

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          index={0}
          label="Clientes activos"
          value={data?.active_clients ?? 0}
          sub={
            data && data.new_clients_this_month > 0
              ? `+${data.new_clients_this_month} ${data.new_clients_this_month === 1 ? "nuevo" : "nuevos"} este mes`
              : undefined
          }
          icon={<Users size={17} className="text-blue-600" />}
          loading={isLoading}
          to="/clients?status=active"
        />
        <KpiCard
          index={1}
          label="Check-ins hoy"
          value={data?.checkins_today ?? 0}
          icon={<CheckSquare size={17} className="text-emerald-600" />}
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
          icon={<TrendingUp size={17} className="text-slate-400" />}
          loading={isLoading}
          to={`/payments?from=${monthStart}&to=${monthEnd}`}
        />
        <KpiCard
          index={3}
          label="Por vencer (7 días)"
          value={data?.expiring_soon_count ?? 0}
          icon={<AlertTriangle size={17} className="text-amber-500" />}
          loading={isLoading}
          to="/memberships/expiring"
        />
      </div>

      {/* Gráficas + Alertas + Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <RevenueChart
            data={data?.monthly_revenue ?? []}
            loading={isLoading}
          />
          <AttendanceWeekChart
            data={data?.attendance_week ?? []}
            loading={isLoading}
          />
          <AlertsPanel />
        </div>
        <div className="lg:col-span-1 space-y-5">
          <ExpiringWidget />
          <RevenueByPlanCard
            data={data?.revenue_by_plan ?? []}
            loading={isLoading}
          />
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
      <DashHeader
        eyebrow="Resumen general"
        title="Vista de plataforma"
        subtitle="Todos los gimnasios registrados, de un vistazo."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          index={0}
          label="Gimnasios"
          value={data?.total_gyms ?? 0}
          sub={data ? `${data.active_gyms} activos` : undefined}
          icon={<Building2 size={17} className="text-blue-600" />}
          loading={isLoading}
          to="/gyms"
        />
        <KpiCard
          index={1}
          label="Socios (total)"
          value={data?.total_clients ?? 0}
          icon={<Users size={17} className="text-emerald-600" />}
          loading={isLoading}
        />
        <KpiCard
          index={2}
          label="Ingresos del mes"
          value={data ? `S/ ${parseFloat(data.revenue_this_month).toFixed(0)}` : "—"}
          sub="Todos los gimnasios"
          icon={<TrendingUp size={17} className="text-slate-400" />}
          loading={isLoading}
        />
        <KpiCard
          index={3}
          label="Check-ins hoy"
          value={data?.checkins_today ?? 0}
          sub="Todos los gimnasios"
          icon={<CheckSquare size={17} className="text-amber-500" />}
          loading={isLoading}
        />
      </div>

      <button
        onClick={() => navigate("/gyms")}
        className="card-lift w-full flex items-center justify-between bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-5 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
      >
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-lg bg-blue-50">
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
