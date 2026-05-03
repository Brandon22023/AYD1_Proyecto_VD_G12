import React from "react";
import { NavLink } from "react-router-dom";
import {
  UsersIcon,
  ClipboardDocumentListIcon,
  HomeIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/outline";
import { BanknotesIcon } from "@heroicons/react/20/solid";


type Item = { to: string; label: string; icon: React.ReactNode };

const base =
  "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold border transition";
const inactive =
  "bg-white/5 border-white/10 text-gray-200 hover:bg-white/10";
const active =
  "bg-white/15 border-white/25 text-white";

const items: Item[] = [
  { to: "/gestion_usuarios", label: "Usuarios", icon: <UsersIcon className="w-5 h-5" /> },
  { to: "/reporte_vista", label: "Reportes (Clientes)", icon: <ClipboardDocumentListIcon className="w-5 h-5" /> },
  { to: "/cambios_perfiles", label: "Solicitudes de Cambio", icon: <HomeIcon className="w-5 h-5" /> },
  { to: "/admin_reembolsos", label: "Solicitudes de Reembolso", icon: <BanknotesIcon className="w-5 h-5" /> },
]

const AdminSidebar: React.FC = () => {
  return (
    <aside className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur p-4 h-fit">
      <h2 className="text-lg font-bold mb-3">Panel Admin</h2>

      <nav className="space-y-2">
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            className={({ isActive }) =>
              `${base} ${isActive ? active : inactive}`
            }
          >
            {it.icon}
            {it.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
};

export default AdminSidebar;
