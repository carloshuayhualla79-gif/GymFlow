import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm text-center rise-in">
        <p className="text-sm font-medium text-slate-500">Error 404</p>
        <h1 className="mt-2 font-display text-[2rem] font-semibold text-slate-900 leading-tight">
          Página no encontrada
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          La dirección no existe o cambió. Revisa el enlace o vuelve al inicio.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center justify-center gap-2 min-h-11 px-5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
