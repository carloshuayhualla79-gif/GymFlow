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
      {/* ── Panel izquierdo: hero cálido (oculto en móvil) ── */}
      <aside className="hidden lg:flex flex-col justify-between w-[44%] relative overflow-hidden bg-blue-700 text-blue-50 p-12">
        {/* Textura/atmosfera */}
        <div
          className="absolute inset-0 opacity-90"
          style={{
            backgroundImage:
              "radial-gradient(at 80% 0%, #6f5848 0px, transparent 55%), radial-gradient(at 0% 90%, #241913 0px, transparent 50%)",
          }}
        />
        {/* Grano sutil */}
        <div
          className="absolute inset-0 opacity-[0.07] mix-blend-overlay"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          }}
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl bg-blue-50/15 backdrop-blur flex items-center justify-center ring-1 ring-blue-50/25">
            <Dumbbell size={20} className="text-blue-50" />
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">GymFlow</span>
        </div>

        <div className="relative z-10 rise-in">
          <h1 className="font-display text-4xl xl:text-[2.9rem] leading-[1.08] font-semibold text-white">
            Tu gimnasio,
            <br />
            <span className="italic font-normal text-blue-100">sin complicaciones.</span>
          </h1>
          <p className="mt-4 text-blue-100/90 text-[15px] leading-relaxed max-w-sm">
            Socios, membresías, cobros y asistencias en un solo lugar.
            Hecho para gimnasios que quieren crecer con orden.
          </p>

          <div className="mt-8 flex gap-6">
            {[
              { k: "Socios", v: "al día" },
              { k: "Cobros", v: "en segundos" },
              { k: "Alertas", v: "automáticas" },
            ].map((s) => (
              <div key={s.k} className="relative pl-3">
                <span className="absolute left-0 top-1 bottom-1 w-0.5 rounded-full bg-blue-50/40" />
                <p className="font-display text-lg font-semibold text-white">{s.k}</p>
                <p className="text-xs text-blue-100/70">{s.v}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-blue-100/60">
          © {new Date().getFullYear()} GymFlow · Gestión profesional de gimnasios
        </p>
      </aside>

      {/* ── Panel derecho: formulario ── */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm rise-in">
          {/* Marca (visible en móvil donde no hay hero) */}
          <div className="lg:hidden flex items-center gap-2.5 mb-10 justify-center">
            <span className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center">
              <Dumbbell size={20} className="text-white" />
            </span>
            <span className="font-display text-xl font-semibold text-slate-800">GymFlow</span>
          </div>

          <div className="mb-8">
            <h2 className="font-display text-3xl font-semibold text-slate-800">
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
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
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

          <p className="mt-8 text-center text-xs text-slate-400">
            ¿Problemas para entrar? Contacta al administrador de tu gimnasio.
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
