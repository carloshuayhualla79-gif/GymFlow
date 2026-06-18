import { CreditCard, CheckCircle2, AlertTriangle, Clock, Lock } from "lucide-react";
import { useSubscription, useCheckout, type Subscription, type SubscriptionStatus } from "@/api/billing";
import { useAuthStore } from "@/store/authStore";
import { toast } from "@/store/toastStore";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import { parseApiError } from "@/lib/apiErrors";
import { openCulqiCheckout } from "@/lib/culqi";

const CURRENCY_SYMBOL: Record<string, string> = { PEN: "S/", USD: "$" };

const STATUS_META: Record<SubscriptionStatus, { label: string; cls: string }> = {
  trialing: { label: "En prueba", cls: "bg-amber-100 text-amber-700" },
  active: { label: "Activa", cls: "bg-emerald-100 text-emerald-700" },
  past_due: { label: "Pago pendiente", cls: "bg-red-100 text-red-700" },
  canceled: { label: "Cancelada", cls: "bg-slate-100 text-slate-600" },
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric" });
}

function priceLabel(sub: Subscription): string {
  if (!sub.plan) return "—";
  const sym = CURRENCY_SYMBOL[sub.plan.currency] ?? sub.plan.currency;
  return `${sym} ${parseFloat(sub.plan.price).toFixed(0)} / mes`;
}

export default function SubscriptionPage({ blocked = false }: { blocked?: boolean }) {
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === "admin" || role === "superadmin";
  const { data: sub, isLoading } = useSubscription(true);
  const checkout = useCheckout();

  // Culqi.js tokeniza la tarjeta con la clave pública; si no hay clave configurada,
  // el backend está en modo prueba y aceptamos un token simulado para la demo.
  const culqiPublicKey = import.meta.env.VITE_CULQI_PUBLIC_KEY as string | undefined;

  const handleActivate = async () => {
    try {
      let token = "tkn_demo"; // modo prueba: el backend lo ignora y simula
      if (culqiPublicKey && sub?.plan) {
        // Con clave real: Culqi.js abre el formulario y tokeniza la tarjeta.
        token = await openCulqiCheckout({
          publicKey: culqiPublicKey,
          amountCents: Math.round(parseFloat(sub.plan.price) * 100),
          currency: sub.plan.currency,
          title: `GymFlow — ${sub.plan.name}`,
        });
      }
      const result = await checkout.mutateAsync(token);
      toast.success(
        result.test_mode
          ? "Suscripción activada (modo prueba)"
          : "¡Suscripción activada! Gracias."
      );
    } catch (err) {
      // Culqi devuelve Error con mensaje; el backend, un error de API.
      const msg = err instanceof Error ? err.message : parseApiError(err).general;
      toast.error(msg || "No se pudo procesar el pago.");
    }
  };

  if (isLoading || !sub) {
    return (
      <div>
        <PageHeader eyebrow="Cuenta" title="Suscripción" />
        <div className="h-40 bg-white border border-slate-200 rounded-2xl animate-pulse" />
      </div>
    );
  }

  const meta = STATUS_META[sub.status];
  const showActivate = sub.status !== "active";

  return (
    <div className="max-w-3xl">
      <PageHeader
        eyebrow="Cuenta"
        title="Suscripción"
        subtitle="Tu plan de GymFlow y el estado de los cobros."
      />

      {/* Muro de pago / aviso cuando está bloqueado */}
      {blocked && (
        <div className="mb-5 flex items-start gap-3 bg-red-50 border border-red-200 rounded-2xl p-4">
          <Lock size={20} className="text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-800">Acceso pausado</p>
            <p className="text-sm text-red-700 mt-0.5">
              {isAdmin
                ? "Tu periodo de prueba o suscripción venció. Activa tu plan para volver a usar GymFlow."
                : "La suscripción del gimnasio venció. Pídele al administrador que la renueve."}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {/* Cabecera del plan */}
        <div className="flex items-start justify-between p-5 border-b border-slate-100">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Plan</p>
            <p className="font-display text-2xl font-semibold text-slate-900 mt-1">
              {sub.plan?.name ?? "—"}
            </p>
            <p className="text-sm text-slate-500 mt-0.5 tabular-nums">{priceLabel(sub)}</p>
          </div>
          <span className={`inline-flex items-center text-xs font-medium px-2.5 py-1 rounded-full ${meta.cls}`}>
            {meta.label}
          </span>
        </div>

        {/* Detalle del estado */}
        <div className="p-5 space-y-4">
          {sub.status === "trialing" && (
            <Row
              icon={<Clock size={18} className="text-amber-500" />}
              title={`Prueba gratuita — ${sub.days_remaining ?? 0} ${sub.days_remaining === 1 ? "día" : "días"} restantes`}
              detail={`Vence el ${formatDate(sub.trial_ends_at)}. Activa tu plan antes para no perder el acceso.`}
            />
          )}
          {sub.status === "active" && (
            <Row
              icon={<CheckCircle2 size={18} className="text-emerald-600" />}
              title="Suscripción activa"
              detail={`Próxima renovación: ${formatDate(sub.current_period_end)}.`}
            />
          )}
          {(sub.status === "past_due" || sub.status === "canceled") && (
            <Row
              icon={<AlertTriangle size={18} className="text-red-500" />}
              title={sub.status === "past_due" ? "Pago pendiente" : "Suscripción cancelada"}
              detail="Activa tu plan para reanudar el acceso completo."
            />
          )}

          {sub.card_last4 && (
            <Row
              icon={<CreditCard size={18} className="text-slate-400" />}
              title={`${sub.card_brand || "Tarjeta"} •••• ${sub.card_last4}`}
              detail="Método de pago registrado."
            />
          )}
        </div>

        {/* Acción */}
        {showActivate && (
          <div className="px-5 pb-5">
            {isAdmin ? (
              <Button onClick={handleActivate} loading={checkout.isPending} icon={<CreditCard size={16} />}>
                {sub.status === "trialing" ? "Activar suscripción" : "Renovar suscripción"}
              </Button>
            ) : (
              <p className="text-sm text-slate-500">
                Solo el administrador del gimnasio puede gestionar el pago.
              </p>
            )}
            {!culqiPublicKey && isAdmin && (
              <p className="text-xs text-slate-400 mt-2">
                Modo prueba: el cobro se simula. Configura Culqi para cobrar de verdad.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="shrink-0 mt-0.5">{icon}</span>
      <div>
        <p className="text-sm font-medium text-slate-800">{title}</p>
        <p className="text-sm text-slate-500">{detail}</p>
      </div>
    </div>
  );
}
