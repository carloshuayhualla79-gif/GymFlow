import { useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, AlertCircle, Camera, Upload } from "lucide-react";
import {
  useClient,
  useCreateClient,
  useUpdateClient,
  useUploadClientPhoto,
  type ClientFormData,
} from "@/api/clients";
import { parseApiError } from "@/lib/apiErrors";
import AssignMembershipModal from "@/components/memberships/AssignMembershipModal";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import { localTodayISO, MIN_BIRTH_DATE } from "@/lib/utils";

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

// Largo exacto solo para documentos peruanos de formato fijo y numérico.
// CE no tiene un estándar único confiable y pasaporte/otro varían por país.
const DOC_EXACT_LENGTH: Record<string, number | undefined> = {
  dni: 8,
  ruc: 11,
};
const DOC_LABELS: Record<string, string> = {
  dni: "DNI",
  ce: "carné de extranjería",
  ruc: "RUC",
};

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

  // Subida de foto
  const uploadPhoto = useUploadClientPhoto();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState("");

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

  async function handlePhotoChange(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    ev.target.value = ""; // permite volver a elegir el mismo archivo
    if (!file) return;
    setPhotoError("");
    try {
      const url = await uploadPhoto.mutateAsync(file);
      setField("photo_url", url);
    } catch (err: unknown) {
      const { general } = parseApiError(err);
      setPhotoError(general || "No se pudo subir la imagen.");
    }
  }

  function validate(): boolean {
    const e: FieldErrors = {};
    if (!form.first_name.trim()) e.first_name = "El nombre es obligatorio.";
    if (!form.last_name.trim()) e.last_name = "El apellido es obligatorio.";
    const doc = form.document_number.trim();
    if (!doc) {
      e.document_number = "El número de documento es obligatorio.";
    } else {
      // Mismas reglas que el backend: DNI y RUC con largo exacto (formato
      // peruano fijo); CE solo exige números, sin largo fijo (no hay un
      // estándar único confiable); pasaporte/otro quedan libres.
      const exactLength = DOC_EXACT_LENGTH[form.document_type];
      if ((form.document_type === "dni" || form.document_type === "ce" || form.document_type === "ruc") && !/^\d+$/.test(doc)) {
        e.document_number = `El ${DOC_LABELS[form.document_type]} debe contener solo números.`;
      } else if (exactLength && doc.length !== exactLength) {
        e.document_number = `El ${DOC_LABELS[form.document_type]} debe tener exactamente ${exactLength} dígitos.`;
      }
    }
    if (form.phone.trim() && !/^\d{9}$/.test(form.phone.trim()))
      e.phone = "El teléfono debe tener exactamente 9 dígitos, solo números.";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Email inválido.";
    if (form.birth_date && form.birth_date > localTodayISO())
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
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-4 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 rounded"
      >
        <ArrowLeft size={16} />
        Volver
      </button>

      <PageHeader
        eyebrow="Cliente"
        title={isEdit ? "Editar cliente" : "Nuevo cliente"}
      />

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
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
                maxLength={DOC_EXACT_LENGTH[form.document_type] ?? 20}
                placeholder={
                  DOC_EXACT_LENGTH[form.document_type]
                    ? `${DOC_EXACT_LENGTH[form.document_type]} dígitos exactos`
                    : undefined
                }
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
              maxLength={9}
              placeholder="9 dígitos exactos"
              className={inputCls(!!errors.phone)}
            />
          </Field>
          <Field label="Email (opcional)" error={errors.email}>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setField("email", e.target.value)}
              placeholder="Opcional"
              className={inputCls(!!errors.email)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Fecha de nacimiento" error={errors.birth_date}>
            <input
              type="date"
              value={form.birth_date ?? ""}
              min={MIN_BIRTH_DATE}
              max={localTodayISO()}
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

        <Field label="Foto del cliente (para reconocerlo en el check-in)" error={photoError}>
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
              {form.photo_url ? (
                <img
                  src={form.photo_url}
                  alt="Foto del cliente"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera size={24} className="text-slate-300" />
              )}
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoChange}
              />
              <Button
                type="button"
                variant="secondary"
                icon={<Upload size={15} />}
                loading={uploadPhoto.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                {form.photo_url ? "Cambiar foto" : "Subir foto"}
              </Button>
              {form.photo_url && !uploadPhoto.isPending && (
                <button
                  type="button"
                  onClick={() => setField("photo_url", "")}
                  className="text-xs text-red-600 hover:underline"
                >
                  Quitar foto
                </button>
              )}
              <p className="text-xs text-slate-400">JPG o PNG, máximo 5 MB.</p>
            </div>
          </div>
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
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            Cancelar
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {isEdit ? "Guardar cambios" : "Crear cliente"}
          </Button>
        </div>
      </form>

      {/* Tras crear un cliente nuevo, es obligatorio asignarle una
          membresía: no se puede cerrar con la X, el fondo o Escape (eso
          dejaba clientes sin membresía por error). Solo se cierra al
          asignar una membresía con éxito. */}
      {newClientId && (
        <AssignMembershipModal
          open={!!newClientId}
          clientId={newClientId}
          hasActiveMembership={false}
          mode="assign"
          dismissible={false}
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
    "w-full px-4 py-2.5 border rounded-xl text-sm bg-white text-slate-800 placeholder:text-slate-400",
    "focus:outline-none focus:ring-2 transition-shadow",
    hasError
      ? "border-red-400 focus:ring-red-400/60 focus:border-red-400"
      : "border-slate-300 focus:ring-blue-500/60 focus:border-blue-400",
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
