import { Menu, LogOut, Building2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import api from "@/api/axios";
import { useAuthStore } from "@/store/authStore";
import { useGymContext } from "@/store/gymContext";

interface TopbarProps {
  onMenuClick: () => void;
}

export default function Topbar({ onMenuClick }: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const logout = useAuthStore((s) => s.logout);
  const activeGym = useGymContext((s) => s.activeGym);
  const exitGym = useGymContext((s) => s.exitGym);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isSuperadmin = user?.role === "superadmin";

  const handleExitGym = async () => {
    // Cancela requests en vuelo antes de limpiar: como los queryKeys (ej.
    // ["dashboard","stats"]) no incluyen el gym_id, una respuesta tardía del
    // gym anterior podría sobrescribir el caché ya vacío con sus datos.
    await queryClient.cancelQueries();
    exitGym();
    queryClient.clear(); // descarta datos cacheados del gym anterior
    navigate("/gyms");
  };

  const handleLogout = async () => {
    // Blacklist del refresh token en el backend (best-effort)
    if (refreshToken) {
      api.post("/auth/logout/", { refresh: refreshToken }).catch(() => {});
    }
    exitGym();
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-10 h-14 bg-white border-b border-slate-200 flex items-center px-4 gap-4">
      <button
        onClick={onMenuClick}
        className="md:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
        aria-label="Abrir menú"
      >
        <Menu size={20} />
      </button>

      {/* Banner: superadmin administrando un gimnasio concreto */}
      {isSuperadmin && activeGym && (
        <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg pl-3 pr-1.5 py-1">
          <Building2 size={15} className="shrink-0" />
          <span className="text-sm font-medium truncate max-w-[160px]">
            {activeGym.name}
          </span>
          <button
            onClick={handleExitGym}
            className="flex items-center gap-1 text-xs text-blue-600 hover:text-white hover:bg-blue-600 px-2 py-1 rounded-md transition-colors"
            title="Salir del gimnasio"
          >
            <X size={13} />
            Salir
          </button>
        </div>
      )}

      <div className="flex-1" />

      <div className="flex items-center gap-3">
        <span className="text-sm text-slate-600 hidden sm:block">
          {user?.full_name}
        </span>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-600 px-2 py-1.5 rounded-md hover:bg-slate-100 transition-colors"
          title="Cerrar sesión"
        >
          <LogOut size={16} />
          <span className="hidden sm:block">Salir</span>
        </button>
      </div>
    </header>
  );
}
