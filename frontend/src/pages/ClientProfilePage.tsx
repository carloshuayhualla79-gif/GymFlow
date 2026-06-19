import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Pencil,
  Dumbbell,
  CheckSquare,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Receipt,
} from "lucide-react";
import { downloadReceipt } from "@/lib/receipt";
import { useClient } from "@/api/clients";
import { useClientAttendances, useClientPayments } from "@/api/activity";
import { PAYMENT_METHODS } from "@/api/payments";
import { useAuthStore } from "@/store/authStore";
import MembershipBadge from "@/components/clients/MembershipBadge";
import AssignMembershipModal from "@/components/memberships/AssignMembershipModal";
import Button from "@/components/ui/Button";
import { parseDateOnly } from "@/lib/utils";

/** Para timestamps completos (ej. `payment.created_at`), que ya traen offset de zona. */
function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Para fechas sin hora (ej. `birth_date`, `start_date`, `end_date`): evita que
 * se interpreten como medianoche UTC y se muestren un día antes en Lima. */
function formatDateOnly(iso: string | null): string {
  if (!iso) return "—";
  return parseDateOnly(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const METHOD_LABELS: Record<string, string> = Object.fromEntries(
  PAYMENT_METHODS.map((m) => [m.value, m.label])
);

export default function ClientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.user?.role ?? "trainer");
  const gymName = useAuthStore((s) => s.user?.gym_name);
  const isAdmin = role === "admin" || role === "superadmin";

  const [membershipOpen, setMembershipOpen] = useState(false);

  const { data: client, isLoading, isError } = useClient(id);
  const { data: attendances } = useClientAttendances(id, 5);
  const { data: payments } = useClientPayments(id, 3);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="animate-spin" size={24} />
      </div>
    );
  }

  if (isError || !client) {
    return (
      <div className="text-center py-20">
        <p className="text-slate-600">No se pudo cargar el cliente.</p>
        <button
          onClick={() => navigate("/clients")}
          className="mt-3 text-blue-600 hover:underline text-sm"
        >
          Volver al listado
        </button>
      </div>
    );
  }

  const m = client.active_membership;
  const hasActiveMembership =
    m !== null && m.status === "active" && m.days_remaining >= 0;
  // Un solo flujo: registrar el pago de un plan crea/renueva la membresía.
  // Si el cliente ya tuvo un plan, lo preseleccionamos (renovación).
  const canRenew = !!m?.plan_id;
  const membershipActionLabel = canRenew ? "Renovar membresía" : "Registrar membresía";

  return (
    <div className="max-w-4xl">
      <button
        onClick={() => navigate("/clients")}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-4 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 rounded"
      >
        <ArrowLeft size={16} />
        Clientes
      </button>

      {/* Cabecera */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-lg font-semibold font-display">
            {client.first_name.charAt(0)}
            {client.last_name.charAt(0)}
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-800 leading-tight">
              {client.full_name}
            </h2>
            <p className="text-sm text-slate-500 font-mono">
              {client.client_code}
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          onClick={() => navigate(`/clients/${client.id}/edit`)}
          icon={<Pencil size={15} />}
        >
          Editar
        </Button>
      </div>

      {/* Acciones rápidas (según permisos) */}
      <div className="flex flex-wrap gap-2 mb-6">
        {isAdmin && (
          <ActionButton
            icon={canRenew ? <RefreshCw size={16} /> : <Dumbbell size={16} />}
            label={membershipActionLabel}
            onClick={() => setMembershipOpen(true)}
          />
        )}
        <ActionButton
          icon={<CheckSquare size={16} />}
          label="Registrar check-in"
          onClick={() => navigate("/attendance")}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Datos personales */}
        <Card title="Datos personales" className="lg:col-span-1">
          <DataRow label="Documento" value={`${client.document_type.toUpperCase()} ${client.document_number}`} />
          <DataRow label="Teléfono" value={client.phone || "—"} />
          <DataRow label="Email" value={client.email || "—"} />
          <DataRow label="Nacimiento" value={formatDateOnly(client.birth_date)} />
          <DataRow
            label="Estado"
            value={client.status === "active" ? "Activo" : "Inactivo"}
          />
          {client.notes && (
            <div className="pt-2">
              <p className="text-xs text-slate-400 mb-0.5">Notas</p>
              <p className="text-sm text-slate-600">{client.notes}</p>
            </div>
          )}
        </Card>

        {/* Membresía + actividad */}
        <div className="lg:col-span-2 space-y-5">
          {/* Membresía activa */}
          <Card title="Membresía">
            {hasActiveMembership && m ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-800">
                    {m.plan_name ?? "Plan"}
                  </span>
                  <MembershipBadge membership={m} />
                </div>
                <DataRow label="Inicio" value={formatDateOnly(m.start_date)} />
                <DataRow label="Vencimiento" value={formatDateOnly(m.end_date)} />
                <DataRow
                  label="Días restantes"
                  value={`${m.days_remaining} ${m.days_remaining === 1 ? "día" : "días"}`}
                />
              </div>
            ) : (
              <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <AlertTriangle size={18} className="text-amber-500 shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-amber-800">
                    Sin membresía activa
                  </p>
                  <p className="text-xs text-amber-700">
                    Este cliente no tiene una membresía vigente.
                  </p>
                </div>
                {isAdmin && (
                  <button
                    onClick={() => setMembershipOpen(true)}
                    className="text-sm font-medium bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60"
                  >
                    {canRenew ? "Renovar" : "Asignar"}
                  </button>
                )}
              </div>
            )}
          </Card>

          {/* Últimas asistencias */}
          <Card title="Últimas asistencias">
            {!attendances ? (
              <SkeletonLines />
            ) : attendances.length === 0 ? (
              <EmptyLine text="Sin asistencias registradas." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {attendances.map((a) => (
                  <li
                    key={a.id}
                    className="py-2 flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-700">
                      {formatDateTime(a.check_in_time)}
                    </span>
                    <span className="text-xs text-slate-400 capitalize">
                      {a.check_in_method}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Últimos pagos */}
          <Card title="Últimos pagos">
            {!payments ? (
              <SkeletonLines />
            ) : payments.length === 0 ? (
              <EmptyLine text="Sin pagos registrados." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <li
                    key={p.id}
                    className="py-2 flex items-center justify-between text-sm"
                  >
                    <div>
                      <span className="font-medium text-slate-800">
                        {p.currency} {p.amount}
                      </span>
                      {p.plan_name && (
                        <span className="text-slate-400 ml-2">{p.plan_name}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs text-slate-500">
                          {METHOD_LABELS[p.method] ?? p.method}
                        </span>
                        <p className="text-xs text-slate-400">
                          {formatDate(p.created_at)}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          downloadReceipt(p, {
                            gymName,
                            clientName: client.full_name,
                            clientDoc: `${client.document_type.toUpperCase()} ${client.document_number}`,
                          })
                        }
                        title="Descargar recibo"
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Receipt size={15} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {client && (
        // Flujo único: registra el pago de un plan y, con ello, crea o renueva
        // la membresía. Si ya tuvo un plan, llega preseleccionado (renovación).
        <AssignMembershipModal
          open={membershipOpen}
          onClose={() => setMembershipOpen(false)}
          clientId={client.id}
          hasActiveMembership={hasActiveMembership}
          mode="payment"
          defaultPlanId={m?.plan_id ?? undefined}
          title={membershipActionLabel}
        />
      )}
    </div>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button onClick={onClick} icon={icon}>
      {label}
    </Button>
  );
}

function Card({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-slate-200 rounded-2xl p-5 ${className}`}>
      <h3 className="text-sm font-semibold text-slate-700 mb-3">{title}</h3>
      {children}
    </div>
  );
}

function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm py-1">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-700 text-right">{value}</span>
    </div>
  );
}

function SkeletonLines() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-4 bg-slate-100 rounded animate-pulse" />
      ))}
    </div>
  );
}

function EmptyLine({ text }: { text: string }) {
  return <p className="text-sm text-slate-400 py-2">{text}</p>;
}
