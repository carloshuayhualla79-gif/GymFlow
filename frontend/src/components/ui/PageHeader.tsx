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
    <div className={cn("mb-6 border-b border-slate-200 pb-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-600 mb-1.5">
              {eyebrow}
            </p>
          )}
          <h2 className="font-display text-[1.7rem] sm:text-[2rem] font-semibold text-slate-900 leading-[1.05]">
            {title}
          </h2>
          {subtitle && <p className="text-sm text-slate-500 mt-1.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
    </div>
  );
}
