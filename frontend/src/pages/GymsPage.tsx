import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Plus,
  Users,
  Mail,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  LogIn,
  Trash2,
  KeyRound,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import {
  useGyms,
  useOnboardGym,
  useDeleteGym,
  useResetAdminPassword,
  type Gym,
  type OnboardResult,
  type ResetAdminPasswordResult,
} from "@/api/gyms";
import { useGymContext } from "@/store/gymContext";
import { parseApiError } from "@/lib/apiErrors";
import { toast } from "@/store/toastStore";

const ONBOARD_FIELDS = [
  "gym_name", "phone", "address",
  "admin_first_name", "admin_last_name", "admin_email", "admin_password",
] as const;

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

export default function GymsPage() {
  const { data: gyms, isLoading, isError } = useGyms();
  const [modalOpen, setModalOpen] = useState(false);
  const [created, setCreated] = useState<OnboardResult | null>(null);
  const [toDelete, setToDelete] = useState<Gym | null>(null);
  const [toReset, setToReset] = useState<Gym | null>(null);
  const enterGym = useGymContext((s) => s.enterGym);
  const activeGym = useGymContext((s) => s.activeGym);
  const exitGym = useGymContext((s) => s.exitGym);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleEnterGym = async (id: string, name: string) => {
    // Cancela requests en vuelo antes de limpiar: como los queryKeys (ej.
    // ["dashboard","stats"]) no incluyen el gym_id, una respuesta tardía del
    // gym anterior podría sobrescribir el caché ya vacío con sus datos.
    await queryClient.cancelQueries();
    enterGym({ id, name });
    queryClient.clear(); // limpia datos cacheados de otro contexto
    navigate("/dashboard");
  };

  return (
    <div className="max-w-5xl">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <Building2 size={13} className="text-blue-600" /> Plataforma
          </span>
        }
        title="Gimnasios"
        subtitle={gyms ? `${gyms.length} ${gyms.length === 1 ? "gimnasio" : "gimnasios"}` : undefined}
        actions={
          <Button onClick={() => setModalOpen(true)} icon={<Plus size={16} />}>
            Nuevo gimnasio
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-500">
          No se pudo cargar la lista de gimnasios.
        </div>
      ) : !gyms || gyms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Building2 size={32} className="mx-auto text-slate-300 mb-2" />
          <p className="text-slate-600 font-medium">Aún no hay gimnasios</p>
          <p className="text-slate-400 text-sm mt-1">Da de alta tu primer gimnasio cliente.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {gyms.map((g) => (
            <div key={g.id} className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Building2 size={20} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{g.name}</p>
                    <p className="text-xs text-slate-400">Alta: {formatDate(g.created_at)}</p>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    g.status === "active"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {g.status === "active" ? "Activo" : g.status}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-4 text-sm text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Users size={14} /> {g.client_count} socios
                </span>
                <span className="flex items-center gap-1.5 truncate">
                  <Mail size={14} /> {g.admin_email ?? "sin admin"}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <button
                  onClick={() => handleEnterGym(g.id, g.name)}
                  className="flex-1 flex items-center justify-center gap-1.5 text-sm font-medium border border-slate-300 text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 py-2 rounded-lg transition-colors"
                >
                  <LogIn size={15} />
                  Administrar
                </button>
                <button
                  onClick={() => setToReset(g)}
                  title="Restablecer contraseña del admin"
                  className="flex items-center justify-center border border-slate-300 text-slate-400 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 p-2 rounded-lg transition-colors"
                >
                  <KeyRound size={16} />
                </button>
                <button
                  onClick={() => setToDelete(g)}
                  title="Eliminar gimnasio"
                  className="flex items-center justify-center border border-slate-300 text-slate-400 hover:border-red-300 hover:bg-red-50 hover:text-red-600 p-2 rounded-lg transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de alta / credenciales */}
      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setCreated(null); }}
        title={created ? "Gimnasio creado ✓" : "Nuevo gimnasio"}
      >
        {created ? (
          <CredentialsCard
            result={created}
            onDone={() => { setModalOpen(false); setCreated(null); }}
          />
        ) : (
          <OnboardForm onCreated={setCreated} />
        )}
      </Modal>

      {/* Modal de eliminación */}
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Eliminar gimnasio"
      >
        {toDelete && (
          <DeleteGymForm
            gym={toDelete}
            onDeleted={() => {
              // Si estabas administrando este gym, sal del contexto.
              if (activeGym?.id === toDelete.id) {
                exitGym();
                queryClient.clear();
              }
              setToDelete(null);
            }}
            onCancel={() => setToDelete(null)}
          />
        )}
      </Modal>

      {/* Modal de restablecer contraseña del admin */}
      <Modal
        open={!!toReset}
        onClose={() => setToReset(null)}
        title="Restablecer contraseña del admin"
        icon={<KeyRound size={18} className="text-blue-600" />}
      >
        {toReset && (
          <ResetPasswordForm gym={toReset} onClose={() => setToReset(null)} />
        )}
      </Modal>
    </div>
  );
}

