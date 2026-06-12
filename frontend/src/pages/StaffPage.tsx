import { useState } from "react";
import {
  Users,
  UserPlus,
  Pencil,
  UserX,
  Shield,
  Dumbbell,
  Mail,
  Phone,
} from "lucide-react";
import {
  useStaff,
  useDeactivateStaff,
  type Staff,
  type StaffRole,
} from "@/api/staff";
import { useAuthStore } from "@/store/authStore";
import StaffModal from "@/components/staff/StaffModal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { toast } from "@/store/toastStore";

const ROLE_BADGE: Record<StaffRole, { label: string; cls: string; icon: React.ReactNode }> = {
  superadmin: {
    label: "Superadmin",
    cls: "bg-purple-100 text-purple-700",
    icon: <Shield size={12} />,
  },
  admin: {
    label: "Administrador",
    cls: "bg-blue-100 text-blue-700",
    icon: <Shield size={12} />,
  },
  trainer: {
    label: "Entrenador",
    cls: "bg-emerald-100 text-emerald-700",
    icon: <Dumbbell size={12} />,
  },
};

function initials(s: Staff) {
  return `${s.first_name.charAt(0)}${s.last_name.charAt(0)}`.toUpperCase();
}

export default function StaffPage() {
  const { data: staff, isLoading, isError } = useStaff();
  const deactivate = useDeactivateStaff();
  const currentUser = useAuthStore((s) => s.user);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [toDeactivate, setToDeactivate] = useState<Staff | null>(null);

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(s: Staff) {
    setEditing(s);
    setModalOpen(true);
  }

  async function confirmDeactivate() {
    if (!toDeactivate) return;
    try {
      await deactivate.mutateAsync(toDeactivate.id);
      toast.success("Usuario desactivado");
      setToDeactivate(null);
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail ?? "No se pudo desactivar.");
      setToDeactivate(null);
    }
  }

  return (
    <div className="max-w-4xl">
      {/* Cabecera */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Users size={22} className="text-blue-600" />
          <h2 className="text-xl font-semibold text-slate-800">Staff</h2>
          {staff && (
            <span className="text-sm text-slate-400 ml-1">
              ({staff.length} {staff.length === 1 ? "usuario" : "usuarios"})
            </span>
          )}
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg transition-colors"
        >
          <UserPlus size={16} />
          Nuevo usuario
        </button>
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500">
          No se pudo cargar el equipo.
        </div>
      ) : !staff || staff.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Users size={32} className="mx-auto text-slate-300 mb-2" />
          <p className="text-slate-600 font-medium">Aún no hay usuarios</p>
          <p className="text-slate-400 text-sm mt-1">Crea tu primer entrenador o administrador.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {staff.map((s) => {
            const badge = ROLE_BADGE[s.role];
            const isMe = s.id === currentUser?.id;
            return (
              <div
                key={s.id}
                className="flex items-center gap-4 bg-white border border-slate-200 rounded-xl p-4"
              >
                <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-semibold shrink-0">
                  {initials(s)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-slate-800">
                      {s.first_name} {s.last_name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${badge.cls}`}
                    >
                      {badge.icon}
                      {badge.label}
                    </span>
                    {isMe && (
                      <span className="text-xs text-slate-400">(tú)</span>
                    )}
                    {!s.is_active && (
                      <span className="text-xs font-medium bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                        Inactivo
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-1 text-xs text-slate-400">
                    <span className="flex items-center gap-1 truncate">
                      <Mail size={12} /> {s.email}
                    </span>
                    {s.phone && (
                      <span className="flex items-center gap-1">
                        <Phone size={12} /> {s.phone}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEdit(s)}
                    title="Editar"
                    className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <Pencil size={16} />
                  </button>
                  {!isMe && s.is_active && (
                    <button
                      onClick={() => setToDeactivate(s)}
                      title="Desactivar"
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <UserX size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal crear/editar */}
      <StaffModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        staff={editing}
      />

      {/* Confirmar desactivación */}
      <ConfirmDialog
        open={!!toDeactivate}
        title="Desactivar usuario"
        message={
          toDeactivate
            ? `¿Seguro que deseas desactivar a ${toDeactivate.first_name} ${toDeactivate.last_name}? Perderá el acceso al sistema.`
            : ""
        }
        confirmLabel="Desactivar"
        danger
        loading={deactivate.isPending}
        onConfirm={confirmDeactivate}
        onClose={() => setToDeactivate(null)}
      />
    </div>
  );
}
