import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CalendarClock } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { useActivePlans } from "@/api/plans";
import { useCreatePayment, PAYMENT_METHODS } from "@/api/payments";
import { parseApiError } from "@/lib/apiErrors";
import { toast } from "@/store/toastStore";
import { localTodayISO, MIN_OPERATIONAL_DATE, MAX_OPERATIONAL_DATE } from "@/lib/utils";

type Mode = "assign" | "payment";

interface Props {
  open: boolean;
  onClose: () => void;
  clientId: string;
  hasActiveMembership: boolean;
  mode?: Mode;
  defaultPlanId?: string;
  /** Sobrescribe el título del modal (p. ej. "Renovar membresía"). */
  title?: string;
  /**
   * Si es false, no se puede cerrar el modal sin asignar una membresía
   * (la X, el fondo y Escape muestran un aviso en vez de cerrar, y se
   * oculta "Cancelar"). Por defecto true.
   */
  dismissible?: boolean;
}

const CURRENCY_SYMBOL: Record<string, string> = { PEN: "S/", USD: "$" };

const COPY: Record<Mode, { title: string; submit: string; success: string }> = {
  assign: {
    title: "Asignar membresía",
    submit: "Asignar",
    success: "Membresía asignada",
  },
  payment: {
    title: "Registrar pago",
    submit: "Registrar pago",
    success: "Pago registrado",
  },
};

function today(): string {
  return localTodayISO();
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function AssignMembershipModal({
  open,
  onClose,
  clientId,
  hasActiveMembership,
  mode = "assign",
  defaultPlanId,
  title,
  dismissible = true,
}: Props) {
  const { data: plans, isLoading: loadingPlans } = useActivePlans();
  const createPayment = useCreatePayment();
  const copy = COPY[mode];

  const [planId, setPlanId] = useState("");
  const [startDate, setStartDate] = useState(today());
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const selectedPlan = useMemo(
    () => plans?.find((p) => p.id === planId) ?? null,
    [plans, planId]
  );

  // Reset al abrir (ajuste en fase de render, sin useEffect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPlanId(defaultPlanId ?? "");
      setStartDate(today());
      setAmount("");
      setMethod("cash");
      setReference("");
      setNotes("");
      setError("");
    }
  }

  // Al elegir plan: pre-rellenar precio (ajuste en fase de render).
  const [prevPlanId, setPrevPlanId] = useState(planId);
  if (planId !== prevPlanId) {
    setPrevPlanId(planId);
    if (selectedPlan) setAmount(selectedPlan.price);
  }

  const endDatePreview =
    selectedPlan && startDate
      ? addDays(startDate, selectedPlan.duration_days)
      : null;

  const showReferenceFields = mode === "payment";

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setError("");
    if (!selectedPlan) {
      setError("Selecciona un plan.");
      return;
    }
    const amt = Number(amount);
    if (!amount || Number.isNaN(amt) || amt <= 0) {
      setError("El monto debe ser mayor a 0.");
      return;
    }
    try {
      await createPayment.mutateAsync({
        client_id: clientId,
        plan_id: selectedPlan.id,
        amount,
        currency: selectedPlan.currency,
        method,
        start_date: startDate,
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      toast.success(copy.success);
      onClose();
    } catch (err: unknown) {
      const { general } = parseApiError(err);
      setError(general);
    }
  };

  const symbol = selectedPlan
    ? CURRENCY_SYMBOL[selectedPlan.currency] ?? selectedPlan.currency
    : "";

  // Cuando no es dismissible (p. ej. recién creado el cliente), la X, el
  // fondo y Escape no cierran el modal: solo avisan que falta elegir un plan.
  const handleAttemptClose = () => {
    if (!dismissible) {
      toast.error("Debes elegir una membresía para continuar.");
      return;
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={handleAttemptClose} title={title ?? copy.title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {hasActiveMembership && (
          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800">
              Este cliente <strong>ya tiene una membresía activa</strong>. Al continuar
              se registra una nueva y la anterior queda <strong>reemplazada</strong>.
            </p>
          </div>
        )}

        {/* Plan */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Plan <span className="text-red-500">*</span>
          </label>
          <select
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            disabled={loadingPlans}
            className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
          >
            <option value="">
              {loadingPlans ? "Cargando planes…" : "Selecciona un plan"}
            </option>
            {plans?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {CURRENCY_SYMBOL[p.currency] ?? p.currency} {p.price} ·{" "}
                {p.duration_days} días
              </option>
            ))}
          </select>
          {!loadingPlans && plans && plans.length === 0 && (
            <p className="text-xs text-amber-600 mt-1">
              No hay planes activos. Crea uno en Membresías.
            </p>
          )}
        </div>

        {/* Fecha inicio + monto */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Fecha de inicio <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={startDate}
              min={MIN_OPERATIONAL_DATE}
              max={MAX_OPERATIONAL_DATE}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Monto pagado <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              {symbol && (
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  {symbol}
                </span>
              )}
              <input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`w-full ${symbol ? "pl-8" : "pl-4"} pr-4 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow`}
              />
            </div>
          </div>
        </div>

        {/* Vencimiento auto */}
        {endDatePreview && (
          <div className="flex items-center gap-2 text-sm bg-blue-50 text-blue-800 rounded-xl px-3 py-2">
            <CalendarClock size={16} />
            Vence el <strong>{endDatePreview}</strong>
          </div>
        )}

        {/* Método */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Método de pago
          </label>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {/* Referencia + notas (solo en modo pago) */}
        {showReferenceFields && (
          <>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Referencia
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="N° de operación, voucher…"
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Notas
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
              />
            </div>
          </>
        )}

        {error && (
          <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-1">
          {dismissible && (
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
          )}
          <Button type="submit" loading={createPayment.isPending} disabled={!selectedPlan}>
            {copy.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
