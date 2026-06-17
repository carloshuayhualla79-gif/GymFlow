import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Dumbbell, ArrowRight, ArrowLeft, Loader2 } from "lucide-react";
import { confirmPasswordReset } from "@/api/auth";
import { parseApiError } from "@/lib/apiErrors";
import { toast } from "@/store/toastStore";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const uid = params.get("uid") ?? "";
  const token = params.get("token") ?? "";
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const linkValid = uid !== "" && token !== "";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      await confirmPasswordReset(uid, token, password);
      toast.success("Contraseña actualizada. Inicia sesión.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(parseApiError(err).general);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-sm rise-in">
        <div className="flex items-center gap-2.5 mb-10 justify-center">
          <span className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center">
            <Dumbbell size={20} className="text-white" />
          </span>
          <span className="font-display text-xl font-semibold text-slate-800">GymFlow</span>
        </div>

        {!linkValid ? (
          <div className="text-center">
            <h2 className="font-display text-2xl font-semibold text-slate-800">Enlace inválido</h2>
            <p className="text-sm text-slate-500 mt-2">
              El enlace está incompleto o ya expiró. Solicita uno nuevo.
            </p>
            <Link
              to="/forgot-password"
              className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800"
            >
              Pedir un enlace nuevo
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-8">
              <h2 className="font-display text-3xl font-semibold text-slate-800">Nueva contraseña</h2>
              <p className="text-sm text-slate-500 mt-1.5">
                Crea una contraseña nueva para tu cuenta.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Nueva contraseña
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
                  placeholder="Mínimo 8 caracteres"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Repite la contraseña
                </label>
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <p className="text-sm text-red-700 bg-red-50 border border-red-100 px-3.5 py-2.5 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="group w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-60 text-white font-medium py-3 rounded-xl text-sm shadow-[0_8px_20px_-8px_rgba(47,33,24,0.6)] hover:shadow-[0_10px_24px_-8px_rgba(47,33,24,0.75)] transition-all"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Guardando…
                  </>
                ) : (
                  <>
                    Cambiar contraseña
                    <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </button>
            </form>

            <Link
              to="/login"
              className="mt-8 flex items-center justify-center gap-1.5 text-sm text-slate-500 hover:text-slate-700"
            >
              <ArrowLeft size={16} />
              Volver a iniciar sesión
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
