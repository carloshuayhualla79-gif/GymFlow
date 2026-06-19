import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  CreditCard,
  CheckSquare,
  Dumbbell,
  UserCog,
  Building2,
  Wallet,
  Crown,
  Receipt,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore, type UserRole } from "@/store/authStore";
import { useGymContext } from "@/store/gymContext";

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: UserRole[];
  // Secciones propias de un gimnasio: para el superadmin solo se muestran
  // cuando "entró" a un gimnasio concreto (no en la vista de plataforma).
  gymScoped?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard size={18} />,
    roles: ["superadmin", "admin", "trainer"],
  },
  {
    to: "/clients",
    label: "Clientes",
    icon: <Users size={18} />,
    roles: ["superadmin", "admin", "trainer"],
    gymScoped: true,
  },
  {
    to: "/memberships",
    label: "Membresías",
    icon: <Dumbbell size={18} />,
    roles: ["superadmin", "admin", "trainer"],
    gymScoped: true,
  },
  {
    to: "/payments",
    label: "Pagos",
    icon: <CreditCard size={18} />,
    roles: ["superadmin", "admin"],
    gymScoped: true,
  },
  {
    to: "/cash",
    label: "Caja",
    icon: <Wallet size={18} />,
    roles: ["superadmin", "admin"],
    gymScoped: true,
  },
  {
    to: "/attendance",
    label: "Check-in",
    icon: <CheckSquare size={18} />,
    roles: ["superadmin", "admin", "trainer"],
    gymScoped: true,
  },
  {
    to: "/staff",
    label: "Staff",
    icon: <UserCog size={18} />,
    roles: ["superadmin", "admin"],
    gymScoped: true,
  },
  {
    to: "/suscripcion",
    label: "Suscripción",
    icon: <Crown size={18} />,
    roles: ["superadmin", "admin", "trainer"],
    gymScoped: true,
  },
  {
    to: "/facturacion",
    label: "Facturación",
    icon: <Receipt size={18} />,
    roles: ["superadmin"],
  },
  {
    to: "/gyms",
    label: "Gimnasios",
    icon: <Building2 size={18} />,
    roles: ["superadmin"],
  },
];

function initials(name?: string | null): string {
  if (!name) return "·";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "·";
}

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? "trainer";
  const activeGym = useGymContext((s) => s.activeGym);
  const isSuperadmin = role === "superadmin";

  const visibleItems = NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(role)) return false;
    // El superadmin solo ve las secciones de gimnasio cuando entró a uno.
    if (isSuperadmin && item.gymScoped && !activeGym) return false;
    return true;
  });

  return (
    <>
      {/* Overlay móvil */}
      {open && (
        <div
          className="fixed inset-0 z-20 bg-black/50 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-30 h-full w-64 bg-slate-900 text-slate-300 flex flex-col transition-transform duration-200",
          "md:static md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Marca */}
        <div className="flex items-center justify-between px-5 py-5">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-md bg-blue-500 flex items-center justify-center">
              <Dumbbell size={17} className="text-white" />
            </span>
            <span className="font-display text-lg font-semibold text-white tracking-tight">
              GymFlow
            </span>
          </div>
          <button
            onClick={onClose}
            className="md:hidden text-slate-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        {/* Contexto: gimnasio del admin, o vista de plataforma / gym activo del superadmin */}
        {isSuperadmin ? (
          <div className="mx-5 mb-2 px-3 py-2 rounded-lg bg-white/5 ring-1 ring-white/5">
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              {activeGym ? "Administrando" : "Vista"}
            </p>
            <p className="text-sm text-slate-200 truncate font-medium">
              {activeGym ? activeGym.name : "Plataforma (todos los gimnasios)"}
            </p>
          </div>
        ) : (
          user?.gym_name && (
            <div className="mx-5 mb-2 px-3 py-2 rounded-lg bg-white/5 ring-1 ring-white/5">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Gimnasio</p>
              <p className="text-sm text-slate-200 truncate font-medium">{user.gym_name}</p>
            </div>
          )
        )}

        {/* Nav */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  "group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-white/[0.08] text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      "absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-blue-500 transition-opacity",
                      isActive ? "opacity-100" : "opacity-0 group-hover:opacity-40"
                    )}
                  />
                  {item.icon}
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer: usuario */}
        <div className="m-3 mt-0 flex items-center gap-3 px-3 py-3 rounded-lg bg-white/5">
          <span className="w-9 h-9 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            {initials(user?.full_name)}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-slate-100 truncate">{user?.full_name}</p>
            <p className="text-xs text-slate-500 capitalize">{role.replace("_", " ")}</p>
          </div>
        </div>
      </aside>
    </>
  );
}
