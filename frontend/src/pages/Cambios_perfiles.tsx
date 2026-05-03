import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PencilSquareIcon } from "@heroicons/react/20/solid";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

import AdminSidebar from "../components/AdminSidebar";

const CambiosPerfiles: React.FC = () => {
  const navigate = useNavigate();
const user = getUserFromToken();
  const idAdmin = (user as any)?.id;

  const [pendientes, setPendientes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  console.log("idAdmin =>", idAdmin);

  const cargarPendientes = async () => {
  setLoading(true);
  setError(null);

  try {
    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const res = await fetch(`${apiUrl}/admin/solicitudes-cambio/pendientes`, {
      headers: { "Accept": "application/json" },
    });

    // 👇 si el backend devuelve vacío / html / error sin json, esto no revienta
    const text = await res.text();
    let data: any = null;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) {
      setPendientes([]);
      setError(data?.message || `Error del servidor (${res.status})`);
      return;
    }

    const arr = Array.isArray(data?.data) ? data.data : [];
    setPendientes(arr);
  } catch (e) {
    console.error(e);
    setPendientes([]); 
    setError("No se pudieron cargar las solicitudes pendientes.");
  } finally {
    setLoading(false);
  }
};


  useEffect(() => {
    cargarPendientes();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-12">
  <div className="mx-auto w-full max-w-7xl px-6">
    <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">

      {/* SIDEBAR */}
      <AdminSidebar />

      {/* CONTENIDO */}
      <div className="w-full">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
          <h1 className="text-3xl font-bold">Solitudes de Cambio de Perfil</h1>

          <button
            onClick={cargarPendientes}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15"
          >
            Refrescar
          </button>
        </div>

        <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 shadow-xl border border-white/20">
          <h2 className="text-xl font-semibold mb-4">Solicitudes Pendientes</h2>

          {loading && (
            <div className="text-sm text-gray-200">Cargando...</div>
          )}

          {error && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
              <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
              <p className="text-red-100 text-sm">{error}</p>
            </div>
          )}

          {!loading && !error && pendientes.length === 0 && (
            <div className="text-sm text-gray-200">No hay solicitudes pendientes.</div>
          )}

          <div className="space-y-4 mt-4">
            {pendientes.map((sol) => (
              <div
                key={sol.id_solicitud}
                className="bg-white/5 rounded-xl p-4 border border-white/10"
              >
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div>
                    <p className="font-medium">
                      {sol.datos_actuales?.nombre ?? sol.datos_actuales?.nombre_compania ?? "—"} {sol.datos_actuales?.apellido ?? ""}
                      {"  "}→{"  "}
                      {sol.datos_propuestos?.nombre ?? sol.datos_propuestos?.nombre_compania ?? "—"} {sol.datos_propuestos?.apellido ?? ""}
                    </p>

                    <p className="text-sm text-gray-300">
                      ID Usuario: {sol.id_usuario} · Solicitud #{sol.id_solicitud}
                    </p>

                    <p className="text-xs text-gray-300/80 mt-1">
                      Tel: {sol.datos_actuales?.telefono ?? "—"} → {sol.datos_propuestos?.telefono ?? "—"}
                      {"  "}·{"  "}
                      Respaldo: {sol.datos_actuales?.telefono_respaldo ?? "—"} → {sol.datos_propuestos?.telefono_respaldo ?? "—"}
                    </p>
                  </div>

                  <button
                    onClick={() =>
                      navigate("/revisar_cambios", { state: { solicitudId: sol.id_solicitud } })
                    }
                    className="bg-lime-700 hover:bg-lime-950 text-white px-4 py-2 rounded-lg flex items-center gap-2 self-start sm:self-auto"
                  >
                    <PencilSquareIcon className="w-5 h-5" />
                    Revisar
                  </button>
                </div>
              </div>
            ))}
          </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CambiosPerfiles;
