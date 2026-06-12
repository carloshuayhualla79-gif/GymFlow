import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import {
  useCreateStaff,
  useUpdateStaff,
  STAFF_ROLES,
  type Staff,
  type StaffFormData,
  type StaffRole,
} from "@/api/staff";
import { parseApiError } from "@/lib/apiErrors";
import { toast } from "@/store/toastStore";

const STAFF_FIELDS = ["first_name", "last_name", "email", "phone", "role", "password"] as const;

interface Props {
  open: boolean;
  onClose: () => void;
  /** Si se pasa, el modal está en modo edición. */
  staff?: Staff | null;
}

const EMPTY: StaffFormData = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  role: "trainer",
  password: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function StaffModal({ open, onClose, staff }: Props) {
  const isEdit = !!staff;
  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff(staff?.id ?? "");

  const [form, setForm] = useState<StaffFormData>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset al abrir o al cambiar de usuario (ajuste en fase de render, sin useEffect).
  const resetKey = `${open}|${staff?.id ?? "new"}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    if (open) {
      if (staff) {
        setForm({
          first_name: staff.first_name,
          last_name: staff.last_name,
          email: staff.email,
          phone: staff.phone ?? "",
          role: staff.role,
          password: "",
        });
      } else {
        setForm(EMPTY);
      }
      setErrors({});
    }
  }

  function set<K extends keyof StaffFormData>(key: K, value: StaffFormData[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!form.first_name.trim()) e.first_name = "Requerido";
    if (!form.last_name.trim()) e.last_name = "Requerido";
    if (!form.email.trim()) e.email = "Requerido";
    else if (!EMAIL_RE.test(form.email)) e.email = "Email inválido";
    if (!isEdit && (!form.password || form.password.length < 8)) {
      e.password = "Mínimo 8 caracteres";
    }
    if (isEdit && form.password && form.password.length < 8) {
      e.password = "Mínimo 8 caracteres";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!validate()) return;

    try {
      if (isEdit) {
        // No enviar password vacío en edición.
        const payload: Partial<StaffFormData> = {
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          role: form.role,
        };
        if (form.password) payload.password = form.password;
        await updateStaff.mutateAsync(payload);
        toast.success("Usuario actualizado");
      } else {
        await createStaff.mutateAsync({
          ...form,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
        });
        toast.success("Usuario creado");
      }
      onClose();
    } catch (err: unknown) {
      const { fields, general } = parseApiError(err, STAFF_FIELDS);
      setErrors(general ? { ...fields, non_field_errors: general } : fields);
    }
  }

  const pending = createStaff.isPending || updateStaff.isPending;

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Editar usuario" : "Nuevo usuario"}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre" error={errors.first_name} required>
            <input
              type="text"
              value={form.first_name}
              onChange={(e) => set("first_name", e.target.value)}
              className={inputCls(errors.first_name)}
            />
          </Field>
          <Field label="Apellido" error={errors.last_name} required>
            <input
              type="text"
              value={form.last_name}
              onChange={(e) => set("last_name", e.target.value)}
              className={inputCls(errors.last_name)}
            />
          </Field>
        </div>

        <Field label="Email" error={errors.email} required>
          <input
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            className={inputCls(errors.email)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Teléfono" error={errors.phone}>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              className={inputCls(errors.phone)}
            />
          </Field>
          <Field label="Rol" error={errors.role} required>
            <select
              value={form.role}
              onChange={(e) => set("role", e.target.value as StaffRole)}
              className={inputCls(errors.role) + " bg-white"}
            >
              {STAFF_ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label={isEdit ? "Nueva contraseña" : "Contraseña inicial"}
          error={errors.password}
          required={!isEdit}
          hint={isEdit ? "Dejar en blanco para no cambiarla" : undefined}
        >
          <input
            type="password"
            value={form.password}
            onChange={(e) => set("password", e.target.value)}
            placeholder={isEdit ? "••••••••" : "Mínimo 8 caracteres"}
            autoComplete="new-password"
            className={inputCls(errors.password)}
          />
        </Field>

        {errors.non_field_errors && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">
            {errors.non_field_errors}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={pending}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            {pending && <Loader2 className="animate-spin" size={16} />}
            {isEdit ? "Guardar cambios" : "Crear usuario"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function inputCls(error?: string) {
  return `w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 ${
    error
      ? "border-red-400 focus:ring-red-400"
      : "border-slate-300 focus:ring-blue-500"
  }`;
}

function Field({
  label,
  error,
  required,
  hint,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-600 mt-1">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-400 mt-1">{hint}</p>
      ) : null}
    </div>
  );
}
