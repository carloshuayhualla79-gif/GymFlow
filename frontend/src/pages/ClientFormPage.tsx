import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import {
  useClient,
  useCreateClient,
  useUpdateClient,
  type ClientFormData,
} from "@/api/clients";
import { parseApiError } from "@/lib/apiErrors";
import AssignMembershipModal from "@/components/memberships/AssignMembershipModal";

const CLIENT_FIELDS = [
  "first_name", "last_name", "document_type", "document_number",
  "birth_date", "phone", "email", "status", "notes", "photo_url",
] as const;

const DOCUMENT_TYPES = [
  { value: "dni", label: "DNI" },
  { value: "ce", label: "Carné de Extranjería" },
  { value: "passport", label: "Pasaporte" },
  { value: "ruc", label: "RUC" },
  { value: "other", label: "Otro" },
];

const EMPTY: ClientFormData = {
  first_name: "",
  last_name: "",
  document_type: "dni",
  document_number: "",
  birth_date: null,
  phone: "",
  email: "",
  status: "active",
  notes: "",
  photo_url: "",
};

type FieldErrors = Partial<Record<keyof ClientFormData, string>>;

export default function ClientFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();

  const { data: existing, isLoading: loadingClient } = useClient(id);
  const createMutation = useCreateClient();
  const updateMutation = useUpdateClient(id ?? "");
  const mutation = isEdit ? updateMutation : createMutation;

  const [form, setForm] = useState<ClientFormData>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");

  // Cliente recién creado → abre el modal de asignar membresía.
  const [newClientId, setNewClientId] = useState<string | null>(null);

  // Pre-rellenar en modo edición cuando el cliente carga
  // (ajuste en fase de render, sin useEffect).
  const [loadedId, setLoadedId] = useState<string | null>(null);
  if (existing && existing.id !== loadedId) {
    setLoadedId(existing.id);
    setForm({
      first_name: existing.first_name,
      last_name: existing.last_name,
      document_type: existing.document_type,
      document_number: existing.document_number,
      birth_date: existing.birth_date,
      phone: existing.phone,
      email: existing.email,
      status: existing.status,
      notes: existing.notes,
      photo_url: existing.photo_url,
    });
  }

  const setField = <K extends keyof ClientFormData>(
    key: K,
    value: ClientFormData[K]
  ) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function validate(): boolean {
    const e: FieldErrors = {};
    if (!form.first_name.trim()) e.first_name = "El nombre es obligatorio.";
    if (!form.last_name.trim()) e.last_name = "El apellido es obligatorio.";
    if (!form.document_number.trim())
      e.document_number = "El número de documento es obligatorio.";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Email inválido.";
    if (form.birth_date && form.birth_date > new Date().toISOString().slice(0, 10))
      e.birth_date = "La fecha no puede estar en el futuro.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setFormError("");
    if (!validate()) return;

    const payload: ClientFormData = {
      ...form,
      birth_date: form.birth_date || null,
    };

    try {
      const saved = await mutation.mutateAsync(payload);
      // La caché de clientes se invalida en el hook → aparece en el listado.
      if (isEdit) {
        navigate("/clients", { replace: true });
      } else {
        // Cliente nuevo: ofrecer asignar una membresía antes de salir.
        setNewClientId(saved.id);
      }
    } catch (err: unknown) {
      const { fields, general } = parseApiError(err, CLIENT_FIELDS);
      setErrors(fields as FieldErrors);
      setFormError(general);
    }
  };

  if (isEdit && loadingClient) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-400">
        <Loader2 className="animate-spin" size={24} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-4"
      >
        <ArrowLeft size={16} />
        Volver
      </button>

      <h2 className="text-xl font-semibold text-slate-800 mb-6">
        {isEdit ? "Editar cliente" : "Nuevo cliente"}
      </h2>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Nombre" error={errors.first_name} required>
            <input
              type="text"
              value={form.first_name}
              onChange={(e) => setField("first_name", e.target.value)}
              className={inputCls(!!errors.first_name)}
            />
          </Field>
          <Field label="Apellido" error={errors.last_name} required>
            <input
              type="text"
              value={form.last_name}
              onChange={(e) => setField("last_name", e.target.value)}
              className={inputCls(!!errors.last_name)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Tipo de documento">
            <select
              value={form.document_type}
              onChange={(e) => setField("document_type", e.target.value)}
              className={inputCls(false)}
            >
              {DOCUMENT_TYPES.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Número de documento" error={errors.document_number} required>
              <input
                type="text"
                value={form.document_number}
                onChange={(e) => setField("document_number", e.target.value)}
                className={inputCls(!!errors.document_number)}
              />
            </Field>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Teléfono" error={errors.phone}>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setField("phone", e.target.value)}
              className={inputCls(!!errors.phone)}
            />
          </Field>
          <Field label="Email" error={errors.email}>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              className={inputCls(!!errors.email)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Fecha de nacimiento" error={errors.birth_date}>
            <input
              type="date"
              value={form.birth_date ?? ""}
              onChange={(e) => setField("birth_date", e.target.value || null)}
              className={inputCls(!!errors.birth_date)}
            />
          </Field>
          <Field label="Estado">
            <select
              value={form.status}
              onChange={(e) =>
                setField("status", e.target.value as ClientFormData["status"])
              }
              className={inputCls(false)}
            >
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
            </select>
          </Field>
        </div>

        <Field label="Foto (URL)" error={errors.photo_url}>
          <input
            type="url"
            value={form.photo_url}
            onChange={(e) => setField("photo_url", e.target.value)}
            placeholder="https://…"
            className={inputCls(!!errors.photo_url)}
          />
        </Field>

        <Field label="Notas" error={errors.notes}>
          <textarea
            value={form.notes}
            onChange={(e) => setField("notes", e.target.value)}
            rows={3}
            className={inputCls(!!errors.notes)}
          />
        </Field>

        {formError && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            {mutation.isPending && <Loader2 className="animate-spin" size={16} />}
            {isEdit ? "Guardar cambios" : "Crear cliente"}
          </button>
        </div>
      </form>

      {/* Tras crear un cliente nuevo, ofrecer asignarle una membresía.
          Cancelar = sin membresía; ambas opciones llevan al listado. */}
      {newClientId && (
        <AssignMembershipModal
          open={!!newClientId}
          clientId={newClientId}
          hasActiveMembership={false}
          mode="assign"
          onClose={() => {
            setNewClientId(null);
            navigate("/clients", { replace: true });
          }}
        />
      )}
    </div>
  );
}

function inputCls(hasError: boolean): string {
  return [
    "w-full px-3 py-2 border rounded-lg text-sm bg-white",
    "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
    hasError ? "border-red-400" : "border-slate-300",
  ].join(" ");
}

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
