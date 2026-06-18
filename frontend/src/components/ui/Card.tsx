import { cn } from "@/lib/utils";

interface CardProps {
  /** Eleva la tarjeta al pasar el mouse (usa la utilidad .card-lift). */
  lift?: boolean;
  /** La hace interactiva: cursor, rol button y navegación por teclado. */
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

/**
 * Superficie base de la app: blanco cálido, borde tierra y radio 2xl.
 * Cuando recibe `onClick` se vuelve accesible por teclado (Enter/Espacio) con
 * foco visible, resolviendo el patrón que el Dashboard ya aplicaba a mano.
 */
export default function Card({ lift, onClick, className, children, style }: CardProps) {
  const clickable = !!onClick;

  return (
    <div
      onClick={onClick}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={style}
      className={cn(
        "bg-white border border-slate-200 rounded-2xl",
        lift && "card-lift",
        clickable &&
          "cursor-pointer hover:border-blue-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60",
        className
      )}
    >
      {children}
    </div>
  );
}
