import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, UserPlus, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { useClients } from "@/api/clients";
import { useDebounce } from "@/hooks/useDebounce";
import MembershipBadge from "@/components/clients/MembershipBadge";
import type { ClientStatus } from "@/types/client";

const PAGE_SIZE = 25;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function ClientsPage() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState<ClientStatus | "">("");
  const [page, setPage] = useState(1);

  const search = useDebounce(searchInput, 300);

  // Al cambiar búsqueda o filtro, volver a la primera página.
  // Ajuste en fase de render (patrón recomendado por React, sin useEffect).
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
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Clientes</h2>
          {total > 0 && (
            <p className="text-sm text-slate-500">
              {total} {total === 1 ? "cliente" : "clientes"}
            </p>
          )}
        </div>
        <button
          onClick={() => navigate("/clients/new")}
          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3.5 py-2 rounded-lg transition-colors"
        >
          <UserPlus size={16} />
          Nuevo cliente
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar por nombre, código, documento o teléfono…"
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as ClientStatus | "")}
          className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Todos los estados</option>
          <option value="active">Activos</option>
          <option value="inactive">Inactivos</option>
        </select>
      </div>

      {/* Tabla / estados */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-slate-500 text-left">
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Código</th>
              <th className="px-4 py-3 font-medium">Teléfono</th>
              <th className="px-4 py-3 font-medium">Membresía</th>
              <th className="px-4 py-3 font-medium">Registro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <SkeletonRows />
            ) : isError ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-red-600">
                  Error al cargar los clientes. Intenta de nuevo.
                </td>
              </tr>
            ) : clients.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState
                    hasFilters={hasFilters}
                    onCreate={() => navigate("/clients/new")}
                  />
                </td>
              </tr>
            ) : (
              clients.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => navigate(`/clients/${c.id}`)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {c.full_name}
                  </td>
                  <td className="px-4 py-3 text-slate-500 font-mono text-xs">
                    {c.client_code}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {c.phone || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <MembershipBadge membership={c.active_membership} />
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {formatDate(c.created_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      {!isLoading && clients.length > 0 && (
        <div className="flex items-center justify-between mt-4 text-sm text-slate-500">
          <span>
            Página {page} de {totalPages}
            {isFetching && <span className="ml-2 text-slate-400">actualizando…</span>}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={!data?.previous}
              className="flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
            >
              <ChevronLeft size={16} />
              Anterior
            </button>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={!data?.next}
              className="flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 transition-colors"
            >
              Siguiente
              <ChevronRight size={16} />
            </button>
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
          {Array.from({ length: 5 }).map((__, j) => (
            <td key={j} className="px-4 py-3">
              <div className="h-4 bg-slate-100 rounded animate-pulse" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function EmptyState({
  hasFilters,
  onCreate,
}: {
  hasFilters: boolean;
  onCreate: () => void;
}) {
  return (
    <div className="px-4 py-16 flex flex-col items-center text-center">
      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
        <Users size={22} className="text-slate-400" />
      </div>
      {hasFilters ? (
        <>
          <p className="text-slate-700 font-medium">Sin resultados</p>
          <p className="text-sm text-slate-500 mt-1">
            No hay clientes que coincidan con la búsqueda.
          </p>
        </>
      ) : (
        <>
          <p className="text-slate-700 font-medium">Aún no hay clientes</p>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Registra tu primer socio para empezar.
          </p>
          <button
            onClick={onCreate}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3.5 py-2 rounded-lg transition-colors"
          >
            <UserPlus size={16} />
            Nuevo cliente
          </button>
        </>
      )}
    </div>
  );
}
