import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CheckCircleIcon, XCircleIcon, ArrowLeftIcon } from "@heroicons/react/24/outline";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

const RevisarCambios: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
const user = getUserFromToken();
  const idAdmin = (user as any)?.id;
    const idA = (user as any)?.id_admin ?? (user as any)?.id;

  const solicitudId = (location.state as any)?.solicitudId as number | undefined;

  type DetalleSolicitud = {
  id_solicitud: number;
  tipo_usuario: string;
  id_usuario: number;
  datos_actuales: Record<string, any>;
  datos_propuestos: Record<string, any>;
  estado: string;
  fecha_solicitud: string;
  fecha_respuesta: string | null;
  id_admin: number | null;
  comentario_admin: string | null;
};
const [detalle, setDetalle] = useState<DetalleSolicitud | null>(null);
  const [loading, setLoading] = useState(false);
  const [accionLoading, setAccionLoading] = useState<"aceptar" | "rechazar" | null>(null);
  const [comentario, setComentario] = useState<string>("");

  const [error, setError] = useState<string | null>(null);
  const [mensajeSalida, setMensajeSalida] = useState<string | null>(null);

  const cerrarModal = () => setMensajeSalida(null);

  console.log("solicitudId =>", solicitudId);
 const cargarDetalle = async () => {
  if (!solicitudId) {
    setError("No se recibió el ID de la solicitud.");
    return;
  }

  setLoading(true);
  setError(null);

  try {
    const res = await fetch(
      `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/admin/solicitudes-cambio/${solicitudId}/detalle`,
      { headers: { Accept: "application/json" } }
    );

    const json = await res.json().catch(() => ({}));

    if (!res.ok || json?.success === false) {
      setDetalle(null);
      setError(json?.message || `Error del servidor (${res.status})`);
      return;
    }

    // ✅ aquí viene objeto
    setDetalle(json?.data ?? null);
  } catch (e) {
    console.error(e);
    setDetalle(null);
    setError("No se pudo cargar el detalle de la solicitud.");
  } finally {
    setLoading(false);
  }
};



  useEffect(() => {
    cargarDetalle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cambiosResumen = useMemo(() => {
    if (!detalle) return 0;
    return Object.keys(detalle.datos_propuestos || {}).length;
  }, [detalle]);

  console.log("idAdmin =>", idAdmin);
    console.log("idAdmin2222 =>", idA);

console.log("user token =>", user);
console.log("keys =>", user ? Object.keys(user) : null);

  const ejecutarAccion = async (accion: "aceptar" | "rechazar") => {
    if (!solicitudId) return;

    setAccionLoading(accion);
    setError(null);
    try {
      const url =
        accion === "aceptar"
          ? `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/admin/solicitudes-cambio/${solicitudId}/aprobar/${idAdmin}`
          : `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/admin/solicitudes-cambio/${solicitudId}/rechazar/${idAdmin}`;

      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
        comentario_admin: comentario.trim(), 
        id_admin: idAdmin,
        fecha_respuesta: new Date().toISOString(),
      }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data?.success === false) {
        throw new Error(data?.message || "La operación no se pudo completar.");
      }

      setMensajeSalida(
        accion === "aceptar"
          ? "Solicitud aceptada correctamente "
          : "Solicitud rechazada correctamente "
      );

    } catch (e: any) {
      console.error(e);
      setError(e?.message || "Ocurrió un error al ejecutar la acción.");
    } finally {
      setAccionLoading(null);
    }
  };

  return (
    <>
      {mensajeSalida && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
          <div className="bg-gradient-to-br from-white to-blue-400 p-8 rounded-2xl shadow-2xl text-center max-w-md w-full">
            <InformationCircleIcon className="w-16 h-16 text-blue-950 mx-auto mb-4" />
            <p className="text-lg font-medium font-mono text-black">{mensajeSalida}</p>

            <button
              onClick={cerrarModal}
              className="mt-5 rounded-lg bg-blue-950 text-white px-4 py-2 font-semibold hover:opacity-90"
            >
              OK
            </button>
          </div>
        </div>
      )}

      <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-12">
        <div className="mx-auto w-full max-w-5xl px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/15 transition border border-white/15"
                title="Volver"
              >
                <ArrowLeftIcon className="w-5 h-5" />
              </button>

              <div>
                <h1 className="text-3xl font-bold">Revisar Cambios</h1>
                <p className="text-sm text-gray-300">
                  Solicitud #{solicitudId ?? "—"} · Registros: {cambiosResumen}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => ejecutarAccion("rechazar")}
                disabled={accionLoading !== null || loading || !solicitudId}
                className="rounded-lg bg-red-600/90 hover:bg-red-700 px-4 py-2 font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <XCircleIcon className="w-5 h-5" />
                {accionLoading === "rechazar" ? "Rechazando..." : "Rechazar"}
              </button>

              <button
                onClick={() => ejecutarAccion("aceptar")}
                disabled={accionLoading !== null || loading || !solicitudId}
                className="rounded-lg bg-lime-600/90 hover:bg-lime-700 px-4 py-2 font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <CheckCircleIcon className="w-5 h-5" />
                {accionLoading === "aceptar" ? "Aceptando..." : "Aceptar"}
              </button>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 shadow-xl border border-white/20">
            {loading && <div className="text-sm text-gray-200">Cargando detalle...</div>}

            {error && (
              <div className="flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4 mb-4">
                <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
                <p className="text-red-100 text-sm">{error}</p>
              </div>
            )}

            {!loading && !error && !detalle && (
              <div className="text-sm text-gray-200">No hay datos para mostrar.</div>
            )}

            <div className="space-y-4">
  {detalle && (
    <div
      key={detalle.id_solicitud}
      className="bg-white/5 rounded-xl p-4 border border-white/10"
    >
      <div className="flex flex-col gap-2">
        <p className="font-semibold text-lg">
          {detalle.datos_actuales?.nombre ?? detalle.datos_actuales?.nombre_compania ?? "—"}
          <span className="text-gray-300"> → </span>
          {detalle.datos_propuestos?.nombre ?? detalle.datos_propuestos?.nombre_compania ?? "—"}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/10 bg-black/10 p-4">
            <p className="text-sm font-semibold text-gray-200 mb-2">Datos actuales</p>
            <p className="text-sm text-gray-100">
              Teléfono: {detalle.datos_actuales?.telefono ?? "—"}
            </p>
            <p className="text-sm text-gray-100">
              Respaldo: {detalle.datos_actuales?.telefono_respaldo ?? "—"}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/10 p-4">
            <p className="text-sm font-semibold text-gray-200 mb-2">Datos propuestos</p>
            <p className="text-sm text-gray-100">
              Teléfono: {detalle.datos_propuestos?.telefono ?? "—"}
            </p>
            <p className="text-sm text-gray-100">
              Respaldo: {detalle.datos_propuestos?.telefono_respaldo ?? "—"}
            </p>
          </div>
        </div>
          <div className="rounded-xl border border-white/10 bg-black/10 p-4">
            <p className="text-sm font-semibold text-gray-200 mb-2">Comentario:</p>
            <textarea
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            rows={3}
            className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
            placeholder="Comentario"
          />

          </div>

        <p className="text-xs text-gray-300/80 mt-1">
          ID Usuario: {detalle.id_usuario ?? "—"} · Solicitud #{detalle.id_solicitud ?? "—"} ·
          Estado: {String(detalle.estado ?? "—").toUpperCase()}
        </p>
      </div>
    </div>
  )}
</div>

            </div>

          </div>
        </div>
      
    </>
  );
};

export default RevisarCambios;
