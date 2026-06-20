import { cn } from "@/lib/utils";
import type { ActiveMembership } from "@/types/client";

interface Props {
  membership: ActiveMembership | null;
}

/** Badge verde/amarillo/rojo según el estado de la membresía vigente. */
export default function MembershipBadge({ membership }: Props) {
  let label: string;
  let className: string;

  if (!membership) {
    // Sin membresía registrada se trata igual que vencida: solo existen
    // dos estados de cara al usuario, "Activa" y "Vencida".
    label = "Vencida";
    className = "bg-red-100 text-red-700";
  } else if (
    membership.status === "expired" ||
    membership.status === "cancelled" ||
    membership.days_remaining < 0
  ) {
    label = "Vencida";
    className = "bg-red-100 text-red-700";
  } else if (membership.status === "frozen") {
    label = "Congelada";
    className = "bg-sky-100 text-sky-700";
  } else if (membership.days_remaining <= 7) {
    label =
      membership.days_remaining === 0
        ? "Vence hoy"
        : `Vence en ${membership.days_remaining}d`;
    className = "bg-amber-100 text-amber-700";
  } else {
    label = "Activa";
    className = "bg-emerald-100 text-emerald-700";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium",
        className
      )}
    >
      {label}
    </span>
  );
}
