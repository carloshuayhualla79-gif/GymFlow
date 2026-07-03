import { useState } from "react";
import { Link } from "react-router-dom";
import { Wallet, ChevronLeft, ChevronRight, ChevronDown, Loader2, Receipt } from "lucide-react";
import { useCashReport } from "@/api/dashboard";
import { usePayments, PAYMENT_METHODS } from "@/api/payments";
import PageHeader from "@/components/ui/PageHeader";
import { localTodayISO, MIN_OPERATIONAL_DATE } from "@/lib/utils";

function todayISO(): string {
  return localTodayISO();
}

function shiftDay(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatLongDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("es-PE", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const METHOD_LABELS: Record<string, string> = Object.fromEntries(
  PAYMENT_METHODS.map((m) => [m.value, m.label])
);

const METHOD_COLORS: Record<string, string> = {
  cash: "bg-emerald-100 text-emerald-700",
  card: "bg-blue-100 text-blue-700",
  transfer: "bg-violet-100 text-violet-700",
  yape: "bg-purple-100 text-purple-700",
  plin: "bg-teal-100 text-teal-700",
  other: "bg-slate-100 text-slate-600",
};

export default function CashReportPage() {
  const [date, setDate] = useState(todayISO());
  const { data, isLoading, isError, isFetching } = useCashReport(date);

  const [showDetail, setShowDetail] = useState(false);
  // Detalle de cada pago (cliente + membresía): se reutiliza el endpoint de
  // Pagos filtrado al día seleccionado. Solo se pide al expandir, para no
  // gastar una consulta de más si nadie llega a abrirlo.
  const { data: detail, isLoading: loadingDetail } = usePayments(
    { date_from: date, date_to: date, page_size: 100 },
    showDetail
  );

  const isToday = date === todayISO();
  const total = data ? Number(data.total) : 0;

  return (
    <div className="max-w-3xl">
      {/* Cabecera */}
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <Wallet size={13} className="text-blue-600" /> Caja
          </span>
        }
        title="Corte de caja"
      />

      {/* Selector de fecha */}
      <div className="flex items-center justify-between bg-white border border-slate-200 rounded-2xl p-3 mb-5">
        <button
          onClick={() => setDate((d) => shiftDay(d, -1))}
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
          title="Día anterior"
          aria-label="Día anterior"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="flex flex-col items-center">
          <input
            type="date"
            value={date}
            min={MIN_OPERATIONAL_DATE}
            max={todayISO()}
            onChange={(e) => setDate(e.target.value || todayISO())}
            className="text-sm border border-slate-300 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400"
          />
          <span className="text-xs text-slate-400 mt-1 capitalize">
            {formatLongDate(date)}
          </span>
        </div>

        <button
          onClick={() => setDate((d) => shiftDay(d, 1))}
          disabled={isToday}
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Día siguiente"
          aria-label="Día siguiente"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="animate-spin" size={24} />
        </div>
      ) : isError ? (
        <div className="text-center py-16 text-slate-500">
          No se pudo cargar el corte de caja.
        </div>
      ) : (
        <div className={`space-y-5 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
          {/* Total del día */}
          <div className="bg-slate-900 text-white rounded-2xl p-6">
            <p className="text-xs uppercase tracking-wider text-slate-400">
              Total cobrado {isToday ? "hoy" : "ese día"}
            </p>
            <p className="font-display text-4xl font-bold mt-1 tabular-nums">S/ {total.toFixed(2)}</p>
            <p className="text-sm text-slate-400 mt-2">
              {data?.count ?? 0} {data?.count === 1 ? "pago" : "pagos"} registrados
            </p>
          </div>

          {/* Desglose por método */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-slate-700 mb-4">
              Desglose por método de pago
            </h3>

            {!data || data.by_method.length === 0 ? (
              <div className="text-center py-8">
                <Wallet size={32} className="mx-auto text-slate-300 mb-2" />
                <p className="text-slate-500 font-medium">Sin pagos este día</p>
                <p className="text-slate-400 text-xs mt-1">
                  No se registraron cobros en la fecha seleccionada.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {data.by_method.map((m) => {
                  const amount = Number(m.total);
                  const pct = total > 0 ? (amount / total) * 100 : 0;
                  return (
                    <li key={m.method}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                              METHOD_COLORS[m.method] ?? "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {m.label}
                          </span>
                          <span className="text-xs text-slate-400">
                            {m.count} {m.count === 1 ? "pago" : "pagos"}
                          </span>
                        </div>
                        <span className="font-semibold text-slate-800">
                          S/ {amount.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {data && data.count > 0 && (
              <>
                <button
                  onClick={() => setShowDetail((v) => !v)}
                  className="w-full flex items-center justify-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium mt-5 pt-4 border-t border-slate-100"
                >
                  {showDetail ? "Ocultar detalle de pagos" : "Ver detalle de pagos"}
                  <ChevronDown
                    size={15}
                    className={`transition-transform ${showDetail ? "rotate-180" : ""}`}
                  />
                </button>

                {showDetail && (
                  <div className="mt-3">
                    {loadingDetail ? (
                      <div className="flex items-center justify-center py-6 text-slate-400">
                        <Loader2 className="animate-spin" size={18} />
                      </div>
                    ) : !detail || detail.results.length === 0 ? (
                      <p className="text-center text-sm text-slate-400 py-4">
                        Sin detalle disponible.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-100">
                        {detail.results.map((p) => (
                          <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                                <Receipt size={14} />
                              </span>
                              <div className="min-w-0">
                                <Link
                                  to={`/clients/${p.client}`}
                                  className="text-sm font-medium text-slate-800 hover:text-blue-600 transition-colors truncate block"
                                >
                                  {p.client_name}
                                </Link>
                                <p className="text-xs text-slate-400 truncate">
                                  {p.plan_name ?? "Sin membresía asociada"} · {formatTime(p.created_at)}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-sm font-semibold text-slate-800">
                                {p.currency} {Number(p.amount).toFixed(2)}
                              </p>
                              <span
                                className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${
                                  METHOD_COLORS[p.method] ?? "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {METHOD_LABELS[p.method] ?? p.method}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
