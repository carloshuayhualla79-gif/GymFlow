import { useState, type FormEvent } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useCreatePlan, useUpdatePlan } from "@/api/plans";
import { parseApiError } from "@/lib/apiErrors";
import type { MembershipPlan, PlanFormData } from "@/types/membership";

const PLAN_FIELDS = ["name", "description", "price", "currency", "duration_days"] as const;

interface Props {
  open: boolean;
  onClose: () => void;
  plan: MembershipPlan | null; // null = creación
}

const EMPTY: PlanFormData = {
  name: "",
  description: "",
  price: "",
  currency: "PEN",
  duration_days: 30,
};

type Errors = Partial<Record<keyof PlanFormData, string>>;

export default function PlanModal({ open, onClose, plan }: Props) {
  const isEdit = !!plan;
  const [form, setForm] = useState<PlanFormData>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");

  const createMutation = useCreatePlan();
  const updateMutation = useUpdatePlan(plan?.id ?? "");
  const mutation = isEdit ? updateMutation : createMutation;

  // Reset al abrir o al cambiar de plan (ajuste en fase de render, sin useEffect).
  const resetKey = `${open}|${plan?.id ?? "new"}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    if (open) {
      setErrors({});
      setForm(
        plan
          ? {
              name: plan.name,
              description: plan.description,
              price: plan.price,
              currency: plan.currency,
              duration_days: plan.duration_days,
            }
          : EMPTY
      );
    }
  }

  const setField = <K extends keyof PlanFormData>(k: K, v: PlanFormData[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function validate(): boolean {
    const e: Errors = {};
    if (!form.name.trim()) e.name = "El nombre es obligatorio.";
    const price = Number(form.price);
    if (!form.price || Number.isNaN(price) || price <= 0)
      e.price = "El precio debe ser mayor a 0.";
    if (!form.duration_days || form.duration_days <= 0)
      e.duration_days = "La duración debe ser al menos 1 día.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setFormError("");
    if (!validate()) return;
    try {
      await mutation.mutateAsync(form);
      onClose();
    } catch (err: unknown) {
      const { fields, general } = parseApiError(err, PLAN_FIELDS);
      setErrors(fields as Errors);
      setFormError(general);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Editar plan" : "Nuevo plan"}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nombre" error={errors.name} required>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            className={inputCls(!!errors.name)}
            autoFocus
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Precio" error={errors.price} required>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.price}
              onChange={(e) => setField("price", e.target.value)}
              className={inputCls(!!errors.price)}
            />
          </Field>
          <Field label="Moneda">
            <select
              value={form.currency}
              onChange={(e) =>
                setField("currency", e.target.value as PlanFormData["currency"])
              }
              className={inputCls(false)}
            >
              <option value="PEN">PEN (S/)</option>
              <option value="USD">USD ($)</option>
            </select>
          </Field>
        </div>

        <Field label="Duración (días)" error={errors.duration_days} required>
          <input
            type="number"
            min="1"
            value={form.duration_days}
            onChange={(e) => setField("duration_days", Number(e.target.value))}
            className={inputCls(!!errors.duration_days)}
          />
        </Field>

        <Field label="Descripción" error={errors.description}>
          <textarea
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
            rows={2}
            className={inputCls(!!errors.description)}
          />
        </Field>

        {formError && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-100 text-red-700 px-3.5 py-2.5 rounded-lg text-sm">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            {mutation.isPending && <Loader2 className="animate-spin" size={16} />}
            {isEdit ? "Guardar" : "Crear"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function inputCls(hasError: boolean): string {
  return [
    "w-full px-3 py-2 border rounded-lg text-sm bg-white",
    "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
    hasError ? "border-red-400" : "border-slate-300",
  ].join(" ");
}

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
