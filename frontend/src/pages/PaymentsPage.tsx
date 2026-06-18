import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Receipt, ChevronLeft, ChevronRight, SlidersHorizontal, X, Download } from "lucide-react";
import { usePayments } from "@/api/payments";
import { PAYMENT_METHODS } from "@/api/payments";
import { useAuthStore } from "@/store/authStore";
import { downloadReceipt } from "@/lib/receipt";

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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("es-PE", {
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
  const gymName = useAuthStore((s) => s.user?.gym_name);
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
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Receipt size={22} className="text-blue-600" />
          <h2 className="text-xl font-semibold text-slate-800">Historial de pagos</h2>
          {data && (
            <span className="text-sm text-slate-400 ml-1">
              ({data.count} {data.count === 1 ? "registro" : "registros"})
            </span>
          )}
        </div>
        <button
          onClick={() => setShowFilters((v) => !v)}
          className={`flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border transition-colors ${
            hasFilters
              ? "border-blue-400 bg-blue-50 text-blue-700"
              : "border-slate-300 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <SlidersHorizontal size={15} />
          Filtros
          {hasFilters && (
            <span className="bg-blue-600 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
              {[method, dateFrom, dateTo].filter(Boolean).length}
            </span>
          )}
        </button>
      </div>

      {/* Panel de filtros */}
      {showFilters && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4">
          <div className="flex flex-wrap gap-3 items-end">
            {/* Método */}
            <div className="min-w-[160px]">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Método
              </label>
              <select
                value={method}
                onChange={(e) => { setMethod(e.target.value); applyFilter(); }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Todos</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            {/* Desde */}
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Desde
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); applyFilter(); }}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Hasta */}
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Hasta
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); applyFilter(); }}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {hasFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 px-2 py-2"
              >
                <X size={14} />
                Limpiar
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tabla */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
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
                <th className="px-4 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-slate-100 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : isError ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No se pudo cargar el historial de pagos.
                  </td>
                </tr>
              ) : !data || data.results.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-14 text-center">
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
                    <td className="px-4 py-3">
                      <button
                        onClick={() =>
                          downloadReceipt(p, { gymName, clientName: p.client_name })
                        }
                        title="Descargar recibo"
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Download size={15} />
                      </button>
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
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="flex items-center gap-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg disabled:opacity-40 hover:bg-white transition-colors"
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="flex items-center gap-1 px-3 py-1.5 text-sm border border-slate-300 rounded-lg disabled:opacity-40 hover:bg-white transition-colors"
              >
                Siguiente <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
