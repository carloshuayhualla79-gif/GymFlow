import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CheckCircle2, CreditCard, ChevronRight } from "lucide-react";
import { useExpiringMemberships } from "@/api/plans";
import { useAuthStore } from "@/store/authStore";
import AssignMembershipModal from "@/components/memberships/AssignMembershipModal";
import PageHeader from "@/components/ui/PageHeader";
import type { ExpiringMembership } from "@/types/membership";

function dayBadge(days: number): { text: string; cls: string } {
  if (days <= 0) return { text: "Vence hoy", cls: "bg-red-100 text-red-700" };
  if (days === 1) return { text: "1 día", cls: "bg-amber-100 text-amber-700" };
  return { text: `${days} días`, cls: "bg-amber-100 text-amber-700" };
}

function formatDate(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const RANGE_OPTIONS = [
  { days: 7, label: "7 días" },
  { days: 15, label: "15 días" },
  { days: 30, label: "1 mes" },
] as const;

export default function ExpiringMembershipsPage() {
  const [days, setDays] = useState<number>(7);
  const { data, isLoading, isError } = useExpiringMemberships(days);
  const role = useAuthStore((s) => s.user?.role ?? "trainer");
  const isAdmin = role === "admin" || role === "superadmin";
  const [payFor, setPayFor] = useState<ExpiringMembership | null>(null);

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock size={13} className="text-amber-500" /> Alertas
          </span>
        }
        title={
          <span className="inline-flex items-center gap-2">
            Membresías por vencer
            {data && data.length > 0 && (
              <span className="text-xs font-medium bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full tabular-nums align-middle">
                {data.length}
              </span>
            )}
          </span>
        }
        subtitle={`Personas cuya membresía vence en los próximos ${days} días. Registra su pago para renovar.`}
      />

      {/* Selector de rango */}
      <div className="flex items-center gap-2 mb-4">
        {RANGE_OPTIONS.map((opt) => (
          <button
            key={opt.days}
            onClick={() => setDays(opt.days)}
            className={`text-sm font-medium px-3.5 py-1.5 rounded-full border transition-colors ${
              days === opt.days
                ? "bg-blue-600 border-blue-600 text-white"
                : "bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-red-600">
          No se pudo cargar la lista.
        </div>
      ) : !data || data.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 flex flex-col items-center text-center">
          <CheckCircle2 size={32} className="text-emerald-500 mb-2" />
          <p className="text-slate-700 font-medium">Todo al día ✓</p>
          <p className="text-sm text-slate-400 mt-1">
            Ningún vencimiento en los próximos {days} días.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {data.map((m) => {
              const badge = dayBadge(m.days_remaining);
              return (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors">
                  <Link
                    to={`/clients/${m.client}`}
                    className="flex items-center gap-3 flex-1 min-w-0 group"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate group-hover:text-blue-600 transition-colors">
                        {m.client_name}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {m.client_code}
                        {m.plan_name ? ` · ${m.plan_name}` : ""}
                      </p>
                    </div>
                    <div className="text-right hidden sm:block">
                      <p className="text-xs text-slate-400">Vence</p>
                      <p className="text-sm text-slate-600 tabular-nums">{formatDate(m.end_date)}</p>
                    </div>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${badge.cls}`}
                    >
                      {badge.text}
                    </span>
                  </Link>

                  {isAdmin ? (
                    <button
                      onClick={() => setPayFor(m)}
                      className="flex items-center gap-1.5 text-xs font-medium text-blue-700 border border-slate-200 hover:border-blue-300 hover:bg-blue-50 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <CreditCard size={15} />
                      Registrar pago
                    </button>
                  ) : (
                    <Link
                      to={`/clients/${m.client}`}
                      className="p-1.5 text-slate-300 hover:text-blue-600 rounded-md"
                      title="Ver perfil"
                    >
                      <ChevronRight size={18} />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {payFor && (
        <AssignMembershipModal
          open={!!payFor}
          onClose={() => setPayFor(null)}
          clientId={payFor.client}
          hasActiveMembership
          mode="payment"
        />
      )}
    </div>
  );
}
