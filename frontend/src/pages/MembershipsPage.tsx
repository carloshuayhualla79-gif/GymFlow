import { useState } from "react";
import { Plus, Pencil, Dumbbell } from "lucide-react";
import { usePlans, useTogglePlan } from "@/api/plans";
import { useAuthStore } from "@/store/authStore";
import { cn } from "@/lib/utils";
import PlanModal from "@/components/memberships/PlanModal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import type { MembershipPlan } from "@/types/membership";

const CURRENCY_SYMBOL: Record<string, string> = { PEN: "S/", USD: "$" };

export default function MembershipsPage() {
  const role = useAuthStore((s) => s.user?.role ?? "trainer");
  const isAdmin = role === "admin" || role === "superadmin";

  const { data: plans, isLoading, isError } = usePlans();
  const toggleMutation = useTogglePlan();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MembershipPlan | null>(null);
  const [toggling, setToggling] = useState<MembershipPlan | null>(null);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };
  const openEdit = (plan: MembershipPlan) => {
    setEditing(plan);
    setModalOpen(true);
  };

  const confirmToggle = async () => {
    if (!toggling) return;
    await toggleMutation.mutateAsync({
      id: toggling.id,
      is_active: !toggling.is_active,
    });
    setToggling(null);
  };

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl font-semibold text-slate-800">Planes de membresía</h2>
        {isAdmin && (
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3.5 py-2 rounded-lg transition-colors"
          >
            <Plus size={16} />
            Nuevo plan
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-slate-500 text-left">
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Precio</th>
              <th className="px-4 py-3 font-medium">Duración</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              {isAdmin && <th className="px-4 py-3 font-medium text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}>
                  {Array.from({ length: isAdmin ? 5 : 4 }).map((__, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 bg-slate-100 rounded animate-pulse" />
                    </td>
                  ))}
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-red-600">
                  Error al cargar los planes.
                </td>
              </tr>
            ) : !plans || plans.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <div className="px-4 py-16 flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                      <Dumbbell size={22} className="text-slate-400" />
                    </div>
                    <p className="text-slate-700 font-medium">Aún no hay planes</p>
                    {isAdmin && (
                      <>
                        <p className="text-sm text-slate-500 mt-1 mb-4">
                          Crea tu primer plan para empezar a vender membresías.
                        </p>
                        <button
                          onClick={openCreate}
                          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3.5 py-2 rounded-lg transition-colors"
                        >
                          <Plus size={16} />
                          Nuevo plan
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              plans.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-800">{p.name}</p>
                    {p.description && (
                      <p className="text-xs text-slate-400">{p.description}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {CURRENCY_SYMBOL[p.currency] ?? p.currency} {p.price}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.duration_days} {p.duration_days === 1 ? "día" : "días"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium",
                        p.is_active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      )}
                    >
                      {p.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(p)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                          title="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => setToggling(p)}
                          className={cn(
                            "text-xs font-medium px-2.5 py-1 rounded-md transition-colors",
                            p.is_active
                              ? "text-red-600 hover:bg-red-50"
                              : "text-emerald-600 hover:bg-emerald-50"
                          )}
                        >
                          {p.is_active ? "Desactivar" : "Activar"}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PlanModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        plan={editing}
      />

      <ConfirmDialog
        open={!!toggling}
        title={toggling?.is_active ? "Desactivar plan" : "Activar plan"}
        message={
          toggling?.is_active
            ? `¿Desactivar "${toggling?.name}"? No aparecerá al asignar nuevas membresías, pero las existentes no se ven afectadas.`
            : `¿Activar "${toggling?.name}"? Volverá a estar disponible para asignar.`
        }
        confirmLabel={toggling?.is_active ? "Desactivar" : "Activar"}
        danger={toggling?.is_active}
        loading={toggleMutation.isPending}
        onConfirm={confirmToggle}
        onClose={() => setToggling(null)}
      />
    </div>
  );
}
