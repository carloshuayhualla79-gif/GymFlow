import { cn } from "@/lib/utils";

interface PageHeaderProps {
  /** Texto superior pequeño en mayúsculas (fecha, sección…). Opcional. */
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Botones / controles alineados a la derecha. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Encabezado de página unificado para toda la app: título en la fuente display
 * (Fraunces), eyebrow opcional y zona de acciones a la derecha. Sustituye los
 * headers sueltos `text-xl font-semibold` que variaban entre páginas.
 */
export default function PageHeader({ eyebrow, title, subtitle, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3 mb-5", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
            {eyebrow}
          </p>
        )}
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-800 leading-tight">
          {title}
        </h2>
        {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
