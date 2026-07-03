import { useState, type FormEvent } from "react";
import { UserCog, Plus, Pencil, UserX, AlertCircle, ShieldCheck, Dumbbell } from "lucide-react";
import {
  useStaff,
  useCreateStaff,
  useUpdateStaff,
  useDeactivateStaff,
  type StaffMember,
  type StaffFormData,
} from "@/api/staff";
import { useAuthStore } from "@/store/authStore";
import { toast } from "@/store/toastStore";
import { parseApiError } from "@/lib/apiErrors";
import { cn } from "@/lib/utils";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

const ROLE_LABELS: Record<string, string> = {
  superadmin: "Superadmin",
  admin: "Administrador",
  trainer: "Entrenador",
};

const ROLE_BADGES: Record<string, string> = {
  superadmin: "bg-slate-900 text-white",
  admin: "bg-blue-100 text-blue-700",
  trainer: "bg-emerald-100 text-emerald-700",
};

const STAFF_FIELDS = ["first_name", "last_name", "email", "phone", "role", "password"] as const;

type FieldErrors = Partial<Record<(typeof STAFF_FIELDS)[number], string>>;

const EMPTY: StaffFormData = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  role: "trainer",
  password: "",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// ── Modal crear / editar ─────────────────────────────────────────────────────

