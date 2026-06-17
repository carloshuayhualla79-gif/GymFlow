import { Link } from "react-router-dom";
import { Dumbbell, ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

interface LegalShellProps {
  title: string;
  /** Fecha de última actualización, legible. Ej: "16 de junio de 2026". */
  updated: string;
  children: ReactNode;
}

/**
 * Marco compartido para las páginas legales (privacidad / términos).
 * Tipografía cómoda de lectura, públicas (sin sesión).
 */
export default function LegalShell({ title, updated, children }: LegalShellProps) {
  return (
    <div className="min-h-screen bg-[#faf7f3]">
      {/* Barra superior */}
      <header className="border-b border-slate-200/70 bg-white/70 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/login" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
              <Dumbbell size={18} className="text-white" />
            </span>
            <span className="font-display text-lg font-semibold text-slate-800">GymFlow</span>
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft size={16} />
            Volver
          </Link>
        </div>
      </header>

      {/* Contenido */}
      <main className="max-w-3xl mx-auto px-6 py-12 sm:py-16">
        <p className="text-xs font-medium uppercase tracking-wide text-blue-700">Documento legal</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-slate-800 mt-2">
          {title}
        </h1>
        <p className="text-sm text-slate-400 mt-3">Última actualización: {updated}</p>

        <div className="legal-body mt-10 space-y-7 text-[15px] leading-relaxed text-slate-600">
          {children}
        </div>

        {/* Pie con enlaces cruzados */}
        <div className="mt-14 pt-8 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <Link to="/privacidad" className="text-blue-700 hover:text-blue-800 font-medium">
            Política de Privacidad
          </Link>
          <Link to="/terminos" className="text-blue-700 hover:text-blue-800 font-medium">
            Términos del Servicio
          </Link>
          <Link to="/login" className="text-slate-400 hover:text-slate-600">
            Iniciar sesión
          </Link>
        </div>
      </main>
    </div>
  );
}

/** Sección con título h2 consistente. */
export function LegalSection({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-semibold text-slate-800 scroll-mt-20">
        <span className="text-blue-600/80 tabular-nums mr-2">{n}.</span>
        {title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
