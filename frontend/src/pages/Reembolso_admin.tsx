import React, { useEffect, useMemo, useState } from "react";
import { ArrowPathIcon, InformationCircleIcon } from "@heroicons/react/24/outline";
import AdminSidebar from "../components/AdminSidebar";

type Reembolso = {
  id_reembolso: number;
  id_usuario: number;
  nombre_usuario?: string;
  id_pago: number;
  monto: number;
  estado: string; // PENDIENTE | ACEPTADO | RECHAZADO
  excusa?: string;
  fecha_solicitud?: string;
  fecha_respuesta?: string;
};

const API = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

const AdminReembolsos: React.FC = () => {
  const [reembolsos, setReembolsos] = useState<Reembolso[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargarReembolsos = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API}/admin/verTodosReembolsos`, {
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
        setReembolsos([]);
        setError(data?.message || `Error del servidor (${res.status})`);
        return;
      }

      const arr = Array.isArray(data?.data) ? data.data : [];
      setReembolsos(arr);
    } catch (e) {
      console.error(e);
      setReembolsos([]);
      setError("No se pudieron cargar los reembolsos.");
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => {
    cargarReembolsos();
  }, []);

const API_BASE = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

const rechazarReembolso = async (id_reembolso: number) => {
  setLoading(true);
  setError(null);

  try {
    const res = await fetch(`${API_BASE}/admin/rechazar-reembolso/${id_reembolso}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || `Error del servidor (${res.status})`);
    }

    // ✅ refrescá la lista si tenés cargarReembolsos()
    await cargarReembolsos();
  } catch (e: any) {
    console.error(e);
    setError(e?.message || "No se pudo rechazar el reembolso.");
  } finally {
    setLoading(false);
  }
};

const aprobarReembolso = async (id_reembolso: number) => {
  setLoading(true);
  setError(null);

  try {
    const res = await fetch(`${API_BASE}/admin/aceptar-reembolso/${id_reembolso}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok || json?.success === false) {
      throw new Error(json?.message || `Error del servidor (${res.status})`);
    }

    await cargarReembolsos();
  } catch (e: any) {
    console.error(e);
    setError(e?.message || "No se pudo aceptar el reembolso.");
  } finally {
    setLoading(false);
  }
};

 

  const badgeEstado = (estado: string) => {
    const e = String(estado ?? "").toUpperCase();
    const cls =
      e === "ACEPTADO"
        ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
        : e === "PENDIENTE"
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

  const formatearFecha = (iso?: string) => {
    if (!iso) return "—";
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

  const reembolsosOrdenados = useMemo(() => {
    return [...reembolsos].sort((a, b) => {
      const ta = new Date(a.fecha_solicitud ?? "").getTime();
      const tb = new Date(b.fecha_solicitud ?? "").getTime();
      return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
    });
  }, [reembolsos]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-12">
      <div className="mx-auto w-full max-w-7xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          <AdminSidebar />

          <div className="w-full">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
              <h1 className="text-3xl font-bold">Reembolsos</h1>

              <button
                onClick={cargarReembolsos}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15 disabled:opacity-50"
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

              {!loading && !error && reembolsosOrdenados.length === 0 && (
                <div className="text-sm text-gray-200">No hay reembolsos para mostrar.</div>
              )}

              <div className="space-y-4 mt-4">
                {reembolsosOrdenados.map((r) => {
                  const estadoUpper = String(r.estado ?? "").toUpperCase();

                  return (
                    <div
                      key={r.id_reembolso}
                      className="bg-white/5 rounded-xl p-4 border border-white/10"
                    >
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                        <div className="space-y-1">
                          <p className="font-semibold">
                            Reembolso #{r.id_reembolso} · Usuario #{r.id_usuario}{" "}
                            <span className="text-gray-200 font-normal">
                              ({r.nombre_usuario ?? "—"})
                            </span>
                          </p>

                          <p className="text-sm text-gray-300">
                            Pago: <span className="text-gray-100 font-medium">#{r.id_pago}</span>
                            {" · "}Monto: <span className="text-gray-100 font-medium">Q{Number(r.monto).toFixed(2)}</span>
                            {" · "}Estado: {badgeEstado(r.estado)}
                          </p>

                          <p className="text-sm text-gray-300">
                            Solicitud: <span className="text-gray-100">{formatearFecha(r.fecha_solicitud)}</span>
                            {" · "}Respuesta: <span className="text-gray-100">{formatearFecha(r.fecha_respuesta)}</span>
                          </p>

                          <p className="text-sm text-gray-100 mt-2 whitespace-pre-wrap">
                            Excusa: {r.excusa ?? "—"}
                          </p>
                        </div>

                        {/* Acciones (cuando tengas endpoints, los activamos) */}
                        <div className="shrink-0 flex flex-col gap-2 sm:flex-row sm:flex-nowrap sm:justify-end">
                          {/* Ejemplo: solo si está PENDIENTE */}
                          <button
                            type="button"
                            disabled={estadoUpper !== "PENDIENTE"}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-white font-semibold hover:bg-emerald-800 transition disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                            title={estadoUpper !== "PENDIENTE" ? "Solo se puede actuar cuando está PENDIENTE" : "Aceptar reembolso"}
                            onClick={() => {
                              // TODO: conectar endpoint aceptar
                              // aceptarReembolso(r.id_reembolso)
                              aprobarReembolso(r.id_reembolso);
                              console.log("Aceptar", r.id_reembolso);
                            }}
                          >
                            Aceptar
                          </button>

                          <button
                            type="button"
                            disabled={estadoUpper !== "PENDIENTE"}
                            className="rounded-lg bg-rose-600 px-4 py-2 text-white font-semibold hover:bg-rose-800 transition disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                            title={estadoUpper !== "PENDIENTE" ? "Solo se puede actuar cuando está PENDIENTE" : "Rechazar reembolso"}
                            onClick={() => {
                              rechazarReembolso(r.id_reembolso);
                              console.log("Rechazar", r.id_reembolso);
                            }}
                          >
                            Rechazar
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
      </div>
    </div>
  );
};

export default AdminReembolsos;
