import { Link } from "react-router-dom";
import { Clock, AlertTriangle } from "lucide-react";
import { useSubscription } from "@/api/billing";
import { useAuthStore } from "@/store/authStore";
import SubscriptionPage from "@/pages/SubscriptionPage";

/**
 * Controla el acceso operativo según la suscripción del gimnasio.
 * - Admin/entrenador con suscripción no usable → muro de pago (bloquea todo).
 * - Trialing / pago pendiente en gracia → deja pasar pero muestra un aviso.
 * - Superadmin (dueño de plataforma) nunca se bloquea.
 */
export default function SubscriptionGate({ children }: { children: React.ReactNode }) {
  const role = useAuthStore((s) => s.user?.role);
  const gated = role === "admin" || role === "trainer";

  const { data: sub } = useSubscription(gated);

  if (!gated || !sub) return <>{children}</>;

  if (!sub.is_usable) {
    // Muro de pago: reemplaza el contenido hasta que se active la suscripción.
    return <SubscriptionPage blocked />;
  }

  const showTrial = sub.status === "trialing";
  const showPastDue = sub.status === "past_due"; // usable = dentro de la gracia

  return (
    <>
      {(showTrial || showPastDue) && (
        <Link
          to="/suscripcion"
          className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition-colors ${
            showPastDue
              ? "bg-red-50 border-red-200 text-red-800 hover:bg-red-100"
              : "bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100"
          }`}
        >
          {showPastDue ? <AlertTriangle size={16} /> : <Clock size={16} />}
          <span className="font-medium">
            {showPastDue
              ? "Tu pago está pendiente. Renueva para no perder el acceso."
              : `Te quedan ${sub.days_remaining ?? 0} ${sub.days_remaining === 1 ? "día" : "días"} de prueba.`}
          </span>
          <span className="ml-auto font-semibold underline underline-offset-2">
            {showPastDue ? "Renovar" : "Activar plan"}
          </span>
        </Link>
      )}
      {children}
    </>
  );
}
