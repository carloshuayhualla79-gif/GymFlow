import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Dumbbell, ArrowRight, Loader2 } from "lucide-react";
import api from "@/api/axios";
import { useAuthStore, type AuthUser } from "@/store/authStore";

interface LoginResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await api.post<LoginResponse>("/auth/login/", { email, password });
      login(data.access, data.refresh, data.user);
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 400) {
        setError("Credenciales incorrectas. Verifica tu email y contraseña.");
      } else {
        setError("Error de conexión. Intenta de nuevo en un momento.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Panel izquierdo: hero en tinta (oculto en móvil) ── */}
      <aside className="hidden lg:flex flex-col justify-between w-[44%] relative overflow-hidden bg-slate-900 text-slate-300 p-12">
        {/* Halo terracota muy sutil, sin texturas */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(at 100% 0%, rgba(194,80,45,0.18) 0px, transparent 45%)",
          }}
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-md bg-blue-500 flex items-center justify-center">
            <Dumbbell size={18} className="text-white" />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight text-white">GymFlow</span>
        </div>

        <div className="relative z-10 rise-in">
          <h1 className="font-display text-4xl xl:text-[3rem] leading-[1.05] font-semibold text-white">
            Tu gimnasio,
            <br />
            <span className="text-blue-400">sin complicaciones.</span>
          </h1>
          <p className="mt-5 text-slate-400 text-[15px] leading-relaxed max-w-sm">
            Socios, membresías, cobros y asistencias en un solo lugar.
            Hecho para gimnasios que quieren crecer con orden.
          </p>

          <div className="mt-9 flex gap-7">
            {[
              { k: "Socios", v: "al día" },
              { k: "Cobros", v: "en segundos" },
              { k: "Alertas", v: "automáticas" },
            ].map((s) => (
              <div key={s.k} className="relative pl-3">
                <span className="absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-blue-500" />
                <p className="font-display text-lg font-semibold text-white">{s.k}</p>
                <p className="text-xs text-slate-400">{s.v}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} GymFlow · Gestión profesional de gimnasios
        </p>
      </aside>

      {/* ── Panel derecho: formulario ── */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm rise-in">
          {/* Marca (visible en móvil donde no hay hero) */}
          <div className="lg:hidden flex items-center gap-2.5 mb-10 justify-center">
            <span className="w-9 h-9 rounded-md bg-slate-900 flex items-center justify-center">
              <Dumbbell size={18} className="text-white" />
            </span>
            <span className="font-display text-xl font-semibold text-slate-900">GymFlow</span>
          </div>

          <div className="mb-8">
            <h2 className="font-display text-[2rem] font-semibold text-slate-900 leading-tight">
              Bienvenido
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              Ingresa para administrar tu gimnasio.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Correo electrónico
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900/15 transition-colors"
                placeholder="admin@tugym.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Contraseña
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-blue-700 hover:text-blue-800"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900/15 transition-colors"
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
              className="group w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 active:bg-black disabled:opacity-60 text-white font-medium py-3 rounded-lg text-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Ingresando…
                </>
              ) : (
                <>
                  Ingresar
                  <ArrowRight size={16} className="group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-500">
            ¿No tienes cuenta?{" "}
            <Link to="/signup" className="font-medium text-blue-700 hover:text-blue-800">
              Crea tu gimnasio
            </Link>
          </p>

          <p className="mt-4 text-center text-xs text-slate-400">
            <Link to="/privacidad" className="hover:text-slate-600">Privacidad</Link>
            <span className="mx-2 text-slate-300">·</span>
            <Link to="/terminos" className="hover:text-slate-600">Términos</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