// ── Restablecer contraseña del admin ──────────────────────────

function ResetPasswordForm({ gym, onClose }: { gym: Gym; onClose: () => void }) {
  const resetMutation = useResetAdminPassword();
  const [result, setResult] = useState<ResetAdminPasswordResult | null>(null);
  const [error, setError] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [customPassword, setCustomPassword] = useState("");

  async function handleReset() {
    setError("");
    if (useCustom && customPassword.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    try {
      const data = await resetMutation.mutateAsync({
        gymId: gym.id,
        newPassword: useCustom ? customPassword : undefined,
      });
      setResult(data);
    } catch (err) {
      const { general } = parseApiError(err);
      setError(general);
    }
  }

  if (result) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
          <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
          <p className="text-sm text-emerald-800">
            Contraseña restablecida. Entrega esta clave a{" "}
            <strong>{result.admin.full_name}</strong> para que ingrese.
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl divide-y divide-slate-200">
          <CredRow label="Email (usuario)" value={result.admin.email} copyable />
          <CredRow label="Contraseña nueva" value={result.new_password} copyable />
        </div>

        <p className="text-xs text-slate-400">
          Por seguridad no se vuelve a mostrar (ni se envía por correo): cópiala
          ahora. La contraseña anterior dejó de funcionar.
        </p>

        <Button onClick={onClose} className="w-full py-2.5">
          Entendido
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-sm text-amber-800">
        <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-500" />
        <div>
          <p className="font-medium">
            Se restablecerá la contraseña del administrador de {gym.name}.
          </p>
          <p className="mt-1 text-amber-700/90">
            La contraseña actual dejará de funcionar de inmediato. Tendrás que
            entregar la nueva clave al administrador.
          </p>
        </div>
      </div>

      <div className="flex rounded-xl border border-slate-200 overflow-hidden text-sm font-medium">
        <button
          type="button"
          onClick={() => setUseCustom(false)}
          className={`flex-1 py-2 transition-colors ${
            !useCustom ? "bg-blue-600 text-white" : "bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          Generar al azar
        </button>
        <button
          type="button"
          onClick={() => setUseCustom(true)}
          className={`flex-1 py-2 transition-colors ${
            useCustom ? "bg-blue-600 text-white" : "bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          Elegir yo la clave
        </button>
      </div>

      {useCustom && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Contraseña nueva <span className="text-red-500">*</span>
          </label>
          <input
            className={inp(!!error)}
            value={customPassword}
            onChange={(e) => setCustomPassword(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            autoFocus
          />
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button
          onClick={handleReset}
          loading={resetMutation.isPending}
          icon={<KeyRound size={15} />}
        >
          {resetMutation.isPending ? "Restableciendo…" : "Restablecer contraseña"}
        </Button>
      </div>
    </div>
  );
}

// ── Formulario de eliminación ─────────────────────────────────

function DeleteGymForm({
  gym,
  onDeleted,
  onCancel,
}: {
  gym: Gym;
  onDeleted: () => void;
  onCancel: () => void;
}) {
  const deleteGym = useDeleteGym();
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");

  const canDelete = confirm.trim() === gym.name.trim();

  async function handleDelete() {
    if (!canDelete) return;
    setError("");
    try {
      await deleteGym.mutateAsync(gym.id);
      toast.success(`Gimnasio "${gym.name}" eliminado`);
      onDeleted();
    } catch (err) {
      const { general } = parseApiError(err);
      setError(general);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-800">
        <AlertTriangle size={18} className="shrink-0 mt-0.5 text-red-500" />
        <div>
          <p className="font-medium">Esta acción es permanente y no se puede deshacer.</p>
          <p className="mt-1 text-red-700/90">
            Se eliminarán <strong>todos los datos</strong> de {gym.name}: socios,
            pagos, asistencias, planes y membresías, junto con las cuentas de su
            administrador y staff. El nombre y los correos quedarán libres para
            volver a usarse.
          </p>
        </div>
      </div>

      <div>
        <label className="block text-sm text-slate-600 mb-1.5">
          Escribe <span className="font-semibold text-slate-800">{gym.name}</span> para confirmar
        </label>
        <input
          type="text"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder={gym.name}
          autoFocus
          className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-400/60 focus:border-red-400 transition-shadow"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button
          onClick={handleDelete}
          disabled={!canDelete}
          loading={deleteGym.isPending}
          icon={<Trash2 size={15} />}
          className="bg-red-600 hover:bg-red-700 border-0 text-white shadow-none"
        >
          {deleteGym.isPending ? "Eliminando…" : "Eliminar gimnasio"}
        </Button>
      </div>
    </div>
  );
}

// ── Formulario de alta ────────────────────────────────────────

function OnboardForm({ onCreated }: { onCreated: (r: OnboardResult) => void }) {
  const onboard = useOnboardGym();
  const [form, setForm] = useState({
    gym_name: "", phone: "",
    admin_first_name: "", admin_last_name: "", admin_email: "", admin_password: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  const set = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setFormError("");
    const e: Record<string, string> = {};
    if (!form.gym_name.trim()) e.gym_name = "Requerido";
    if (!form.admin_first_name.trim()) e.admin_first_name = "Requerido";
    if (!form.admin_last_name.trim()) e.admin_last_name = "Requerido";
    if (!form.admin_email.trim()) e.admin_email = "Requerido";
    if (form.admin_password.length < 8) e.admin_password = "Mínimo 8 caracteres";
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    try {
      const result = await onboard.mutateAsync(form);
      onCreated(result);
    } catch (err) {
      const { fields, general } = parseApiError(err, ONBOARD_FIELDS);
      setErrors(fields);
      setFormError(general);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Datos del gimnasio
        </h4>
        <F label="Nombre del gimnasio" error={errors.gym_name} required>
          <input className={inp(!!errors.gym_name)} value={form.gym_name}
            onChange={(e) => set("gym_name", e.target.value)} autoFocus
            placeholder="Ej. PowerGym Surco" />
        </F>
        <F label="Teléfono" error={errors.phone}>
          <input className={inp(!!errors.phone)} value={form.phone}
            onChange={(e) => set("phone", e.target.value)} placeholder="Opcional" />
        </F>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Administrador del gimnasio
        </h4>
        <div className="grid grid-cols-2 gap-3">
          <F label="Nombre" error={errors.admin_first_name} required>
            <input className={inp(!!errors.admin_first_name)} value={form.admin_first_name}
              onChange={(e) => set("admin_first_name", e.target.value)} />
          </F>
          <F label="Apellido" error={errors.admin_last_name} required>
            <input className={inp(!!errors.admin_last_name)} value={form.admin_last_name}
              onChange={(e) => set("admin_last_name", e.target.value)} />
          </F>
        </div>
        <F label="Email (será su usuario)" error={errors.admin_email} required>
          <input type="email" className={inp(!!errors.admin_email)} value={form.admin_email}
            onChange={(e) => set("admin_email", e.target.value)} placeholder="admin@sugym.pe" />
        </F>
        <F label="Contraseña inicial" error={errors.admin_password} required>
          <input className={inp(!!errors.admin_password)} value={form.admin_password}
            onChange={(e) => set("admin_password", e.target.value)}
            placeholder="Mínimo 8 caracteres" />
        </F>
      </section>

      {formError && (
        <div className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <Button type="submit" loading={onboard.isPending} className="w-full py-2.5">
        Crear gimnasio
      </Button>

      <p className="text-xs text-slate-400 text-center">
        Al crear el gimnasio, el administrador acepta los{" "}
        <a href="/terminos" target="_blank" rel="noreferrer" className="underline hover:text-slate-600">
          Términos
        </a>{" "}
        y la{" "}
        <a href="/privacidad" target="_blank" rel="noreferrer" className="underline hover:text-slate-600">
          Política de Privacidad
        </a>.
      </p>
    </form>
  );
}

// ── Tarjeta de credenciales ───────────────────────────────────

function CredentialsCard({ result, onDone }: { result: OnboardResult; onDone: () => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
        <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
        <p className="text-sm text-emerald-800">
          <strong>{result.gym.name}</strong> quedó listo. Entrega estas credenciales
          al administrador para que ingrese.
        </p>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl divide-y divide-slate-200">
        <CredRow label="Administrador" value={result.admin.full_name} />
        <CredRow label="Email (usuario)" value={result.admin.email} copyable />
      </div>

      {result.admin.email_sent ? (
        <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-xl p-3 text-sm text-blue-800">
          <Mail size={16} className="shrink-0 mt-0.5 text-blue-600" />
          <span>
            Le enviamos un correo de confirmación a <strong>{result.admin.email}</strong> con
            el enlace para ingresar.
          </span>
        </div>
      ) : (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800">
          <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-500" />
          <span>
            No se pudo enviar el correo automático. Entrega las credenciales al
            administrador de forma manual.
          </span>
        </div>
      )}

      <p className="text-xs text-slate-400">
        La contraseña es la que definiste. Por seguridad no se vuelve a mostrar
        (ni se envía por correo): anótala ahora si no la recuerdas.
      </p>

      <Button onClick={onDone} className="w-full py-2.5">
        Entendido
      </Button>
    </div>
  );
}

function CredRow({ label, value, copyable }: { label: string; value: string; copyable?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-sm font-medium text-slate-800 truncate">{value}</p>
      </div>
      {copyable && (
        <button onClick={copy} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors shrink-0">
          {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
        </button>
      )}
    </div>
  );
}

// ── Helpers de UI ─────────────────────────────────────────────

function inp(error: boolean) {
  return `w-full px-4 py-2.5 border rounded-xl text-sm bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-shadow ${
    error ? "border-red-400 focus:ring-red-400/60" : "border-slate-300 focus:ring-blue-500/60 focus:border-blue-400"
  }`;
}

function F({ label, error, required, children }: {
  label: string; error?: string; required?: boolean; children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
