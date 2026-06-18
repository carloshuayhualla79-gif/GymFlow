import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "sm" | "md";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Muestra spinner y deshabilita el botón mientras dura una acción async. */
  loading?: boolean;
  /** Ícono opcional a la izquierda del texto. */
  icon?: React.ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  // Firma editorial "Tinta & Papel": acción primaria en negro tinta.
  primary:
    "bg-slate-900 hover:bg-slate-800 active:bg-black text-white",
  // Secundario: papel con borde fino que se afirma al hover.
  secondary:
    "bg-white border border-slate-300 hover:border-slate-500 text-slate-800",
  danger:
    "bg-white border border-red-200 hover:border-red-500 text-red-700 hover:bg-red-50",
  ghost: "text-slate-600 hover:text-slate-900 hover:bg-slate-100",
};

const SIZES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-sm gap-1.5",
  md: "px-4 py-2 text-sm gap-2",
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, icon, disabled, className, children, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-medium rounded-xl cursor-pointer",
        "transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60",
        "disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-none",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...rest}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : icon}
      {children}
    </button>
  );
});

export default Button;
