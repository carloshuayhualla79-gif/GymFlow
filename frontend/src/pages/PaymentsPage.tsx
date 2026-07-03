import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Receipt, ChevronLeft, ChevronRight, SlidersHorizontal, X, Download } from "lucide-react";
import { usePayments, usePaymentsSummary, downloadCsv } from "@/api/payments";
import { PAYMENT_METHODS } from "@/api/payments";
import { toast } from "@/store/toastStore";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import { parseDateOnly, localTodayISO, MIN_OPERATIONAL_DATE } from "@/lib/utils";

const PAGE_SIZE = 15;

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

// membership_end_date es una fecha sin hora: parsearla con `new Date(iso)` la
// trata como medianoche UTC y la muestra un día antes en Lima (UTC-5).
function formatDate(iso: string) {
  return parseDateOnly(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PaymentsPage() {
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [method, setMethod] = useState("");
  const [dateFrom, setDateFrom] = useState(searchParams.get("from") ?? "");
  const [dateTo, setDateTo] = useState(searchParams.get("to") ?? "");
  const [showFilters, setShowFilters] = useState(!!(searchParams.get("from") || searchParams.get("to")));

  const params = {
    page,
    page_size: PAGE_SIZE,
    ...(method && { method }),
    ...(dateFrom && { date_from: dateFrom }),
    ...(dateTo && { date_to: dateTo }),
  };

  const { data, isLoading, isError, isFetching } = usePayments(params);

  const filterParams = {
    ...(method && { method }),
    ...(dateFrom && { date_from: dateFrom }),
    ...(dateTo && { date_to: dateTo }),
  };
  const { data: summary } = usePaymentsSummary(filterParams);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadCsv("/payments/export/", filterParams);
    } catch {
      toast.error("No se pudo generar el archivo. Intenta de nuevo.");
    } finally {
      setExporting(false);
    }
  };

  const totalPages = data ? Math.ceil(data.count / PAGE_SIZE) : 1;
  const hasFilters = !!(method || dateFrom || dateTo);

  function clearFilters() {
    setMethod("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  function applyFilter() {
    setPage(1);
  }

  return (
    <div className="max-w-6xl">
      {/* Cabecera */}
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <Receipt size={13} className="text-blue-600" /> Caja
          </span>
        }
        title="Historial de pagos"
        subtitle={data ? `${data.count} ${data.count === 1 ? "registro" : "registros"}` : undefined}
        actions={
          <>
          <button
            onClick={handleExport}
            disabled={exporting || !data || data.count === 0}
            className="flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
            title="Descargar el período filtrado en Excel (CSV)"
          >
            <Download size={15} />
            {exporting ? "Generando…" : "Exportar"}
          </button>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-xl border cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
              hasFilters
                ? "border-blue-400 bg-blue-50 text-blue-700"
                : "border-slate-300 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal size={15} />
            Filtros
            {hasFilters && (
              <span className="bg-blue-600 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center tabular-nums">
                {[method, dateFrom, dateTo].filter(Boolean).length}
              </span>
            )}
          </button>
          </>
        }
      />

      {/* Panel de filtros */}
      {showFilters && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="min-w-[160px]">
              <Select
                label="Método"
                value={method}
                onChange={(e) => { setMethod(e.target.value); applyFilter(); }}
              >
                <option value="">Todos</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Select>
            </div>

            <Input
              label="Desde"
              type="date"
              value={dateFrom}
              min={MIN_OPERATIONAL_DATE}
              max={localTodayISO()}
              onChange={(e) => { setDateFrom(e.target.value); applyFilter(); }}
              className="w-auto"
            />

            <Input
              label="Hasta"
              type="date"
              value={dateTo}
              min={MIN_OPERATIONAL_DATE}
              max={localTodayISO()}
              onChange={(e) => { setDateTo(e.target.value); applyFilter(); }}
              className="w-auto"
            />

            {hasFilters && (
              <Button variant="ghost" onClick={clearFilters} icon={<X size={14} />}>
                Limpiar
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Resumen del período: el dueño ve cuánto sumó lo filtrado sin ir a Caja */}
      {summary && summary.count > 0 && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-white border border-slate-200 rounded-2xl px-5 py-4 mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              {hasFilters ? "Total del período filtrado" : "Total histórico"}
            </p>
            <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums leading-tight">
              S/ {Number(summary.total).toFixed(2)}
              <span className="ml-2 text-sm font-sans font-normal text-slate-400">
                · {summary.count} {summary.count === 1 ? "pago" : "pagos"}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {summary.by_method.map((m) => (
              <span
                key={m.method}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                  METHOD_COLORS[m.method] ?? "bg-slate-100 text-slate-600"
                }`}
              >
                {m.label}
                <span className="tabular-nums font-semibold">S/ {Number(m.total).toFixed(0)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Tabla */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className={`transition-opacity ${isFetching && !isLoading ? "opacity-60" : ""}`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Fecha
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Cliente
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide hidden md:table-cell">
                  Plan
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Monto
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide hidden sm:table-cell">
                  Método
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide hidden lg:table-cell">
                  Referencia
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide hidden lg:table-cell">
                  Vence
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-slate-100 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No se pudo cargar el historial de pagos.
                  </td>
                </tr>
              ) : !data || data.results.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-14 text-center">
                    <Receipt size={32} className="mx-auto text-slate-300 mb-2" />
                    <p className="text-slate-500 font-medium">Sin pagos registrados</p>
                    {hasFilters && (
                      <p className="text-slate-400 text-xs mt-1">
                        Prueba ajustando los filtros.
                      </p>
                    )}
                  </td>
                </tr>
              ) : (
                data.results.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDateTime(p.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/clients/${p.client}`}
                        className="font-medium text-slate-800 hover:text-blue-600 transition-colors"
                      >
                        {p.client_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-500 hidden md:table-cell">
                      {p.plan_name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800 whitespace-nowrap">
                      {p.currency} {Number(p.amount).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span
                        className={`inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full ${
                          METHOD_COLORS[p.method] ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {METHOD_LABELS[p.method] ?? p.method}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 hidden lg:table-cell font-mono text-xs">
                      {p.reference || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-500 hidden lg:table-cell">
                      {p.membership_end_date ? formatDate(p.membership_end_date) : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {data && totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50">
            <span className="text-xs text-slate-500">
              Página {page} de {totalPages} · {data.count} registros
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                icon={<ChevronLeft size={14} />}
              >
                Anterior
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Siguiente <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
