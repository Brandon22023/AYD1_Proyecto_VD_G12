import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  XCircleIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";

type Reporte = {
  id_reporte: number;
  tipo: string;
  id_referenciado: number;
  nombre_servicio: string;
  motivo: string;
  estado: string;
  fecha: string;
};

const API_BASE = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

const endpointAceptar = (id_reporte: number) => `${API_BASE}/admin/reporte/aceptar/${id_reporte}`;
const endpointRechazar = (id_reporte: number) => `${API_BASE}/admin/reporte/rechazar/${id_reporte}`;

const GestionReportes: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // viene desde navigate("/reportes_clientes", { state: { id_usuario } })
  const idClienteRaw = (location.state as any)?.id_usuario;
  const idCliente = idClienteRaw != null ? Number(idClienteRaw) : null;

  const [reportes, setReportes] = useState<Reporte[]>([]);
  const [loading, setLoading] = useState(false);
  const [accionLoading, setAccionLoading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargarReportes = async () => {
    if (!idCliente) {
      setReportes([]);
      setError("No se recibió el id del cliente (id_usuario).");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE}/clientes/${idCliente}/reportes`, {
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
        setReportes([]);
        setError(data?.message || `Error del servidor (${res.status})`);
        return;
      }

      const arr = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
      setReportes(arr);
    } catch (e) {
      console.error(e);
      setReportes([]);
      setError("No se pudieron cargar los reportes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarReportes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idCliente]);

  const formatearFecha = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("es-GT", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const badgeEstado = (estado: string) => {
    const e = String(estado ?? "").toUpperCase();
    const cls =
      e === "ACEPTADO"
        ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
        : e === "ENVIADO"
        ? "bg-amber-400/15 text-amber-200 border-amber-300/20"
        : e === "RECHAZADO"
        ? "bg-rose-400/15 text-rose-200 border-rose-300/20"
        : "bg-white/10 text-gray-200 border-white/15";

    return (
      <span className={["text-[11px] font-bold px-2 py-1 rounded-full border whitespace-nowrap", cls].join(" ")}>
        {e || "—"}
      </span>
    );
  };

  const actualizarEstadoLocal = (id_reporte: number, nuevoEstado: string) => {
    setReportes((prev) =>
      prev.map((r) => (r.id_reporte === id_reporte ? { ...r, estado: nuevoEstado } : r))
    );
  };

  const aceptarReporte = async (r: Reporte) => {
    setAccionLoading(r.id_reporte);
    setError(null);

    try {
      const resp = await fetch(endpointAceptar(r.id_reporte), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || json?.success === false) {
        throw new Error(json?.message || "No se pudo aceptar el reporte.");
      }

      actualizarEstadoLocal(r.id_reporte, json?.estado ?? "ACEPTADO");
    } catch (e: any) {
      setError(e?.message || "Ocurrió un error al aceptar el reporte.");
    } finally {
      setAccionLoading(null);
    }
  };

  const rechazarReporte = async (r: Reporte) => {
    setAccionLoading(r.id_reporte);
    setError(null);

    try {
      const resp = await fetch(endpointRechazar(r.id_reporte), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      });

      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || json?.success === false) {
        throw new Error(json?.message || "No se pudo rechazar el reporte.");
      }

      actualizarEstadoLocal(r.id_reporte, json?.estado ?? "RECHAZADO");
    } catch (e: any) {
      setError(e?.message || "Ocurrió un error al rechazar el reporte.");
    } finally {
      setAccionLoading(null);
    }
  };

  const reportesOrdenados = useMemo(() => {
    // orden por fecha desc
    return [...reportes].sort((a, b) => {
      const ta = new Date(a.fecha).getTime();
      const tb = new Date(b.fecha).getTime();
      return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
    });
  }, [reportes]);

  return (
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
              <h1 className="text-3xl font-bold">Reportes del Cliente</h1>
            </div>
          </div>

          <button
            onClick={cargarReportes}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15"
            disabled={loading}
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

          {!loading && !error && reportesOrdenados.length === 0 && (
            <div className="text-sm text-gray-200">Este cliente no tiene reportes.</div>
          )}

          <div className="space-y-4 mt-4">
            {reportesOrdenados.map((r) => {
              const estadoUpper = String(r.estado ?? "").toUpperCase();
              const accionesHabilitadas = estadoUpper === "ENVIADO";
              const estaCargandoAccion = accionLoading === r.id_reporte;

              return (
                <div key={r.id_reporte} className="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Reporte #{r.id_reporte} · {r.tipo}
                      </p>

                      <p className="text-sm text-gray-300">
                        Servicio: <span className="text-gray-100 font-medium">{r.nombre_servicio}</span>
                        {" · "}Estado: {badgeEstado(r.estado)}
                        {" · "}Fecha: {formatearFecha(r.fecha)}
                      </p>

                      <p className="text-sm text-gray-100 mt-2 whitespace-pre-wrap">
                        Motivo: {r.motivo}
                      </p>
                    </div>

                    <div className="shrink-0 flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:justify-end">
  <button
    onClick={() => aceptarReporte(r)}
    disabled={!accionesHabilitadas || estaCargandoAccion}
    className="rounded-lg bg-emerald-600 px-4 py-2 text-white font-semibold hover:bg-emerald-800 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
    title={!accionesHabilitadas ? "Solo se puede actuar cuando está ENVIADO" : "Aceptar reporte"}
  >
    <CheckCircleIcon className="w-5 h-5" />
    {estaCargandoAccion ? "Procesando..." : "Aceptar"}
  </button>

  <button
    onClick={() => rechazarReporte(r)}
    disabled={!accionesHabilitadas || estaCargandoAccion}
    className="rounded-lg bg-rose-600 px-4 py-2 text-white font-semibold hover:bg-rose-800 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
    title={!accionesHabilitadas ? "Solo se puede actuar cuando está ENVIADO" : "Rechazar reporte"}
  >
    <XCircleIcon className="w-5 h-5" />
    {estaCargandoAccion ? "Procesando..." : "Rechazar"}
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

export default GestionReportes;
