import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, CheckCircle2, CreditCard } from "lucide-react";
import { useExpiringMemberships } from "@/api/plans";
import { useAuthStore } from "@/store/authStore";
import AssignMembershipModal from "@/components/memberships/AssignMembershipModal";
import type { ExpiringMembership } from "@/types/membership";

function dayLabel(days: number): { text: string; cls: string } {
  if (days <= 0) return { text: "Vence hoy", cls: "bg-red-100 text-red-700" };
  if (days === 1) return { text: "1 día", cls: "bg-amber-100 text-amber-700" };
  return { text: `${days} días`, cls: "bg-amber-100 text-amber-700" };
}

export default function ExpiringWidget() {
  const { data, isLoading, isError } = useExpiringMemberships();
  const role = useAuthStore((s) => s.user?.role ?? "trainer");
  const isAdmin = role === "admin" || role === "superadmin";
  const [payFor, setPayFor] = useState<ExpiringMembership | null>(null);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <CalendarClock size={18} className="text-amber-500" />
        <h3 className="text-sm font-semibold text-slate-700">
          Membresías por vencer
        </h3>
        {data && data.length > 0 && (
          <span className="text-xs font-medium bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
            {data.length}
          </span>
        )}
        <Link
          to="/memberships/expiring"
          className="ml-auto text-xs font-medium text-blue-700 hover:text-blue-800"
        >
          Ver todas
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-red-600 py-2">No se pudo cargar.</p>
      ) : !data || data.length === 0 ? (
        <div className="flex flex-col items-center text-center py-6">
          <CheckCircle2 size={28} className="text-emerald-500 mb-2" />
          <p className="text-sm font-medium text-slate-700">Todo al día ✓</p>
          <p className="text-xs text-slate-400">
            Ningún vencimiento en los próximos 7 días.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map((m) => {
            const badge = dayLabel(m.days_remaining);
            return (
              <li key={m.id} className="flex items-center gap-2 py-2.5">
                <Link
                  to={`/clients/${m.client}`}
                  className="flex items-center gap-3 flex-1 min-w-0 group"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate group-hover:text-blue-600 transition-colors">
                      {m.client_name}
                    </p>
                    {m.plan_name && (
                      <p className="text-xs text-slate-400 truncate">
                        {m.plan_name}
                      </p>
                    )}
                  </div>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${badge.cls}`}
                  >
                    {badge.text}
                  </span>
                </Link>
                {isAdmin && (
                  <button
                    onClick={() => setPayFor(m)}
                    title="Registrar pago"
                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                  >
                    <CreditCard size={16} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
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
