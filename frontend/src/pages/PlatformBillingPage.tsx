import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  usePlatformSubscriptions,
  useActivateSubscription,
  type Subscription,
  type SubscriptionStatus,
} from "@/api/billing";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { toast } from "@/store/toastStore";

const CURRENCY_SYMBOL: Record<string, string> = { PEN: "S/", USD: "$" };

const STATUS_META: Record<SubscriptionStatus, { label: string; cls: string }> = {
  trialing: { label: "En prueba", cls: "bg-amber-100 text-amber-700" },
  active: { label: "Activa", cls: "bg-emerald-100 text-emerald-700" },
  past_due: { label: "Vencida", cls: "bg-red-100 text-red-700" },
  canceled: { label: "Cancelada", cls: "bg-slate-100 text-slate-600" },
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" });
}

function vigencia(sub: Subscription): string {
  if (sub.status === "trialing") {
    const d = sub.days_remaining ?? 0;
    return `Prueba · ${d} ${d === 1 ? "día" : "días"} (vence ${formatDate(sub.trial_ends_at)})`;
  }
  if (sub.status === "active") return `Renueva ${formatDate(sub.current_period_end)}`;
  if (sub.status === "past_due") return "Pago vencido";
  return "Cancelada";
}

function planLabel(sub: Subscription): string {
  if (!sub.plan) return "—";
  const sym = CURRENCY_SYMBOL[sub.plan.currency] ?? sub.plan.currency;
  return `${sym} ${parseFloat(sub.plan.price).toFixed(0)}/mes`;
}

export default function PlatformBillingPage() {
  const { data, isLoading, isError } = usePlatformSubscriptions();
  const activate = useActivateSubscription();
  const [toActivate, setToActivate] = useState<Subscription | null>(null);

  const subs = data ?? [];
  const counts = {
    active: subs.filter((s) => s.status === "active").length,
    trialing: subs.filter((s) => s.status === "trialing").length,
    overdue: subs.filter((s) => s.status === "past_due" || s.status === "canceled").length,
  };

  async function confirmActivate() {
    if (!toActivate) return;
    try {
      await activate.mutateAsync(toActivate.gym);
      toast.success(`Suscripción de ${toActivate.gym_name} activada por 1 mes`);
      setToActivate(null);
    } catch {
      toast.error("No se pudo activar la suscripción.");
      setToActivate(null);
    }
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        eyebrow="Plataforma"
        title="Facturación"
        subtitle="Estado de cobro de cada gimnasio. Activa manualmente tras recibir el pago (Yape/transferencia)."
      />

      {/* Resumen */}
      <div className="grid grid-cols-3 gap-4 mb-5">
        <SummaryCard label="Activos" value={counts.active} accent="text-emerald-600" />
        <SummaryCard label="En prueba" value={counts.trialing} accent="text-amber-600" />
        <SummaryCard label="Vencidos" value={counts.overdue} accent="text-red-600" />
      </div>

      {/* Tabla */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-slate-500 text-left">
              <th className="px-4 py-3 font-medium">Gimnasio</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium hidden sm:table-cell">Plan</th>
              <th className="px-4 py-3 font-medium hidden md:table-cell">Vigencia</th>
              <th className="px-4 py-3 font-medium text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: 5 }).map((__, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 bg-slate-100 rounded animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-red-600">
                  No se pudo cargar la facturación.
                </td>
              </tr>
            ) : subs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  Aún no hay gimnasios.
                </td>
              </tr>
            ) : (
              subs.map((s) => {
                const meta = STATUS_META[s.status];
                return (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-800">{s.gym_name}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden sm:table-cell tabular-nums">{planLabel(s)}</td>
                    <td className="px-4 py-3 text-slate-500 hidden md:table-cell">{vigencia(s)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setToActivate(s)}
                        icon={<CheckCircle2 size={15} />}
                      >
                        {s.status === "active" ? "Extender mes" : "Activar mes"}
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={!!toActivate}
        title="Activar suscripción"
        message={
          toActivate
            ? `Esto marca la suscripción de "${toActivate.gym_name}" como activa por 30 días. Hazlo solo si ya recibiste el pago.`
            : ""
        }
        confirmLabel="Sí, activar 1 mes"
        loading={activate.isPending}
        onConfirm={confirmActivate}
        onClose={() => setToActivate(null)}
      />
    </div>
  );
}

function SummaryCard({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{label}</p>
      <p className={`font-display text-3xl font-semibold tabular-nums mt-2 ${accent}`}>{value}</p>
    </div>
  );
}
