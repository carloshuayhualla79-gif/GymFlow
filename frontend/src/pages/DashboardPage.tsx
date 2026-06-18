import { useNavigate } from "react-router-dom";
import { Users, TrendingUp, CheckSquare, AlertTriangle, TrendingDown, Minus, Building2, ArrowRight } from "lucide-react";
import { useDashboardStats, usePlatformStats } from "@/api/dashboard";
import ExpiringWidget from "@/components/memberships/ExpiringWidget";
import AlertsPanel from "@/components/dashboard/AlertsPanel";
import { useAuthStore } from "@/store/authStore";
import { useGymContext } from "@/store/gymContext";
import Card from "@/components/ui/Card";

// ── Hero: banda cálida de bienvenida ──────────────────────────
// Reutiliza la atmósfera del Login (radiales espresso + grano sutil) para dar
// un arranque con presencia sin salirse de la paleta Barrio.

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

interface HeroBandProps {
  eyebrow: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}

function HeroBand({ eyebrow, title, subtitle, actions }: HeroBandProps) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-blue-700 text-blue-50 p-6 sm:p-8 mb-6 shadow-warm-lg rise-in">
      <div
        className="absolute inset-0 opacity-90"
        style={{
          backgroundImage:
            "radial-gradient(at 85% 0%, #6f5848 0px, transparent 55%), radial-gradient(at 0% 110%, #241913 0px, transparent 50%)",
        }}
      />
      <div className="absolute inset-0 opacity-[0.07] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-blue-100/70">{eyebrow}</p>
          <h2 className="font-display text-3xl sm:text-[2.6rem] leading-tight font-semibold text-white mt-1">
            {title}
          </h2>
          {subtitle && <p className="text-sm text-blue-100/80 mt-2 max-w-md">{subtitle}</p>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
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
  const go = () => { if (to) navigate(to); };

  return (
    <Card
      lift
      onClick={clickable ? go : undefined}
      className="fade-in group relative overflow-hidden p-5"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      {/* Filo de acento: identifica el KPI sin recargar la tarjeta */}
      <span className={`absolute inset-x-0 top-0 h-1 ${accent} opacity-80`} />
      {/* Brillo cálido que asoma en la esquina al pasar el mouse */}
      <span className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-blue-100/0 blur-2xl transition-colors duration-300 group-hover:bg-blue-100/60" />

      <div className="relative flex items-start justify-between">
        <div className={`p-3 rounded-2xl ring-1 ring-inset ring-slate-900/5 ${iconBg} transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105`}>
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
        <div className="mt-5 space-y-2">
          <div className="h-9 w-24 bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-32 bg-slate-100 rounded animate-pulse" />
        </div>
      ) : (
        <div className="relative mt-5">
          <p className="font-display text-[2.4rem] leading-none font-semibold text-slate-800 tabular-nums">
            {value}
          </p>
          <p className="text-sm text-slate-500 mt-2.5">{label}</p>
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
  const monthEnd = now.toISOString().slice(0, 10);

  const fechaHoy = new Date().toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div>
      {/* Hero de bienvenida */}
      <HeroBand
        eyebrow={fechaHoy}
        title={
          firstName ? (
            <>
              Hola, <span className="italic font-normal text-blue-100">{firstName}</span>
            </>
          ) : (
            "Dashboard"
          )
        }
        subtitle={gymName ? `Esto es lo que pasa hoy en ${gymName}.` : "Resumen operativo de tu gimnasio."}
      />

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
      <HeroBand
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
