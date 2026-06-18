import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  AlertOctagon,
  AlertTriangle,
  Clock,
  CreditCard,
  ChevronRight,
  ThumbsUp,
} from "lucide-react";
import { useDashboardAlerts, type DashboardAlert, type AlertPriority } from "@/api/dashboard";
import { useAuthStore } from "@/store/authStore";
import AssignMembershipModal from "@/components/memberships/AssignMembershipModal";

const PRIORITY_STYLE: Record<
  AlertPriority,
  { border: string; iconBg: string; icon: React.ReactNode; label: string }
> = {
  high: {
    border: "border-l-red-500",
    iconBg: "bg-red-100 text-red-600",
    icon: <AlertOctagon size={16} />,
    label: "Urgente",
  },
  medium: {
    border: "border-l-amber-400",
    iconBg: "bg-amber-100 text-amber-600",
    icon: <AlertTriangle size={16} />,
    label: "Pronto",
  },
  low: {
    border: "border-l-slate-300",
    iconBg: "bg-slate-100 text-slate-500",
    icon: <Clock size={16} />,
    label: "Seguimiento",
  },
};

export default function AlertsPanel() {
  const { data: alerts, isLoading } = useDashboardAlerts();
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.user?.role ?? "trainer");
  const isAdmin = role === "admin" || role === "superadmin";
  const [payFor, setPayFor] = useState<DashboardAlert | null>(null);

  const isExpiring = (a: DashboardAlert) =>
    a.type === "expiring_urgent" || a.type === "expiring_soon";

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Bell size={18} className="text-blue-600" />
        <h3 className="text-sm font-semibold text-slate-700">Alertas</h3>
        {alerts && alerts.length > 0 && (
          <span className="ml-auto text-xs font-medium bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
            {alerts.length}
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : !alerts || alerts.length === 0 ? (
        <div className="flex flex-col items-center text-center py-8">
          <ThumbsUp size={28} className="text-emerald-500 mb-2" />
          <p className="text-sm font-medium text-slate-700">Todo en orden 👍</p>
          <p className="text-xs text-slate-400">No hay alertas pendientes.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {alerts.map((alert, i) => {
            const style = PRIORITY_STYLE[alert.priority];
            return (
              <li
                key={`${alert.client_id}-${alert.type}-${i}`}
                className={`flex items-center gap-3 border border-slate-100 border-l-4 ${style.border} rounded-lg p-3 hover:bg-slate-50 transition-colors`}
              >
                <span className={`p-1.5 rounded-lg shrink-0 ${style.iconBg}`}>
                  {style.icon}
                </span>
                <p className="flex-1 min-w-0 text-sm text-slate-700">
                  {alert.message}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  {isAdmin && isExpiring(alert) && (
                    <button
                      onClick={() => setPayFor(alert)}
                      title="Registrar pago"
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                    >
                      <CreditCard size={16} />
                    </button>
                  )}
                  <button
                    onClick={() => navigate(`/clients/${alert.client_id}`)}
                    title="Ver cliente"
                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {payFor && (
        <AssignMembershipModal
          open={!!payFor}
          onClose={() => setPayFor(null)}
          clientId={payFor.client_id}
          hasActiveMembership
          mode="payment"
        />
      )}
    </div>
  );
}
