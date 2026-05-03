import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserIcon,
  UsersIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { BellIcon } from "@heroicons/react/20/solid";
import Button from "./Button";
import type { AuthUser } from "../util/auth";
import { ShoppingCartIcon } from "@heroicons/react/24/outline";
import type { ReactNode } from "react";
import { useNotificationPanel } from "./NotificacionesPanel";

const API_BASE =
  (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

type Props = {
  onLogout?: () => void;
  user?: AuthUser;
};

type NavLink = {
  label: string | ReactNode;
  to: string;
};

/* ===================== LINKS ===================== */

const adminLinks: NavLink[] = [
  { label: "Registros", to: "/admin" },
  { label: "Usuarios", to: "/gestion_usuarios" },
  { label: "Reportes", to: "/reportes_admin" },
  { label: "Información", to: "/ver_informacion" },
];

const socioLinks: NavLink[] = [
  { label: "Alojamientos", to: "/panel_socio" },
  { label: "Cupones", to: "/cupones_socios" },
  { label: "Reporte de socios", to: "/reportes_socios" },
  { label: "Reportar Usuarios", to: "/reportar_usuario" },
];

const aerolineaLinks: NavLink[] = [
  { label: "Vuelos", to: "/vuelos_aerolinea" },
  { label: "Reportes", to: "/reportes_aerolinea" },
  { label: "Cupones", to: "/cupones_aerolinea" },
];

const clientLinks: NavLink[] = [
  { label: "Alojamientos", to: "/alojamientos_clientes" },
  { label: "Vuelos", to: "/vuelos_clientes" },
  { label: "Pagos", to: "/gestion_pagos" },
  { label: "Reportes", to: "/reportes_clientes" },
];

export const Navbar: React.FC<Props> = ({ onLogout, user }) => {
  const navigate = useNavigate();
  const [openProfile, setOpenProfile] = useState(false);
  const {
    toggle,
    setOpen,
    notifications,
    setNotifications,
    hasUnread,
    setHasUnread,
  } = useNotificationPanel();

  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!profileRef.current) return;
      if (!profileRef.current.contains(e.target as Node)) setOpenProfile(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenProfile(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const isAdmin = user?.role === "admin";
  const isSocio = user?.role === "socio";
  const isAerolinea = user?.role === "aerolinea";
  const isCliente = !isAdmin && !isSocio && !isAerolinea;

  useEffect(() => {
    // para aerolínea: consultar solicitudes y mostrar notificaciones cuando se aprueben/rechacen
    if (!isAerolinea || !user?.id) return;

    let mounted = true;
    const fetchSolicitudes = async () => {
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        const res = await fetch(
          `${API_BASE}/aerolinea/${encodeURIComponent(
            String(user.id)
          )}/perfil/solicitudes`,
          {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          }
        );
        const json = await res.json();
        if (!mounted) return;
        if (!json || !json.data) return;

        const items = Array.isArray(json.data) ? json.data : [];
        const relevant = items.filter((it: any) => {
          if (!it || !it.estado) return false;
          const estado = String(it.estado).toLowerCase();
          return estado.startsWith("aprob") || estado.startsWith("rechaz");
        });

        const mapped = relevant.map((it: any) => ({
          id_solicitud: it.id_solicitud,
          tipo_usuario: it.tipo_usuario,
          id_usuario: it.id_usuario,
          estado: it.estado,
          fecha_respuesta: it.fecha_respuesta ?? null,
          comentario_admin: it.comentario_admin ?? null,
        }));

        // Merge new mapped items with existing notifications (preserve history)
        const prev = Array.isArray(notifications) ? notifications : [];
        const prevMap = new Map<number, any>();
        prev.forEach((p: any) => prevMap.set(Number(p.id_solicitud), p));

        let foundNew = false;
        mapped.forEach((m: any) => {
          const id = Number(m.id_solicitud);
          if (!prevMap.has(id)) foundNew = true;
          prevMap.set(id, m);
        });

        const merged = Array.from(prevMap.values()).sort((a: any, b: any) => {
          const ta = a.fecha_respuesta
            ? new Date(a.fecha_respuesta).getTime()
            : 0;
          const tb = b.fecha_respuesta
            ? new Date(b.fecha_respuesta).getTime()
            : 0;
          return tb - ta;
        });

        setNotifications(merged);
        if (foundNew) setHasUnread(true);
        if (mapped.length > 0) {
          console.log(
            "Notificaciones aerolinea:",
            mapped.map((m: any) => ({
              estado: m.estado,
              fecha_respuesta: m.fecha_respuesta,
              comentario_admin: m.comentario_admin,
            }))
          );
        }
      } catch (err) {
        // no bloquear UI por errores de notificaciones
        // console.error("Error fetching solicitudes aerolinea:", err);
      }
    };

    fetchSolicitudes();
    const iv = setInterval(fetchSolicitudes, 20000);
    return () => {
      mounted = false;
      clearInterval(iv);
    };
  }, [isAerolinea, user?.id, setNotifications, notifications, setHasUnread]);

  useEffect(() => {
    // para socio: consultar solicitudes y mostrar notificaciones cuando se aprueben/rechacen
    if (!isSocio || !user?.id) return;

    let mounted = true;
    const fetchSolicitudes = async () => {
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        const res = await fetch(
          `${API_BASE}/socio/${encodeURIComponent(
            String(user.id)
          )}/perfil/solicitudes`,
          {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          }
        );
        const json = await res.json();
        if (!mounted) return;
        if (!json || !json.data) return;

        const items = Array.isArray(json.data) ? json.data : [];
        const relevant = items.filter((it: any) => {
          if (!it || !it.estado) return false;
          const estado = String(it.estado).toLowerCase();
          return estado.startsWith("aprob") || estado.startsWith("rechaz");
        });

        const mapped = relevant.map((it: any) => ({
          id_solicitud: it.id_solicitud,
          tipo_usuario: it.tipo_usuario,
          id_usuario: it.id_usuario,
          estado: it.estado,
          fecha_respuesta: it.fecha_respuesta ?? null,
          comentario_admin: it.comentario_admin ?? null,
        }));

        const prev = Array.isArray(notifications) ? notifications : [];
        const prevMap = new Map<number, any>();
        prev.forEach((p: any) => prevMap.set(Number(p.id_solicitud), p));

        let foundNew = false;
        mapped.forEach((m: any) => {
          const id = Number(m.id_solicitud);
          if (!prevMap.has(id)) foundNew = true;
          prevMap.set(id, m);
        });

        const merged = Array.from(prevMap.values()).sort((a: any, b: any) => {
          const ta = a.fecha_respuesta
            ? new Date(a.fecha_respuesta).getTime()
            : 0;
          const tb = b.fecha_respuesta
            ? new Date(b.fecha_respuesta).getTime()
            : 0;
          return tb - ta;
        });

        setNotifications(merged);
        if (foundNew) setHasUnread(true);
        if (mapped.length > 0) {
          console.log(
            "Notificaciones socio:",
            mapped.map((m: any) => ({
              estado: m.estado,
              fecha_respuesta: m.fecha_respuesta,
              comentario_admin: m.comentario_admin,
            }))
          );
        }
      } catch (err) {
        // no bloquear UI por errores de notificaciones
      }
    };

    fetchSolicitudes();
    const iv = setInterval(fetchSolicitudes, 20000);
    return () => {
      mounted = false;
      clearInterval(iv);
    };
  }, [isSocio, user?.id, setNotifications, notifications, setHasUnread]);

  const links = isAdmin
    ? adminLinks
    : isSocio
    ? socioLinks
    : isAerolinea
    ? aerolineaLinks
    : clientLinks;

  const roleLabel = isAdmin
    ? "Admin"
    : isSocio
    ? "Socio"
    : isAerolinea
    ? "Aerolínea"
    : "Cliente";

  const ProfileIcon = isAerolinea
    ? UserGroupIcon ?? UsersIcon
    : isSocio
    ? UsersIcon
    : UserIcon;

  return (
    <header className="fixed top-0 left-0 w-full z-50 shadow-lg border-b border-white/10 bg-gradient-to-r from-slate-900/95 to-slate-900/70 text-white backdrop-blur-xl">
      <nav className="max-w-screen-2xl mx-auto flex items-center justify-between gap-6 px-6 py-6">
        {/* LOGO + LINKS */}
        <div className="flex items-center gap-8">
          <button
            type="button"
            onClick={() => {
              // Clientes van por defecto a 'Alojamientos'
              if (isCliente) navigate("/alojamientos_clientes");
              else navigate("/");
            }}
            className="text-white text-lg font-bold tracking-widest uppercase"
          >
            BKNG-HUB
          </button>

          <div className="hidden md:flex flex-nowrap items-center gap-3 rounded-full bg-white/10 px-3 py-1 backdrop-blur">
            {links.map((link) => (
              <Button
                key={`${String(link.to)}-${String(link.label)}`}
                onClick={() => navigate(link.to)}
                variant="ghost"
              >
                {link.label}
              </Button>
            ))}
          </div>
        </div>

        {/* DERECHA: CARRITO + USUARIO */}
        <div className="flex items-center gap-3">
          {/* 🛒 CARRITO SOLO CLIENTE */}
          {isCliente && (
            <button
              onClick={() => navigate("/carrito_compras")}
              className="relative flex items-center justify-center rounded-full p-2 
                         hover:bg-white/10 transition"
              aria-label="Carrito de compras"
            >
              <ShoppingCartIcon className="h-6 w-6 text-white" />
            </button>
          )}
          {user && (
            <div className="flex items-center gap-3 rounded-full bg-white/10 px-5 py-2 backdrop-blur-xl border border-white/20 shadow-[0_20px_40px_rgba(15,23,42,0.4)]">
              {/* Email + Rol */}
              <div className="flex flex-col text-sm leading-tight">
                <span className="text-xs text-slate-200">{user.email}</span>
                <span className="text-[10px] uppercase tracking-[0.3em] text-sky-300">
                  {roleLabel}
                </span>
              </div>

              {/* 👤 Dropdown de perfil */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setOpenProfile((v) => !v)}
                  className="flex items-center justify-center rounded-full p-2 hover:bg-white/10 transition"
                  aria-label="Menú de perfil"
                  title="Perfil"
                >
                  <ProfileIcon className="h-6 w-6 text-white" />
                </button>

                {openProfile && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-white/10 bg-slate-900/95 text-white shadow-xl backdrop-blur-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenProfile(false);
                        if (isSocio) navigate("/perfil_socios");
                        else navigate("/ver_perfil");
                      }}
                      className="w-full text-left px-4 py-3 text-sm hover:bg-white/10 transition"
                    >
                      Ver perfil
                    </button>

                    <div className="h-px bg-white/10" />

                    <button
                      type="button"
                      onClick={() => {
                        setOpenProfile(false);
                        if (isSocio)
                          navigate("/editar_socio", {
                            state: { mode: "solicitar_cambios" },
                          });
                        // ajustá si tu socio usa otra ruta
                        else if (isAerolinea) navigate("/editar_aerolinea");
                        else navigate("/editar_perfil");
                      }}
                      className="w-full text-left px-4 py-3 text-sm hover:bg-white/10 transition"
                    >
                      Editar perfil
                    </button>

                    <div className="h-px bg-white/10" />

                    <button
                      type="button"
                      onClick={() => {
                        setOpenProfile(false);
                        onLogout && onLogout();
                      }}
                      className="w-full text-left px-4 py-3 text-sm hover:bg-white/10 transition text-rose-200"
                    >
                      Cerrar sesión
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setOpen(false); // opcional: cerrar profile si querés
              toggle();
              // marcar notificaciones como vistas al abrir el panel (no borrar lista)
              setHasUnread(false);
            }}
            className="relative flex items-center justify-center rounded-full p-2 hover:bg-white/10 transition"
            aria-label="Notificaciones"
            title="Notificaciones"
          >
            <BellIcon className="h-6 w-6 text-white" />
            {hasUnread && (
              <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>
        </div>
      </nav>
    </header>
  );
};
