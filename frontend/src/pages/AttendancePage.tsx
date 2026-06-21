import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckSquare,
  Search,
  X,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import { useClients } from "@/api/clients";
import { localTodayISO, parseDateOnly, MIN_OPERATIONAL_DATE } from "@/lib/utils";
import { useCheckIn, useAttendances } from "@/api/activity";
import { parseApiError } from "@/lib/apiErrors";
import MembershipBadge from "@/components/clients/MembershipBadge";
import { useDebounce } from "@/hooks/useDebounce";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import type { Client } from "@/types/client";
import type { CheckInResult } from "@/api/activity";

const PAGE_SIZE = 20;

function todayISO() {
  return localTodayISO();
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// historyDate es una fecha sin hora (input type="date"): parsearla con
// `new Date(iso)` la trata como medianoche UTC y la muestra un día antes en Lima.
function formatDate(iso: string) {
  return parseDateOnly(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const METHOD_LABELS: Record<string, string> = {
  manual: "Manual",
  qr: "QR",
  card: "Tarjeta",
};

// ── Avatar: foto del cliente o iniciales como respaldo ─────────
function Avatar({
  photoUrl,
  initials,
  sizeClass,
  fallbackClass,
}: {
  photoUrl?: string | null;
  initials: string;
  sizeClass: string; // ej. "w-10 h-10"
  fallbackClass: string; // colores/tamaño de texto del respaldo
}) {
  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 flex items-center justify-center font-semibold ${
        photoUrl ? "bg-slate-100" : fallbackClass
      }`}
    >
      {photoUrl ? (
        <img src={photoUrl} alt={initials} className="w-full h-full object-cover" />
      ) : (
        initials
      )}
    </div>
  );
}

// ── Client search combobox ────────────────────────────────────

interface ClientSearchProps {
  selected: Client | null;
  onSelect: (c: Client | null) => void;
  disabled?: boolean;
}

function ClientSearch({ selected, onSelect, disabled }: ClientSearchProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const debouncedQuery = useDebounce(query, 250);
  const containerRef = useRef<HTMLDivElement>(null);

  // Sin filtro de estado: también queremos encontrar clientes con membresía
  // vencida (marcados como inactivos). El check-in mostrará el aviso.
  const { data, isFetching } = useClients({
    search: debouncedQuery || undefined,
    status: "",
    page_size: 8,
  });

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  if (selected) {
    return (
      <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar
            photoUrl={selected.photo_url}
            initials={`${selected.first_name.charAt(0)}${selected.last_name.charAt(0)}`}
            sizeClass="w-14 h-14"
            fallbackClass="bg-blue-600 text-white text-base"
          />
          <div>
            <p className="font-semibold text-slate-800">{selected.full_name}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-xs text-slate-500">{selected.client_code}</span>
              {selected.active_membership && (
                <MembershipBadge membership={selected.active_membership} />
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          disabled={disabled}
          className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-blue-100 transition-colors"
          title="Cambiar cliente"
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar por nombre o código…"
          className="w-full pl-9 pr-4 py-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
          autoComplete="off"
        />
        {isFetching && (
          <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 animate-spin" />
        )}
      </div>

      {open && (data?.results ?? []).length > 0 && (
        <ul className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden max-h-64 overflow-y-auto">
          {data!.results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onSelect(c); setQuery(""); setOpen(false); }}
                className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 text-left transition-colors"
              >
                <Avatar
                  photoUrl={c.photo_url}
                  initials={`${c.first_name.charAt(0)}${c.last_name.charAt(0)}`}
                  sizeClass="w-8 h-8"
                  fallbackClass="bg-slate-200 text-slate-600 text-xs"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{c.full_name}</p>
                  <p className="text-xs text-slate-400 font-mono">{c.client_code}</p>
                </div>
                {c.active_membership && (
                  <MembershipBadge membership={c.active_membership} />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && query.length > 0 && !isFetching && (data?.results ?? []).length === 0 && (
        <div className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg px-4 py-3 text-sm text-slate-400">
          Sin resultados para "{query}"
        </div>
      )}
    </div>
  );
}

// ── Feedback banner ───────────────────────────────────────────

function FeedbackBanner({
  result,
  onDismiss,
}: {
  result: CheckInResult;
  onDismiss: () => void;
}) {
  if (result.access_granted) {
    return (
      <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-300 rounded-xl px-4 py-3">
        <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="font-semibold text-emerald-800">{result.message}</p>
          {result.attendance && (
            <p className="text-xs text-emerald-600 mt-0.5">
              Check-in registrado a las {formatTime(result.attendance.check_in_time)}
            </p>
          )}
        </div>
        <button onClick={onDismiss} className="text-emerald-400 hover:text-emerald-600">
          <X size={16} />
        </button>
      </div>
    );
  }

  const isDuplicate = result.message.toLowerCase().includes("ya registr");
  const Icon = isDuplicate ? AlertCircle : XCircle;
  const colors = isDuplicate
    ? "bg-amber-50 border-amber-300 text-amber-800"
    : "bg-red-50 border-red-300 text-red-800";
  const iconColor = isDuplicate ? "text-amber-500" : "text-red-500";

  return (
    <div className={`flex items-start gap-3 border rounded-xl px-4 py-3 ${colors}`}>
      <Icon size={20} className={`${iconColor} shrink-0 mt-0.5`} />
      <div className="flex-1">
        <p className="font-semibold">{result.message}</p>
      </div>
      <button onClick={onDismiss} className="opacity-50 hover:opacity-80">
        <X size={16} />
      </button>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────

export default function AttendancePage() {
  const [selected, setSelected] = useState<Client | null>(null);
  const method = "manual";
  const [notes, setNotes] = useState("");
  const [feedback, setFeedback] = useState<CheckInResult | null>(null);

  // History filters
  const [historyDate, setHistoryDate] = useState(todayISO());
  const [historyPage, setHistoryPage] = useState(1);

  const checkIn = useCheckIn();
  const { data: history, isLoading: loadingHistory } = useAttendances({
    date_from: historyDate,
    date_to: historyDate,
    page: historyPage,
    page_size: PAGE_SIZE,
  });

  const totalPages = history ? Math.ceil(history.count / PAGE_SIZE) : 1;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setFeedback(null);
    try {
      const result = await checkIn.mutateAsync({
        client_id: selected.id,
        check_in_method: method,
        notes: notes.trim() || undefined,
      });
      setFeedback(result);
      if (result.access_granted) {
        setSelected(null);
        setNotes("");
        setHistoryDate(todayISO());
        setHistoryPage(1);
      }
    } catch (err: unknown) {
      // Errores no esperados (ej. 400 gym_id, sin conexión): mostrarlos
      // como feedback rojo en vez de fallar en silencio.
      const { general } = parseApiError(err);
      setFeedback({ access_granted: false, message: general });
    }
  }

  return (
    <div className="max-w-5xl">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <CheckSquare size={13} className="text-blue-600" /> Asistencia
          </span>
        }
        title="Check-in"
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* ── Panel izquierdo: formulario check-in ── */}
        <div className="lg:col-span-2">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-700">Registrar entrada</h3>

            {feedback && (
              <FeedbackBanner result={feedback} onDismiss={() => setFeedback(null)} />
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Búsqueda de cliente */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Cliente <span className="text-red-500">*</span>
                </label>
                <ClientSearch
                  selected={selected}
                  onSelect={setSelected}
                  disabled={checkIn.isPending}
                />
              </div>

              {/* Notas opcionales */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Notas <span className="text-slate-400 font-normal">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Observación…"
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
                />
              </div>

              <Button
                type="submit"
                disabled={!selected}
                loading={checkIn.isPending}
                icon={<CheckSquare size={18} />}
                className="w-full py-2.5"
              >
                Registrar check-in
              </Button>
            </form>
          </div>
        </div>

        {/* ── Panel derecho: historial del día ── */}
        <div className="lg:col-span-3">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {/* Cabecera con selector de fecha */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-2">
                <CalendarDays size={16} className="text-slate-500" />
                <span className="text-sm font-semibold text-slate-700">
                  {historyDate === todayISO() ? "Hoy" : formatDate(historyDate)}
                </span>
                {history && (
                  <span className="text-xs text-slate-400">
                    · {history.count} {history.count === 1 ? "entrada" : "entradas"}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {historyDate !== todayISO() && (
                  <button
                    onClick={() => { setHistoryDate(todayISO()); setHistoryPage(1); }}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    Hoy
                  </button>
                )}
                <input
                  type="date"
                  value={historyDate}
                  min={MIN_OPERATIONAL_DATE}
                  max={todayISO()}
                  onChange={(e) => { setHistoryDate(e.target.value); setHistoryPage(1); }}
                  className="text-xs border border-slate-300 rounded-xl px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/60 focus:border-blue-400 transition-shadow"
                />
              </div>
            </div>

            {/* Lista */}
            {loadingHistory ? (
              <div className="divide-y divide-slate-100">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 animate-pulse shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3.5 bg-slate-100 rounded animate-pulse w-40" />
                      <div className="h-3 bg-slate-100 rounded animate-pulse w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : !history || history.results.length === 0 ? (
              <div className="flex flex-col items-center text-center py-14">
                <CheckSquare size={32} className="text-slate-300 mb-2" />
                <p className="text-slate-500 font-medium">Sin entradas registradas</p>
                <p className="text-slate-400 text-xs mt-1">
                  {historyDate === todayISO()
                    ? "Aún no hay check-ins hoy."
                    : `No hubo entradas el ${formatDate(historyDate)}.`}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {history.results.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors">
                    <Avatar
                      photoUrl={a.client_photo_url}
                      initials={a.client_name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                      sizeClass="w-9 h-9"
                      fallbackClass="bg-emerald-100 text-emerald-700 text-xs"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        to={`/clients/${a.client}`}
                        className="text-sm font-medium text-slate-800 hover:text-blue-600 transition-colors truncate block"
                      >
                        {a.client_name}
                      </Link>
                      <p className="text-xs text-slate-400 font-mono">{a.client_code}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-slate-700">
                        {formatTime(a.check_in_time)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {METHOD_LABELS[a.check_in_method] ?? a.check_in_method}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Paginación */}
            {history && totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-100 bg-slate-50">
                <span className="text-xs text-slate-400">
                  Página {historyPage} de {totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={historyPage === 1}
                    onClick={() => setHistoryPage((p) => p - 1)}
                    className="p-1 rounded border border-slate-300 disabled:opacity-40 hover:bg-white transition-colors"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    disabled={historyPage >= totalPages}
                    onClick={() => setHistoryPage((p) => p + 1)}
                    className="p-1 rounded border border-slate-300 disabled:opacity-40 hover:bg-white transition-colors"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
