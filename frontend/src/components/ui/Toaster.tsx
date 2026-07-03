import { CheckCircle2, XCircle, Info, X } from "lucide-react";
import { useToastStore, type ToastType } from "@/store/toastStore";

const CONFIG: Record<
  ToastType,
  { icon: React.ReactNode; cls: string }
> = {
  success: {
    icon: <CheckCircle2 size={18} className="text-emerald-500" />,
    cls: "border-emerald-200",
  },
  error: {
    icon: <XCircle size={18} className="text-red-500" />,
    cls: "border-red-200",
  },
  info: {
    icon: <Info size={18} className="text-blue-500" />,
    cls: "border-blue-200",
  },
};

export default function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    // aria-live: los lectores de pantalla anuncian el resultado de la acción
    // (pago registrado, error…) aunque el toast aparezca lejos del foco.
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-2.5 bg-white border ${CONFIG[t.type].cls} shadow-lg rounded-lg px-4 py-3 animate-in slide-in-from-right`}
        >
          {CONFIG[t.type].icon}
          <p className="flex-1 text-sm text-slate-700">{t.message}</p>
          <button
            onClick={() => dismiss(t.id)}
            className="text-slate-400 hover:text-slate-600"
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
