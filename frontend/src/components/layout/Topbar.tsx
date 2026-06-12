import { Menu, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "@/api/axios";
import { useAuthStore } from "@/store/authStore";

interface TopbarProps {
  onMenuClick: () => void;
}

export default function Topbar({ onMenuClick }: TopbarProps) {
  const user = useAuthStore((s) => s.user);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = async () => {
    // Blacklist del refresh token en el backend (best-effort)
    if (refreshToken) {
      api.post("/auth/logout/", { refresh: refreshToken }).catch(() => {});
    }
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
