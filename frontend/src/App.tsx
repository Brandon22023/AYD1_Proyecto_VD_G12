import React, { useState, useEffect, useRef } from "react";
import {
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import Login from "./pages/Login";
import Admin from "./pages/Admin";
import Register from "./pages/Registro";
import CambioContrasena from "./pages/cambio de contraseña";
import type { AuthUser } from "./util/auth";
import { getUserFromToken, logout as authLogout } from "./util/auth";
import PanelSocio from "./pages/panel_socio";
import Alojamiento_Registro from "./pages/Formulario_Alojamiento";
import PanelCompania from "./pages/panel_compania";
import { Navbar } from "./components/Navbar";
import EditarPerfilClientes from "./pages/editar_perfil_clientes";
import GestionPagos from "./pages/Gestion_pagos_clientes";
import TarjetasClientes from "./pages/tarjetas_clientes";
import VuelosAerolinea from "./pages/vuelos_aerolinea";
import VuelosManuales from "./pages/Vuelos_manuales";
import Editar_Alojamiento from "./pages/Editar_alojamiento";
import CarritoCompras from "./pages/Carrito_compras";
import AlojamientoClientes from "./pages/alojamientos_clientes";
import VuelosClientes from "./pages/vuelos_clientes";
import ReportesClientes from "./pages/reportes_clientes";
import CuponesAerolinea from "./pages/cupones_aerolinea";
import EditarAerolinea from "./pages/editar_aerolinea";
import ReportesAerolinea from "./pages/reportes_aerolinea";
import FormularioReembolso from "./pages/FormularioReembolsos";
import CalendarioSocio from "./pages/Calendario_socio";
import Editar_Socio from "./pages/Editar_Socio";
import ReportesSocios from "./pages/Reportes_socios";
import VerPerfil from "./pages/ver_perfil";
import PerfilSocios from "./pages/perfil_socios";
import CambiosPerfiles from "./pages/Cambios_perfiles";
import RevisarCambios from "./pages/Revisar_Cambios";
import GestionUsuarios from "./pages/gestion_usuarios";
import Vetar from "./pages/vetar";
import ReportarUsuario from "./pages/ReportarUsuario";
import CuponesSocios from "./pages/CuponesSocios";
import EditarVuelo from "./pages/Editar_vuelo";
import ReporteVista from "./pages/Reportes_vista";
import GestionReportes from "./pages/Gestion_Reportes";
import AdminReembolsos from "./pages/Reembolso_admin";
import VerTodo from "./pages/Ver_informacion";
import ReportesAdmin from "./pages/Reportes_Admin";

const App: React.FC = () => {
  const [user, setUser] = useState<AuthUser | null>(getUserFromToken());

  const handleAuthenticate = (u?: AuthUser | null) => {
    setUser(u ?? getUserFromToken());
  };

  const getLandingRoute = (role?: AuthUser["role"] | null) => {
    if (role === "admin") return "/admin";
    if (role === "socio") return "/panel_socio";
    if (role === "aerolinea") return "/vuelos_aerolinea";
    return "/alojamientos_clientes";
  };

  const navigate = useNavigate();

  const handleLogout = () => {
    authLogout();
    setUser(null);
    navigate("/login", { replace: true });
  };

  const ForceLoginOnStart: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const ran = useRef(false);

    useEffect(() => {
      if (ran.current) return;
      ran.current = true;
      // rutas públicas permitidas sin autenticación
      const publicPaths = [
        "/login",
        "/register",
        "/cambio",
        "/panel_socio",
        "/panel_compania",
      ];
      if (!user && !publicPaths.includes(location.pathname)) {
        navigate("/login", { replace: true });
      }
    }, [navigate, user, location.pathname]);

    return null;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <ForceLoginOnStart />

      {user ? (
        <>
          <Navbar user={user} onLogout={handleLogout} />
          <main className="flex-1 pt-24">
            <Routes>
              <Route
                path="/"
                element={<Navigate to={getLandingRoute(user.role)} replace />}
              />

              <Route path="/admin" element={<Admin />} />

              <Route
                path="/logout"
                element={<Navigate to="/login" replace />}
              />

              <Route
                path="/cambio"
                element={
                  <CambioContrasena onAuthenticate={handleAuthenticate} />
                }
              />
              <Route path="/panel_socio" element={<PanelSocio />} />
              <Route
                path="/panel_socio/registro"
                element={<Alojamiento_Registro />}
              />
              <Route path="/panel_compania" element={<PanelCompania />} />
              <Route path="/editar_perfil" element={<EditarPerfilClientes />} />
              <Route path="/tarjetas" element={<TarjetasClientes />} />
              <Route path="/admin_reembolsos" element={<AdminReembolsos />} />
              <Route path="/gestion_pagos" element={<GestionPagos />} />
              <Route path="/vuelos_aerolinea" element={<VuelosAerolinea />} />
              <Route path="/vetar_usuario" element={<Vetar />} />
              <Route path="/reportar_usuario" element={<ReportarUsuario />} />
              <Route path="/cupones_socios" element={<CuponesSocios />} />
              <Route path="/editar_vuelo" element={<EditarVuelo />} />
              <Route path="/reporte_vista" element={<ReporteVista />} />
              <Route path="/gestion_reportes" element={<GestionReportes />} />
              <Route path="/ver_informacion" element={<VerTodo />} />
              <Route path="/reportes_admin" element={<ReportesAdmin />} />
              <Route
                path="/panel_compania/vueloManual"
                element={<VuelosManuales />}
              />
              <Route
                path="/panel_socio/editar_alojamiento"
                element={<Editar_Alojamiento />}
              />
              <Route
                path="/panel_socio/calendario_socio"
                element={<CalendarioSocio />}
              />
              <Route path="/carrito_compras" element={<CarritoCompras />} />
              <Route path="/vuelos_clientes" element={<VuelosClientes />} />
              <Route path="/reportes_clientes" element={<ReportesClientes />} />
              <Route path="/cupones_aerolinea" element={<CuponesAerolinea />} />
              <Route path="/editar_aerolinea" element={<EditarAerolinea />} />
              <Route path="/cambios_perfiles" element={<CambiosPerfiles />} />
              <Route path="/revisar_cambios" element={<RevisarCambios />} />
              <Route path="/gestion_usuarios" element={<GestionUsuarios />} />
              <Route
                path="/reportes_aerolinea"
                element={<ReportesAerolinea />}
              />
              <Route
                path="/formulario_reembolso"
                element={<FormularioReembolso />}
              />
              <Route path="/editar_socio" element={<Editar_Socio />} />
              <Route path="/reportes_socios" element={<ReportesSocios />} />
              <Route
                path="/panel_socio/editar_alojamiento"
                element={<Editar_Alojamiento />}
              />
              <Route
                path="/alojamientos_clientes"
                element={<AlojamientoClientes />}
              />
              <Route path="/ver_perfil" element={<VerPerfil />} />
              <Route path="/perfil_socios" element={<PerfilSocios />} />

              <Route
                path="/login"
                element={<Navigate to={getLandingRoute(user.role)} replace />}
              />

              <Route
                path="/register"
                element={<Navigate to={getLandingRoute(user.role)} replace />}
              />
            </Routes>
          </main>
        </>
      ) : (
        <main className="flex-1 flex items-center justify-center p-6">
          <Routes>
            <Route
              path="/login"
              element={<Login onAuthenticate={handleAuthenticate} />}
            />
            <Route path="/register" element={<Register />} />
            <Route
              path="/cambio"
              element={<CambioContrasena onAuthenticate={handleAuthenticate} />}
            />
            <Route path="/panel_socio" element={<PanelSocio />} />
            <Route
              path="/panel_socio/registro"
              element={<Alojamiento_Registro />}
            />

            <Route path="/panel_compania" element={<PanelCompania />} />
            <Route path="/editar_perfil" element={<EditarPerfilClientes />} />
            <Route path="/tarjetas" element={<TarjetasClientes />} />
            <Route path="/gestion_pagos" element={<GestionPagos />} />
            <Route
              path="/panel_socio/editar_alojamiento"
              element={<Editar_Alojamiento />}
            />
            <Route path="/carrito_compras" element={<CarritoCompras />} />
            <Route path="/reportes_clientes" element={<ReportesClientes />} />
            <Route path="/cupones_aerolinea" element={<CuponesAerolinea />} />
            <Route path="/editar_aerolinea" element={<EditarAerolinea />} />
            <Route path="/reportes_aerolinea" element={<ReportesAerolinea />} />
            <Route
              path="/formulario_reembolso"
              element={<FormularioReembolso />}
            />
            <Route
              path="/panel_socio/editar_alojamiento"
              element={<Editar_Alojamiento />}
            />
            <Route
              path="/alojamientos_clientes"
              element={<AlojamientoClientes />}
            />
            <Route path="/ver_perfil" element={<VerPerfil />} />
            <Route path="/vuelos_clientes" element={<VuelosClientes />} />

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </main>
      )}

      <footer className="border-t bg-white text-center text-sm text-slate-500 py-3">
        © 2025
      </footer>
    </div>
  );
};

export default App;
