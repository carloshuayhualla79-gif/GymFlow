import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore, type UserRole } from "@/store/authStore";

interface ProtectedRouteProps {
  /**
   * Si se especifica, además de requerir sesión, el rol del usuario debe
   * estar en esta lista. Sin esto, el backend igual rechaza la petición
   * (cada endpoint valida el rol por su cuenta), pero sin el guard acá el
   * usuario ve la pantalla y sus llamadas a la API simplemente fallan en
   * silencio — confuso, y expone la existencia/estructura de la pantalla
   * a quien no debería verla.
   */
  roles?: UserRole[];
}

export default function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const role = useAuthStore((s) => s.user?.role);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (roles && (!role || !roles.includes(role))) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
