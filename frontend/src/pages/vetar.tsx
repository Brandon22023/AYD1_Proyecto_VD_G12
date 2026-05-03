import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PencilSquareIcon } from "@heroicons/react/20/solid";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";
import { HandThumbDownIcon } from "@heroicons/react/16/solid";
import {ArrowPathIcon} from "@heroicons/react/24/solid";

const Vetar: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();

  // id del admin logueado
  const idAdminRaw = (user as any)?.id ?? (user as any)?.id_admin ?? (user as any)?.id_usuario;
  const idAdmin = idAdminRaw != null ? Number(idAdminRaw) : null;

  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargarUsuarios = async () => {
    setLoading(true);
    setError(null);

    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiUrl}/ver/usuarios`, {
        headers: { Accept: "application/json" },
      });

      const text = await res.text();
      let data: any = null;

      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        setUsuarios([]);
        setError(data?.message || `Error del servidor (${res.status})`);
        return;
      }

      const arr = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
      setUsuarios(arr);
    } catch (e) {
      console.error(e);
      setUsuarios([]);
      setError("No se pudieron cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  // ✅ quitar de la lista al admin logueado
  const usuariosFiltrados = useMemo(() => {
    if (!Array.isArray(usuarios)) return [];
    if (idAdmin == null) return usuarios;

    return usuarios.filter((u) => {
      const idU = Number(u?.id_usuario ?? u?.id ?? u?.id_admin);
      return Number.isFinite(idU) ? idU !== idAdmin : true;
    });
  }, [usuarios, idAdmin]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-12">
      <div className="mx-auto w-full max-w-5xl px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
          <h1 className="text-3xl font-bold">Listado de Usuarios</h1>

          <button
            onClick={cargarUsuarios}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15"
          >
            <ArrowPathIcon className="w-5 h-5 mr-2 inline-block" />
            Refrescar
          </button>
        </div>

        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 shadow-xl border border-white/20">
          {loading && <div className="text-sm text-gray-200">Cargando...</div>}

          {error && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
              <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
              <p className="text-red-100 text-sm">{error}</p>
            </div>
          )}

          {!loading && !error && usuariosFiltrados.length === 0 && (
            <div className="text-sm text-gray-200">No hay usuarios para mostrar.</div>
          )}

          <div className="space-y-4 mt-4">
            {usuariosFiltrados.map((u, idx) => {
              const idUsuario = u?.id_usuario ?? u?.id ?? u?.id_admin ?? idx;

              const fecha = u?.fecha_registro ?? u?.fecha ?? u?.created_at ?? null;
              const fechaCorta =
                typeof fecha === "string" && fecha.includes("T") ? fecha.split("T")[0] : (fecha ?? "-");

              const estado = u?.estado ?? u?.status ?? u?.activo ?? null;
              const estadoTexto =
                typeof estado === "boolean" ? (estado ? "Activo" : "Inactivo") : (estado ?? "—");

              return (
                <div key={idUsuario} className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                    <div>
                      <p className="font-medium">{u?.email ?? "correo no registrado"}</p>

                      <p className="text-sm text-gray-300">
                        ID Usuario: {u?.id_usuario ?? "—"} · Rol: {u?.rol ?? "—"}
                      </p>

                      <p className="text-sm text-gray-300">
                        Estado: <span className="font-semibold">{estadoTexto}</span> · Fecha Registro: {fechaCorta}
                      </p>

                      <p className="text-xs text-gray-300/80 mt-1">
                        Tel: {u?.telefono ?? "—"} {" · "} Respaldo: {u?.telefono_respaldo ?? "—"}
                      </p>
                    </div>

                  <div className="flex flex-wrap gap-2 sm:justify-end">
  <button
    onClick={() => navigate("/editar_usuario", { state: { idUsuario: u?.id_usuario } })}
    className="rounded-lg bg-lime-700 px-4 py-2 text-white font-semibold hover:bg-lime-950 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
    disabled={!u?.id_usuario}
    title={!u?.id_usuario ? "Este usuario no tiene id_usuario" : "Editar usuario"}
  >
    <PencilSquareIcon className="w-5 h-5" />
    Editar
  </button>

  <button
    onClick={() => {
      if (!u?.id_usuario) return;
      const ok = window.confirm(`¿Seguro que deseas vetar a ${u?.email ?? "este usuario"}?`);
      if (!ok) return;

      console.log("Vetar usuario:", u.id_usuario);
    }}
    className="rounded-lg bg-red-700 px-4 py-2 text-white font-semibold hover:bg-rose-900 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
    disabled={!u?.id_usuario}
    title={!u?.id_usuario ? "Este usuario no tiene id_usuario" : "Vetar usuario"}
  >
    <HandThumbDownIcon className="w-5 h-5" />
    Vetar
  </button>
</div>

                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Vetar;