function StaffModal({ member, onClose }: { member: StaffMember | null; onClose: () => void }) {
  const isEdit = !!member;
  const createMutation = useCreateStaff();
  const updateMutation = useUpdateStaff(member?.id ?? "");
  const mutation = isEdit ? updateMutation : createMutation;

  const [form, setForm] = useState<StaffFormData>(
    member
      ? {
          first_name: member.first_name,
          last_name: member.last_name,
          email: member.email,
          phone: member.phone,
          role: member.role === "admin" ? "admin" : "trainer",
          password: "",
        }
      : EMPTY
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");

  const set = <K extends keyof StaffFormData>(key: K, value: StaffFormData[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function validate(): boolean {
    const e: FieldErrors = {};
    if (!form.first_name.trim()) e.first_name = "El nombre es obligatorio.";
    if (!form.last_name.trim()) e.last_name = "El apellido es obligatorio.";
    if (!form.email.trim()) e.email = "El email es obligatorio.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Email inválido.";
    if (form.phone.trim() && !/^\d{9}$/.test(form.phone.trim()))
      e.phone = "El teléfono debe tener exactamente 9 dígitos.";
    if (!isEdit && (form.password ?? "").length < 8)
      e.password = "Mínimo 8 caracteres.";
    if (isEdit && form.password && form.password.length < 8)
      e.password = "Mínimo 8 caracteres (o deja el campo vacío para no cambiarla).";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setFormError("");
    if (!validate()) return;
    try {
      await mutation.mutateAsync(form);
      toast.success(isEdit ? "Cambios guardados." : `Cuenta creada para ${form.first_name}.`);
      onClose();
    } catch (err: unknown) {
      const { fields, general } = parseApiError(err, STAFF_FIELDS);
      setErrors(fields as FieldErrors);
      setFormError(general);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? "Editar miembro del equipo" : "Nuevo miembro del equipo"}
      icon={<UserCog size={18} className="text-blue-600" />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} loading={mutation.isPending}>
            {isEdit ? "Guardar cambios" : "Crear cuenta"}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Nombre"
            value={form.first_name}
            onChange={(e) => set("first_name", e.target.value)}
            error={errors.first_name}
          />
          <Input
            label="Apellido"
            value={form.last_name}
            onChange={(e) => set("last_name", e.target.value)}
            error={errors.last_name}
          />
        </div>

        <Input
          label="Email (será su usuario)"
          type="email"
          value={form.email}
          onChange={(e) => set("email", e.target.value)}
          placeholder="persona@tugym.com"
          error={errors.email}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Teléfono (opcional)"
            type="tel"
            maxLength={9}
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            error={errors.phone}
          />
          <Select
            label="Rol"
            value={form.role}
            onChange={(e) => set("role", e.target.value as "admin" | "trainer")}
          >
            <option value="trainer">Entrenador / Recepción</option>
            <option value="admin">Administrador</option>
          </Select>
        </div>

        <div className="bg-slate-50 rounded-xl px-3 py-2.5 text-xs text-slate-500 flex items-start gap-2">
          <ShieldCheck size={14} className="shrink-0 mt-0.5 text-slate-400" />
          <span>
            <strong className="text-slate-600">Entrenador / Recepción</strong> puede registrar
            check-ins y ver clientes, pero no cobrar ni ver la caja.{" "}
            <strong className="text-slate-600">Administrador</strong> tiene acceso completo al gimnasio.
          </span>
        </div>

        <Input
          label={isEdit ? "Nueva contraseña (vacío = no cambiar)" : "Contraseña inicial"}
          type="password"
          value={form.password ?? ""}
          onChange={(e) => set("password", e.target.value)}
          placeholder="Mínimo 8 caracteres"
          autoComplete="new-password"
          error={errors.password}
        />

        {formError && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        {/* Permite enviar con Enter aunque los botones vivan en el footer del modal */}
        <button type="submit" className="hidden" aria-hidden />
      </form>
    </Modal>
  );
}

// ── Página ───────────────────────────────────────────────────────────────────

export default function StaffPage() {
  const currentUser = useAuthStore((s) => s.user);
  const { data: staff, isLoading, isError } = useStaff();

  const [modal, setModal] = useState<{ open: boolean; member: StaffMember | null }>({
    open: false,
    member: null,
  });
  const [deactivating, setDeactivating] = useState<StaffMember | null>(null);
  const deactivateMutation = useDeactivateStaff();

  const confirmDeactivate = async () => {
    if (!deactivating) return;
    try {
      await deactivateMutation.mutateAsync(deactivating.id);
      toast.success(`${deactivating.first_name} ya no tiene acceso al sistema.`);
      setDeactivating(null);
    } catch (err) {
      const { general } = parseApiError(err);
      toast.error(general || "No se pudo desactivar la cuenta.");
      setDeactivating(null);
    }
  };

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <UserCog size={13} className="text-blue-600" /> Equipo
          </span>
        }
        title="Tu equipo"
        subtitle="Cada persona con su propia cuenta: sabrás quién cobró y quién registró cada entrada."
        actions={
          <Button onClick={() => setModal({ open: true, member: null })} icon={<Plus size={16} />}>
            Nuevo miembro
          </Button>
        }
      />

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-slate-500 text-left">
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium hidden sm:table-cell">Email</th>
              <th className="px-4 py-3 font-medium">Rol</th>
              <th className="px-4 py-3 font-medium hidden md:table-cell">Alta</th>
              <th className="px-4 py-3 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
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
                  Error al cargar el equipo.
                </td>
              </tr>
            ) : !staff || staff.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <div className="px-4 py-16 flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                      <UserCog size={22} className="text-slate-400" />
                    </div>
                    <p className="text-slate-700 font-medium">Todavía trabajas solo</p>
                    <p className="text-sm text-slate-500 mt-1 mb-4 max-w-xs">
                      Crea cuentas para tu recepción y entrenadores en vez de compartir tu contraseña.
                    </p>
                    <Button onClick={() => setModal({ open: true, member: null })} icon={<Plus size={16} />}>
                      Nuevo miembro
                    </Button>
                  </div>
                </td>
              </tr>
            ) : (
              staff.map((s) => {
                const isSelf = s.id === currentUser?.id;
                return (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {s.first_name} {s.last_name}
                        {isSelf && <span className="ml-2 text-xs text-slate-400">(tú)</span>}
                      </p>
                      <p className="text-xs text-slate-400 sm:hidden">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">{s.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
                          ROLE_BADGES[s.role] ?? "bg-slate-100 text-slate-600"
                        )}
                      >
                        {s.role === "trainer" && <Dumbbell size={11} />}
                        {ROLE_LABELS[s.role] ?? s.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 tabular-nums hidden md:table-cell">
                      {formatDate(s.date_joined)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* El modal solo maneja admin/trainer: editar un superadmin
                            desde aquí degradaría su rol sin querer. */}
                        {s.role !== "superadmin" && (
                          <button
                            onClick={() => setModal({ open: true, member: s })}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                            title="Editar"
                            aria-label={`Editar a ${s.first_name} ${s.last_name}`}
                          >
                            <Pencil size={15} />
                          </button>
                        )}
                        {!isSelf && s.role !== "superadmin" && (
                          <button
                            onClick={() => setDeactivating(s)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60"
                            title="Desactivar cuenta"
                            aria-label={`Desactivar a ${s.first_name} ${s.last_name}`}
                          >
                            <UserX size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modal.open && (
        <StaffModal member={modal.member} onClose={() => setModal({ open: false, member: null })} />
      )}

      <ConfirmDialog
        open={!!deactivating}
        title="Desactivar cuenta"
        message={`${deactivating?.first_name} ${deactivating?.last_name} perderá el acceso al sistema de inmediato. Sus registros históricos (pagos, check-ins) se conservan.`}
        confirmLabel="Desactivar"
        danger
        loading={deactivateMutation.isPending}
        onConfirm={confirmDeactivate}
        onClose={() => setDeactivating(null)}
      />
    </div>
  );
}
