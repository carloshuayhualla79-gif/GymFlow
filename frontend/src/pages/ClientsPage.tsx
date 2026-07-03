import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search, UserPlus, ChevronLeft, ChevronRight, Users, Upload, CheckCircle, AlertCircle, Trash2, Download } from "lucide-react";
import { useClients } from "@/api/clients";
import { downloadCsv } from "@/api/payments";
import { toast } from "@/store/toastStore";
import { useDebounce } from "@/hooks/useDebounce";
import MembershipBadge from "@/components/clients/MembershipBadge";
import type { ClientStatus } from "@/types/client";
import api from "@/api/axios";
import { useAuthStore } from "@/store/authStore";
import { useQueryClient } from "@tanstack/react-query";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Modal from "@/components/ui/Modal";

const PAGE_SIZE = 25;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function extractError(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { error?: string; detail?: string } } };
  return e?.response?.data?.error ?? e?.response?.data?.detail ?? fallback;
}

// ── Modal: Importar Excel ────────────────────────────────────────────────────

type ImportResult = {
  created: number;
  skipped: number;
  memberships_created: number;
  payments_created: number;
  checkins_created: number;
  total_rows: number;
  errors: { fila: number; error: string }[];
};

function ImportModal({ onClose }: { onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const gymId = useAuthStore((s) => s.user?.gym_id);
  const queryClient = useQueryClient();

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) { setFile(f); setResult(null); setError(null); }
  };

  const handleImport = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const params = gymId ? `?gym_id=${gymId}` : "";
      const { data } = await api.post<ImportResult>(`/clients/import/${params}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setError(extractError(err, "Error al importar el archivo."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Importar clientes desde Excel"
      icon={<Upload size={18} className="text-blue-600" />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {result ? "Cerrar" : "Cancelar"}
          </Button>
          {!result && (
            <Button onClick={handleImport} disabled={!file} loading={loading} icon={<Upload size={15} />}>
              {loading ? "Importando…" : "Importar"}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {!result && (
          <div className="bg-slate-50 rounded-xl p-3 text-sm text-slate-600 space-y-1">
            <p className="font-medium text-slate-700">Columnas requeridas en el Excel:</p>
            <div className="grid grid-cols-2 gap-x-4 mt-1 font-mono text-xs text-slate-500">
              <span>• nombres</span><span>• apellidos</span>
              <span>• tipo_documento</span><span>• numero_documento</span>
              <span>• fecha_nacimiento</span><span>• telefono</span>
              <span>• email</span><span>• notas</span>
              <span>• fecha_registro</span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              <code>fecha_registro</code>: fecha de inscripción (si se omite, se usa hoy).
            </p>
            <p className="text-xs text-slate-400 mt-2">
              tipo_documento: <code>dni</code>, <code>ce</code>, <code>passport</code>, <code>ruc</code>, <code>other</code>
            </p>
            <p className="font-medium text-slate-700 pt-2">Membresía y pago (opcional):</p>
            <div className="grid grid-cols-2 gap-x-4 mt-1 font-mono text-xs text-slate-500">
              <span>• plan</span><span>• precio_plan</span>
              <span>• duracion_dias</span><span>• fecha_inicio</span>
              <span>• fecha_fin</span><span>• monto_pagado</span>
              <span>• metodo_pago</span><span>• checkins</span>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Si incluyes <code>plan</code>, se crea la membresía. El estado (activa/vencida) se calcula con <code>fecha_fin</code>.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Si incluyes <code>monto_pagado</code>, se registra el pago (fechado en <code>fecha_inicio</code>) y aparece en ingresos.
              <code>metodo_pago</code>: <code>cash</code>, <code>card</code>, <code>yape</code>, <code>plin</code>, <code>transfer</code>.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              <code>checkins</code>: fechas de asistencias pasadas separadas por coma (ej. <code>2026-06-10,2026-06-14</code>).
            </p>
          </div>
        )}
        {result && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-green-700 bg-green-50 rounded-xl px-4 py-3">
              <CheckCircle size={18} />
              <span className="font-medium">Importación completada</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-green-50 rounded-xl p-3">
                <p className="text-2xl font-bold text-green-700 tabular-nums">{result.created}</p>
                <p className="text-xs text-green-600 mt-0.5">Creados</p>
              </div>
              <div className="bg-blue-50 rounded-xl p-3">
                <p className="text-2xl font-bold text-blue-700 tabular-nums">{result.memberships_created}</p>
                <p className="text-xs text-blue-600 mt-0.5">Membresías</p>
              </div>
              <div className="bg-violet-50 rounded-xl p-3">
                <p className="text-2xl font-bold text-violet-700 tabular-nums">{result.payments_created}</p>
                <p className="text-xs text-violet-600 mt-0.5">Pagos</p>
              </div>
              <div className="bg-teal-50 rounded-xl p-3">
                <p className="text-2xl font-bold text-teal-700 tabular-nums">{result.checkins_created}</p>
                <p className="text-xs text-teal-600 mt-0.5">Check-ins</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-2xl font-bold text-slate-600 tabular-nums">{result.skipped}</p>
                <p className="text-xs text-slate-500 mt-0.5">Omitidos</p>
              </div>
              <div className="bg-red-50 rounded-xl p-3">
                <p className="text-2xl font-bold text-red-600 tabular-nums">{result.errors.length}</p>
                <p className="text-xs text-red-500 mt-0.5">Errores</p>
              </div>
            </div>
            {result.errors.length > 0 && (
              <div className="bg-red-50 rounded-xl p-3 max-h-32 overflow-y-auto space-y-1">
                {result.errors.map((e, i) => (
                  <p key={i} className="text-xs text-red-700">
                    <span className="font-medium">Fila {e.fila}:</span> {e.error}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
        {!result && (
          <>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-blue-400 rounded-xl p-6 text-center cursor-pointer transition-colors group"
            >
              <Upload size={24} className="mx-auto text-slate-300 group-hover:text-blue-400 mb-2 transition-colors" />
              {file ? (
                <p className="text-sm font-medium text-slate-700">{file.name}</p>
              ) : (
                <>
                  <p className="text-sm text-slate-500">Haz clic para seleccionar el archivo</p>
                  <p className="text-xs text-slate-400 mt-1">Solo archivos .xlsx</p>
                </>
              )}
              <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleFile} className="hidden" />
            </div>
            {error && (
              <div className="flex items-center gap-2 text-red-700 bg-red-50 rounded-xl px-3 py-2 text-sm">
                <AlertCircle size={16} /> {error}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

// ── Modal: Eliminar cliente individual ───────────────────────────────────────

function DeleteClientModal({ clientId, clientName, onClose }: { clientId: string; clientName: string; onClose: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gymId = useAuthStore((s) => s.user?.gym_id);
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = gymId ? `?gym_id=${gymId}` : "";
      await api.delete(`/clients/${clientId}/${params}`);
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    } catch (err) {
      setError(extractError(err, "Error al eliminar el cliente."));
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Eliminar cliente"
      maxWidth="sm"
      icon={<Trash2 size={18} className="text-red-500" />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button
            onClick={handleDelete}
            loading={loading}
            icon={<Trash2 size={15} />}
            className="bg-red-600 hover:bg-red-700 border-0 text-white shadow-none"
          >
            {loading ? "Eliminando…" : "Eliminar"}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600">
          ¿Seguro que quieres eliminar a <span className="font-semibold text-slate-800">{clientName}</span>? Esta acción no se puede deshacer.
        </p>
        {error && (
          <div className="flex items-center gap-2 text-red-700 bg-red-50 rounded-xl px-3 py-2 text-sm">
            <AlertCircle size={16} /> {error}
          </div>
        )}
      </div>
    </Modal>
  );
}

// ── Modal: Eliminar todos ────────────────────────────────────────────────────

function DeleteAllModal({ total, onClose }: { total: number; onClose: () => void }) {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [deleted, setDeleted] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");
  const gymId = useAuthStore((s) => s.user?.gym_id);
  const queryClient = useQueryClient();

  const handleDelete = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = gymId ? `?gym_id=${gymId}` : "";
      const { data } = await api.delete<{ deleted: number }>(`/clients/delete-all/${params}`);
      setDeleted(data.deleted);
      setDone(true);
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setError(extractError(err, "Error al eliminar los clientes."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Eliminar todos los clientes"
      maxWidth="sm"
      icon={<Trash2 size={18} className="text-red-500" />}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{done ? "Cerrar" : "Cancelar"}</Button>
          {!done && (
            <Button
              onClick={handleDelete}
              disabled={confirm !== "ELIMINAR"}
              loading={loading}
              icon={<Trash2 size={15} />}
              className="bg-red-600 hover:bg-red-700 border-0 text-white shadow-none"
            >
              {loading ? "Eliminando…" : "Eliminar todos"}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {done ? (
          <div className="text-center py-4">
            <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
              <CheckCircle size={24} className="text-green-600" />
            </div>
            <p className="font-medium text-slate-800">{deleted} clientes eliminados</p>
            <p className="text-sm text-slate-500 mt-1">La lista de clientes está vacía ahora.</p>
          </div>
        ) : (
          <>
            <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-sm text-red-700">
              Esta acción eliminará <span className="font-bold">{total} clientes</span> del gimnasio. No se puede deshacer.
            </div>
            <Input
              label="Escribe ELIMINAR para confirmar"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="ELIMINAR"
            />
            {error && (
              <div className="flex items-center gap-2 text-red-700 bg-red-50 rounded-xl px-3 py-2 text-sm">
                <AlertCircle size={16} /> {error}
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

// ── Página principal ─────────────────────────────────────────────────────────

export default function ClientsPage() {
  const navigate = useNavigate();
  // Eliminar clientes (individual o masivo) queda reservado al superadmin.
  const isSuperadmin = useAuthStore((s) => s.user?.role === "superadmin");
  // Exportar la base de socios es acción de admin (el backend también lo exige).
  const isAdmin = useAuthStore((s) => s.user?.role === "admin" || s.user?.role === "superadmin");
  const [exporting, setExporting] = useState(false);
  const [searchParams] = useSearchParams();
  const initialStatus = searchParams.get("status");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState<ClientStatus | "">(
    initialStatus === "active" || initialStatus === "inactive" ? initialStatus : ""
  );
  const [page, setPage] = useState(1);
  const [showImport, setShowImport] = useState(false);
  const [showDeleteAll, setShowDeleteAll] = useState(false);
  const [deleteClient, setDeleteClient] = useState<{ id: string; name: string } | null>(null);

  const search = useDebounce(searchInput, 300);

  const handleSearchInput = (value: string) => {
    setSearchInput(value);
    // Al escribir una búsqueda explícita, el filtro de estado (heredado p.ej.
    // del enlace "Clientes activos" del dashboard) no debe ocultar resultados
    // que coincidan por nombre/código/documento/teléfono.
    if (value.trim() && status) setStatus("");
  };

  const filterKey = `${search}|${status}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const { data, isLoading, isError, isFetching } = useClients({
    search,
    status,
    page,
    page_size: PAGE_SIZE,
  });

  const clients = data?.results ?? [];
  const total = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = search !== "" || status !== "";

  return (
    <div>
      {showImport && <ImportModal onClose={() => setShowImport(false)} />}
      {showDeleteAll && <DeleteAllModal total={total} onClose={() => setShowDeleteAll(false)} />}
      {deleteClient && (
        <DeleteClientModal
          clientId={deleteClient.id}
          clientName={deleteClient.name}
          onClose={() => setDeleteClient(null)}
        />
      )}

      <PageHeader
        title="Clientes"
        subtitle={total > 0 ? `${total} ${total === 1 ? "cliente" : "clientes"}` : undefined}
        actions={
          <>
            {isSuperadmin && total > 0 && (
              <Button variant="danger" onClick={() => setShowDeleteAll(true)} icon={<Trash2 size={16} />}>
                Eliminar todos
              </Button>
            )}
            {isAdmin && total > 0 && (
              <Button
                variant="secondary"
                onClick={async () => {
                  setExporting(true);
                  try {
                    await downloadCsv("/clients/export/", {
                      search: search || undefined,
                      status: status || undefined,
                    });
                  } catch {
                    toast.error("No se pudo generar el archivo. Intenta de nuevo.");
                  } finally {
                    setExporting(false);
                  }
                }}
                loading={exporting}
                icon={<Download size={16} />}
                title="Descargar la lista (con los filtros aplicados) en Excel (CSV)"
              >
                Exportar
              </Button>
            )}
            <Button variant="secondary" onClick={() => setShowImport(true)} icon={<Upload size={16} />}>
              Importar Excel
            </Button>
            <Button onClick={() => navigate("/clients/new")} icon={<UserPlus size={16} />}>
              Nuevo cliente
            </Button>
          </>
        }
      />

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex-1 min-w-[220px]">
          <Input
            icon={<Search size={16} />}
            value={searchInput}
            onChange={(e) => handleSearchInput(e.target.value)}
            placeholder="Buscar por nombre, código, documento o teléfono…"
            aria-label="Buscar clientes"
          />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value as ClientStatus | "")}>
          <option value="">Todos los estados</option>
          <option value="active">Activos</option>
          <option value="inactive">Inactivos</option>
        </Select>
      </div>

      {/* Tabla */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            {/* En móvil solo Nombre + Membresía: 6 columnas comprimidas eran ilegibles */}
            <tr className="bg-slate-50 text-slate-500 text-left">
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium hidden sm:table-cell">Código</th>
              <th className="px-4 py-3 font-medium hidden md:table-cell">Teléfono</th>
              <th className="px-4 py-3 font-medium">Membresía</th>
              <th className="px-4 py-3 font-medium hidden lg:table-cell">Registro</th>
              <th className="px-4 py-3 font-medium w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <SkeletonRows />
            ) : isError ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-red-600">
                  Error al cargar los clientes. Intenta de nuevo.
                </td>
              </tr>
            ) : clients.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState
                    hasFilters={hasFilters}
                    onCreate={() => navigate("/clients/new")}
                    onImport={() => setShowImport(true)}
                  />
                </td>
              </tr>
            ) : (
              clients.map((c) => {
                const go = () => navigate(`/clients/${c.id}`);
                return (
                  <tr
                    key={c.id}
                    onClick={go}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") { e.preventDefault(); go(); }
                    }}
                    className="hover:bg-slate-50 cursor-pointer transition-colors group focus:outline-none focus-visible:bg-blue-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/60"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{c.full_name}</p>
                      <p className="text-xs text-slate-400 font-mono sm:hidden">{c.client_code}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs hidden sm:table-cell">{c.client_code}</td>
                    <td className="px-4 py-3 text-slate-600 hidden md:table-cell">{c.phone || "—"}</td>
                    <td className="px-4 py-3">
                      <MembershipBadge membership={c.active_membership} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 tabular-nums hidden lg:table-cell">{formatDate(c.created_at)}</td>
                    <td className="px-4 py-3">
                      {isSuperadmin && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteClient({ id: c.id, name: c.full_name });
                          }}
                          className="p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60"
                          title="Eliminar cliente"
                          aria-label={`Eliminar a ${c.full_name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      {!isLoading && clients.length > 0 && (
        <div className="flex items-center justify-between mt-4 text-sm text-slate-500">
          <span className="tabular-nums">
            Página {page} de {totalPages}
            {isFetching && <span className="ml-2 text-slate-400">actualizando…</span>}
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!data?.previous}
              icon={<ChevronLeft size={16} />}
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={!data?.next}
            >
              Siguiente
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <tr key={i}>
          {Array.from({ length: 6 }).map((__, j) => (
            <td key={j} className="px-4 py-3">
              <div className="h-4 bg-slate-100 rounded animate-pulse" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function EmptyState({ hasFilters, onCreate, onImport }: { hasFilters: boolean; onCreate: () => void; onImport: () => void }) {
  return (
    <div className="px-4 py-16 flex flex-col items-center text-center">
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
        <Users size={22} className="text-slate-400" />
      </div>
      {hasFilters ? (
        <>
          <p className="text-slate-700 font-medium">Sin resultados</p>
          <p className="text-sm text-slate-500 mt-1">No hay clientes que coincidan con la búsqueda.</p>
        </>
      ) : (
        <>
          <p className="text-slate-700 font-medium">Aún no hay clientes</p>
          <p className="text-sm text-slate-500 mt-1 mb-4">Registra tu primer socio o importa desde Excel.</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onImport} icon={<Upload size={16} />}>
              Importar Excel
            </Button>
            <Button onClick={onCreate} icon={<UserPlus size={16} />}>
              Nuevo cliente
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
