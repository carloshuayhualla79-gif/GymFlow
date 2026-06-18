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
  // Café/espresso de la paleta Barrio con sombra cálida (igual que el Login).
  primary:
    "bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-[0_8px_20px_-8px_rgba(47,33,24,0.6)] hover:shadow-[0_10px_24px_-8px_rgba(47,33,24,0.75)]",
  secondary:
    "bg-white border border-slate-300 hover:border-slate-400 text-slate-700 hover:bg-slate-50",
  danger:
    "bg-white border border-red-200 hover:border-red-400 text-red-600 hover:bg-red-50",
  ghost: "text-slate-600 hover:text-slate-800 hover:bg-slate-100",
};

const SIZES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-sm gap-1.5",
  md: "px-3.5 py-2 text-sm gap-1.5",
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
