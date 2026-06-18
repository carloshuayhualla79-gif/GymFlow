import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /** Ícono opcional dentro del campo (p. ej. lupa de búsqueda). */
  icon?: React.ReactNode;
  /** Mensaje de error: tiñe el borde y se muestra debajo. */
  error?: string;
}

export const inputBase =
  "w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 " +
  "focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900/15 transition-colors";

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, icon, error, id, className, ...rest },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <div>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-700 mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            {icon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          className={cn(
            inputBase,
            icon && "pl-9",
            error && "border-red-400 focus:ring-red-400/60 focus:border-red-400",
            className
          )}
          {...rest}
        />
      </div>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
});

export default Input;
