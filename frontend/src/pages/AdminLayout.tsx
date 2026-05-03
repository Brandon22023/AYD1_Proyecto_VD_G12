import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  UsersIcon,
  ClipboardDocumentListIcon,
} from "@heroicons/react/24/outline";

const linkBase =
  "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold border transition";
const inactive =
  "bg-white/5 border-white/10 text-gray-200 hover:bg-white/10";
const active =
  "bg-white/15 border-white/25 text-white";

const AdminLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white">
      <div className="mx-auto w-full max-w-7xl px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          {/* SIDEBAR */}
          <aside className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur p-4 h-fit">
            <h2 className="text-lg font-bold mb-3">Panel Admin</h2>

            <nav className="space-y-2">
              <NavLink
                to="usuarios"
                className={({ isActive }) =>
                  `${linkBase} ${isActive ? active : inactive}`
                }
              >
                <UsersIcon className="w-5 h-5" />
                Ver usuarios
              </NavLink>

              <NavLink
                to="reportes"
                className={({ isActive }) =>
                  `${linkBase} ${isActive ? active : inactive}`
                }
              >
                <ClipboardDocumentListIcon className="w-5 h-5" />
                Reportes (Clientes)
              </NavLink>
            </nav>
          </aside>

          {/* CONTENIDO */}
          <main className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};

export default AdminLayout;
