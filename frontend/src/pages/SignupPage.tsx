import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dumbbell, ArrowRight } from "lucide-react";
import api from "@/api/axios";
import { useAuthStore, type AuthUser } from "@/store/authStore";
import { parseApiError } from "@/lib/apiErrors";
import Button from "@/components/ui/Button";

const FIELDS = [
  "gym_name",
  "phone",
  "admin_first_name",
  "admin_last_name",
  "admin_email",
  "admin_password",
  "accept_terms",
] as const;

interface SignupResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}

const EMPTY = {
  gym_name: "",
  phone: "",
  admin_first_name: "",
  admin_last_name: "",
  admin_email: "",
  admin_password: "",
};

export default function SignupPage() {
  const [form, setForm] = useState(EMPTY);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState("");
  const [loading, setLoading] = useState(false);

  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();

  const set = (k: keyof typeof EMPTY, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGeneral("");
    setErrors({});
    setLoading(true);
    try {
      const { data } = await api.post<SignupResponse>("/auth/signup/", {
        ...form,
        accept_terms: acceptTerms,
      });
      login(data.access, data.refresh, data.user);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const { fields, general: g } = parseApiError(err, FIELDS);
      setErrors(fields);
      setGeneral(g);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-md rise-in">
        {/* Marca */}
        <div className="flex items-center gap-2.5 mb-8 justify-center">
          <span className="w-9 h-9 rounded-md bg-slate-900 flex items-center justify-center">
            <Dumbbell size={18} className="text-white" />
          </span>
          <span className="font-display text-xl font-semibold text-slate-900">GymFlow</span>
        </div>

        <div className="mb-7 text-center">
          <h2 className="font-display text-[2rem] font-semibold text-slate-900 leading-tight">
            Crea tu gimnasio
          </h2>
          <p className="text-sm text-slate-500 mt-1.5">
            <span className="font-medium text-blue-600">14 días gratis</span> · sin tarjeta · cancela cuando quieras.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Nombre del gimnasio" error={errors.gym_name} required>
            <input
              className={inp(!!errors.gym_name)}
              value={form.gym_name}
              onChange={(e) => set("gym_name", e.target.value)}
              placeholder="Ej. PowerGym Surco"
              autoFocus
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Tu nombre" error={errors.admin_first_name} required>
              <input
                className={inp(!!errors.admin_first_name)}
                value={form.admin_first_name}
                onChange={(e) => set("admin_first_name", e.target.value)}
              />
            </Field>
            <Field label="Apellido" error={errors.admin_last_name} required>
              <input
                className={inp(!!errors.admin_last_name)}
                value={form.admin_last_name}
                onChange={(e) => set("admin_last_name", e.target.value)}
              />
            </Field>
          </div>

          <Field label="Correo electrónico" error={errors.admin_email} required>
            <input
              type="email"
              className={inp(!!errors.admin_email)}
              value={form.admin_email}
              onChange={(e) => set("admin_email", e.target.value)}
              placeholder="tu@correo.com"
            />
          </Field>

          <Field label="Contraseña" error={errors.admin_password} required>
            <input
              type="password"
              className={inp(!!errors.admin_password)}
              value={form.admin_password}
              onChange={(e) => set("admin_password", e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </Field>

          <Field label="Teléfono" error={errors.phone}>
            <input
              className={inp(!!errors.phone)}
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
              placeholder="Opcional"
            />
          </Field>

          <label className="flex items-start gap-2.5 text-sm text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => { setAcceptTerms(e.target.checked); setErrors((x) => ({ ...x, accept_terms: "" })); }}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-slate-900 cursor-pointer"
            />
            <span>
              Acepto los{" "}
              <Link to="/terminos" target="_blank" className="text-blue-600 hover:underline">Términos</Link>{" "}
              y la{" "}
              <Link to="/privacidad" target="_blank" className="text-blue-600 hover:underline">Política de Privacidad</Link>.
            </span>
          </label>
          {errors.accept_terms && <p className="text-xs text-red-600 -mt-3">{errors.accept_terms}</p>}

          {general && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-100 px-3.5 py-2.5 rounded-lg">
              {general}
            </p>
          )}

          <Button type="submit" loading={loading} className="w-full py-3">
            Crear mi gimnasio
            {!loading && <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />}
          </Button>
        </form>

        <p className="mt-7 text-center text-sm text-slate-500">
          ¿Ya tienes cuenta?{" "}
          <Link to="/login" className="font-medium text-blue-700 hover:text-blue-800">
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  );
}

function inp(error: boolean) {
  return `w-full px-3.5 py-2.5 bg-white border rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 transition-colors ${
    error
      ? "border-red-400 focus:ring-red-400/40 focus:border-red-400"
      : "border-slate-300 focus:ring-slate-900/15 focus:border-slate-900"
  }`;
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
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
