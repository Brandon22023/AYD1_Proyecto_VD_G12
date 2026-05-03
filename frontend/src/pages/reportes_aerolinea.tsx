import React, { useState, useEffect } from "react";
import {
  CurrencyDollarIcon,
  StarIcon,
  CheckCircleIcon,
  ShoppingCartIcon,
} from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

type VueloBackend = {
  nombre_vuelo: string;
  origen: string;
  destino: string;
  fecha_compra: string; // ISO datetime
  cantidad_vendidos: number;
  total_ganado: number;
};

type VueloAgrupado = {
  id_vuelo: number;
  nombre_vuelo: string;
  origen: string;
  destino: string;
  fecha_compra: string;
  cantidad_total: number;
  total_ganado: number;
};

type Review = {
  id_resena: number;
  nombre_cliente: string;
  comentario: string;
  calificacion: number; // 1-5
  fecha: string; // ISO datetime
};

type VueloEstado = {
  id_vuelo: number;
  origen: string;
  destino: string;
  fecha_salida: string; // ISO datetime
  fecha_llegada: string; // ISO datetime
  estado: "PROGRAMADO" | "RETRASADO" | "CANCELADO";
  precio: number;
};

type Vuelo = {
  id_vuelo: number;
  id_aerolinea: number;
  origen: string;
  destino: string;
  fecha_salida: string;
  fecha_llegada: string;
  precio: number;
  estado: string;
};

type Ganancia = {
  id_vuelo: number;
  origen: string;
  destino: string;
  cantidad_ventas: number;
  ganancia_total: number;
  ganancia_aerolinea_90: number;
  ganancia_BKNGHUB_10: number;
};

type EvidenciaReporte = {
  id_evidencia: number;
  url_archivo: string;
  tipo: string;
};

type ReporteVueloAerolinea = {
  id_reporte: number;
  id_vuelo: number;
  origen: string;
  destino: string;
  fecha_salida: string;
  fecha_llegada: string;
  nombre_cliente: string;
  email_cliente: string;
  motivo: string;
  estado: "PENDIENTE" | "RESUELTO" | "RECHAZADO";
  fecha_reporte: string;
  evidencias: EvidenciaReporte[];
};

const formatCurrency = (v: number) =>
  `Q${v.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

const extractIdFromNombre = (nombre: string): number | null => {
  const match = nombre.match(/ID:\s*(\d+)/);
  return match ? parseInt(match[1], 10) : null;
};

const agruparVuelos = (vuelos: VueloBackend[]): VueloAgrupado[] => {
  const mapa = new Map<number, VueloAgrupado>();

  vuelos.forEach((v) => {
    const idVuelo = extractIdFromNombre(v.nombre_vuelo);
    if (idVuelo === null) return;

    if (mapa.has(idVuelo)) {
      const existente = mapa.get(idVuelo)!;
      existente.cantidad_total += v.cantidad_vendidos;
      existente.total_ganado += v.total_ganado;
    } else {
      mapa.set(idVuelo, {
        id_vuelo: idVuelo,
        nombre_vuelo: v.nombre_vuelo,
        origen: v.origen,
        destino: v.destino,
        fecha_compra: v.fecha_compra,
        cantidad_total: v.cantidad_vendidos,
        total_ganado: v.total_ganado,
      });
    }
  });

  return Array.from(mapa.values()).sort(
    (a, b) =>
      new Date(b.fecha_compra).getTime() - new Date(a.fecha_compra).getTime()
  );
};

const ReportesAerolinea: React.FC = () => {
  const [vuelosAgrupados, setVuelosAgrupados] = useState<VueloAgrupado[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [promedioCalificacion, setPromedioCalificacion] = useState(0);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [vuelosEstado, setVuelosEstado] = useState<VueloEstado[]>([]);
  const [loadingVuelosEstado, setLoadingVuelosEstado] = useState(false);
  const [estadoFiltro, setEstadoFiltro] = useState<string>("TODOS");
  const [contadores, setContadores] = useState({
    programados: 0,
    retrasados: 0,
    cancelados: 0,
  });

  // Estados para ganancias
  const [vuelos, setVuelos] = useState<Vuelo[]>([]);
  const [vueloSeleccionado, setVueloSeleccionado] = useState<number | null>(
    null
  );
  const [ganancia, setGanancia] = useState<Ganancia | null>(null);
  const [loadingGanancia, setLoadingGanancia] = useState(false);
  const [errorGanancia, setErrorGanancia] = useState<string | null>(null);

  // Estados para reportes de clientes
  const [reportesClientes, setReportesClientes] = useState<
    ReporteVueloAerolinea[]
  >([]);
  const [loadingReportesClientes, setLoadingReportesClientes] = useState(false);
  const [errorReportesClientes, setErrorReportesClientes] = useState<
    string | null
  >(null);
  const [reporteExpandido, setReporteExpandido] = useState<number | null>(null);

  const user = getUserFromToken();

  useEffect(() => {
    const fetchVuelosVendidos = async () => {
      if (!user?.id) {
        setError("No estás autenticado");
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const resp = await fetch(
          `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/aerolineas/${user.id}/vuelos-vendidos`
        );
        const data = await resp.json();

        if (!resp.ok || !data?.success) {
          throw new Error(data?.message || "Error al obtener vuelos");
        }

        const vuelos: VueloBackend[] = Array.isArray(data.vuelos)
          ? data.vuelos
          : [];
        const agrupados = agruparVuelos(vuelos);
        setVuelosAgrupados(agrupados);
      } catch (err: any) {
        setError(err.message ?? "Error al cargar los reportes");
        setVuelosAgrupados([]);
      } finally {
        setLoading(false);
      }
    };

    fetchVuelosVendidos();
  }, [user?.id]);

  useEffect(() => {
    const fetchVuelosDisponibles = async () => {
      if (!user?.id) {
        return;
      }

      try {
        const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
        const resp = await fetch(`${apiUrl}/obtener_vuelos`);
        const data = await resp.json();

        const todosVuelos: Vuelo[] = Array.isArray(data)
          ? data.filter((v: Vuelo) => v.id_aerolinea === user.id)
          : [];

        setVuelos(todosVuelos);
      } catch (err) {
        console.error("Error al obtener vuelos:", err);
        setVuelos([]);
      }
    };

    fetchVuelosDisponibles();
  }, [user?.id]);

  useEffect(() => {
    const fetchGanancia = async () => {
      if (!user?.id || !vueloSeleccionado) {
        setGanancia(null);
        return;
      }

      setLoadingGanancia(true);
      setErrorGanancia(null);

      try {
        const resp = await fetch(
          `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/ganancias_aerolinea?id_vuelo=${vueloSeleccionado}&id_aerolinea=${user.id}`
        );
        const data = await resp.json();

        if (!resp.ok) {
          throw new Error(data?.message || "Error al obtener ganancias");
        }

        setGanancia(data);
      } catch (err: any) {
        setErrorGanancia(err.message ?? "Error al cargar ganancias");
        setGanancia(null);
      } finally {
        setLoadingGanancia(false);
      }
    };

    fetchGanancia();
  }, [vueloSeleccionado, user?.id]);

  useEffect(() => {
    const fetchCalificaciones = async () => {
      if (!user?.id) {
        return;
      }

      setLoadingReviews(true);

      try {
        const resp = await fetch(
          `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/aerolineas/${user.id}/calificaciones`
        );
        const data = await resp.json();

        if (!resp.ok || !data?.success) {
          throw new Error(data?.message || "Error al obtener calificaciones");
        }

        const resenas: Review[] = Array.isArray(data.resenas)
          ? data.resenas
          : [];
        setReviews(resenas);
        setPromedioCalificacion(data.promedio_calificacion ?? 0);
      } catch (err: any) {
        console.error("Error al cargar calificaciones:", err);
        setReviews([]);
        setPromedioCalificacion(0);
      } finally {
        setLoadingReviews(false);
      }
    };

    fetchCalificaciones();
  }, [user?.id]);

  useEffect(() => {
    const fetchVuelosEstado = async () => {
      if (!user?.id) {
        return;
      }

      setLoadingVuelosEstado(true);

      try {
        const resp = await fetch(
          `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/aerolineas/${user.id}/estado-vuelos`
        );
        const data = await resp.json();

        if (!resp.ok || !data?.success) {
          throw new Error(data?.message || "Error al obtener estado de vuelos");
        }

        const vuelos: VueloEstado[] = Array.isArray(data.vuelos)
          ? data.vuelos
          : [];
        setVuelosEstado(vuelos);
        setContadores({
          programados: data.programados ?? 0,
          retrasados: data.retrasados ?? 0,
          cancelados: data.cancelados ?? 0,
        });
      } catch (err: any) {
        console.error("Error al cargar estado de vuelos:", err);
        setVuelosEstado([]);
        setContadores({ programados: 0, retrasados: 0, cancelados: 0 });
      } finally {
        setLoadingVuelosEstado(false);
      }
    };

    fetchVuelosEstado();
  }, [user?.id]);

  useEffect(() => {
    const fetchReportesClientes = async () => {
      if (!user?.id) {
        setErrorReportesClientes("No estás autenticado");
        return;
      }

      setLoadingReportesClientes(true);
      setErrorReportesClientes(null);

      try {
        const resp = await fetch(
          `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/aerolineas/${user.id}/reportes`
        );
        const data = await resp.json();

        if (!resp.ok || !data?.success) {
          throw new Error(data?.message || "Error al obtener reportes");
        }

        const reportesData: ReporteVueloAerolinea[] = Array.isArray(
          data.reportes
        )
          ? data.reportes
          : [];
        setReportesClientes(reportesData);
      } catch (err: any) {
        setErrorReportesClientes(err.message || "Error al obtener reportes");
        console.error(err);
      } finally {
        setLoadingReportesClientes(false);
      }
    };

    fetchReportesClientes();
  }, [user?.id]);

  const vuelosFiltrados = vuelosEstado.filter((v) => {
    if (estadoFiltro === "TODOS") return true;
    return v.estado === estadoFiltro;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white py-12">
      <div className="mx-auto w-full max-w-5xl px-6 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Reportes — Aerolínea</h1>
        </div>

        {/* Ganancias */}
        <div className="rounded-2xl bg-white/5 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CurrencyDollarIcon className="w-6 h-6 text-emerald-400" />
              <h2 className="text-lg font-semibold">Reporte de ganancias</h2>
            </div>
            <div className="text-sm text-slate-300">
              {loadingGanancia ? "Cargando..." : ""}
            </div>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
              {error}
            </div>
          )}

          <div className="mt-4">
            <label className="block text-sm font-semibold text-slate-300 mb-2">
              Seleccionar Vuelo
            </label>
            <select
              value={vueloSeleccionado ?? ""}
              onChange={(e) =>
                setVueloSeleccionado(
                  e.target.value ? parseInt(e.target.value, 10) : null
                )
              }
              className="w-full rounded-lg bg-slate-800 text-white px-3 py-2 border border-slate-700 focus:ring-2 focus:ring-sky-600"
            >
              <option value="">-- Selecciona un vuelo --</option>
              {vuelos.map((v) => (
                <option key={v.id_vuelo} value={v.id_vuelo}>
                  {v.origen} → {v.destino}
                </option>
              ))}
            </select>
          </div>

          {errorGanancia && (
            <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
              {errorGanancia}
            </div>
          )}

          {loadingGanancia && (
            <div className="mt-4 text-center text-slate-400 text-sm">
              Cargando datos de ganancias...
            </div>
          )}

          {ganancia && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="rounded-xl bg-white/3 p-4">
                <div className="text-sm text-slate-300">Total ganancias</div>
                <div className="text-2xl font-semibold mt-2 text-emerald-400">
                  {formatCurrency(ganancia.ganancia_total)}
                </div>
              </div>
              <div className="rounded-xl bg-white/3 p-4">
                <div className="text-sm text-slate-300">
                  Ganancia Aerolínea (90%)
                </div>
                <div className="text-2xl font-semibold mt-2 text-sky-400">
                  {formatCurrency(ganancia.ganancia_aerolinea_90)}
                </div>
              </div>
              <div className="rounded-xl bg-white/3 p-4">
                <div className="text-sm text-slate-300">
                  Ganancia BKNGHUB (10%)
                </div>
                <div className="text-2xl font-semibold mt-2 text-amber-400">
                  {formatCurrency(ganancia.ganancia_BKNGHUB_10)}
                </div>
              </div>
              <div className="rounded-xl bg-white/3 p-4">
                <div className="text-sm text-slate-300">Cantidad de ventas</div>
                <div className="text-2xl font-semibold mt-2">
                  {ganancia.cantidad_ventas}
                </div>
              </div>
            </div>
          )}

          {!ganancia && !loadingGanancia && !errorGanancia && (
            <div className="mt-4 p-3 rounded-lg bg-slate-700/20 text-slate-300 text-sm">
              Selecciona un vuelo para ver las ganancias
            </div>
          )}
        </div>

        {/* Historial de vuelos vendidos */}
        <div className="rounded-2xl bg-white/5 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <ShoppingCartIcon className="w-6 h-6 text-blue-400" />
              <h2 className="text-lg font-semibold">
                Historial de vuelos vendidos
              </h2>
            </div>
            <div className="text-sm text-slate-300">
              {loading ? "Cargando..." : `${vuelosAgrupados.length} vuelos`}
            </div>
          </div>

          {vuelosAgrupados.length === 0 && !loading && (
            <div className="mt-4 p-3 rounded-lg bg-slate-700/20 text-slate-300 text-sm">
              {error
                ? "No se pudieron cargar los datos"
                : "No hay datos disponibles"}
            </div>
          )}

          {vuelosAgrupados.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-slate-300 border-b border-white/10">
                    <th className="py-3 pr-4 font-semibold">No.</th>
                    <th className="py-3 pr-4 font-semibold">Fecha de Compra</th>
                    <th className="py-3 pr-4 font-semibold">Origen</th>
                    <th className="py-3 pr-4 font-semibold">Destino</th>
                    <th className="py-3 pr-4 font-semibold text-right">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {vuelosAgrupados.map((v, idx) => {
                    const fechaFormato = new Date(
                      v.fecha_compra
                    ).toLocaleDateString("es-GT", {
                      year: "numeric",
                      month: "2-digit",
                      day: "2-digit",
                    });
                    return (
                      <tr
                        key={v.id_vuelo}
                        className="border-t border-white/5 hover:bg-white/3 transition"
                      >
                        <td className="py-3 pr-4">{idx + 1}</td>
                        <td className="py-3 pr-4">{fechaFormato}</td>
                        <td className="py-3 pr-4">{v.origen}</td>
                        <td className="py-3 pr-4">{v.destino}</td>
                        <td className="py-3 pr-4 text-right font-semibold text-emerald-300">
                          {formatCurrency(v.total_ganado)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Reseñas y calificaciones */}
        <div className="rounded-2xl bg-white/5 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <StarIcon className="w-6 h-6 text-yellow-400" />
              <h2 className="text-lg font-semibold">
                Calificaciones y Reseñas
              </h2>
            </div>
            <div className="text-sm text-slate-300">
              {loadingReviews ? "Cargando..." : `${reviews.length} reseñas`}
            </div>
          </div>

          {promedioCalificacion > 0 && (
            <div className="mt-4 p-4 rounded-xl bg-white/3 border border-white/10">
              <div className="flex items-center gap-3">
                <div>
                  <div className="text-sm text-slate-300">
                    Calificación promedio
                  </div>
                  <div className="text-3xl font-bold text-yellow-400 mt-1">
                    {promedioCalificacion.toFixed(1)} / 5.0
                  </div>
                </div>
                <div className="flex gap-1 ml-auto">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span
                      key={i}
                      className={`text-2xl ${
                        i < Math.round(promedioCalificacion)
                          ? "text-yellow-400"
                          : "text-slate-600"
                      }`}
                    >
                      ★
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {reviews.length === 0 && !loadingReviews && (
            <div className="mt-4 p-3 rounded-lg bg-slate-700/20 text-slate-300 text-sm">
              No hay reseñas disponibles
            </div>
          )}

          {reviews.length > 0 && (
            <div className="mt-4 space-y-3">
              {reviews.map((r) => {
                const fechaFormato = new Date(r.fecha).toLocaleDateString(
                  "es-GT",
                  {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  }
                );
                return (
                  <div
                    key={r.id_resena}
                    className="rounded-xl border border-white/10 p-4 bg-white/3 hover:bg-white/5 transition"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="font-semibold text-slate-100">
                        {r.nombre_cliente}
                      </div>
                      <div className="text-sm text-slate-400">
                        {fechaFormato}
                      </div>
                    </div>
                    <div className="mt-2 text-sm text-slate-200">
                      {r.comentario}
                    </div>
                    <div className="mt-3 flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span
                          key={i}
                          className={`text-lg ${
                            i < r.calificacion
                              ? "text-yellow-400"
                              : "text-slate-600"
                          }`}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Estado de vuelos */}
        <div className="rounded-2xl bg-white/5 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <CheckCircleIcon className="w-6 h-6 text-sky-300" />
              <h2 className="text-lg font-semibold">
                Reporte del estado de los vuelos
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={estadoFiltro}
                onChange={(e) => setEstadoFiltro(e.target.value)}
                className="rounded-lg bg-white text-slate-900 px-3 py-2 text-sm font-medium border border-slate-300"
              >
                <option value="TODOS">Todos</option>
                <option value="PROGRAMADO">Programado</option>
                <option value="RETRASADO">Retrasado</option>
                <option value="CANCELADO">Cancelado</option>
              </select>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3 mb-6">
            <div className="rounded-lg bg-white/3 p-3">
              <div className="text-xs text-slate-400">Total de vuelos</div>
              <div className="text-2xl font-bold text-white mt-1">
                {vuelosEstado.length}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3">
              <div className="text-xs text-emerald-300">Programados</div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">
                {contadores.programados}
              </div>
            </div>
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3">
              <div className="text-xs text-amber-300">Retrasados</div>
              <div className="text-2xl font-bold text-amber-400 mt-1">
                {contadores.retrasados}
              </div>
            </div>
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3">
              <div className="text-xs text-rose-300">Cancelados</div>
              <div className="text-2xl font-bold text-rose-400 mt-1">
                {contadores.cancelados}
              </div>
            </div>
          </div>

          {loadingVuelosEstado && (
            <div className="text-center text-slate-400 text-sm">
              Cargando vuelos...
            </div>
          )}

          {vuelosFiltrados.length === 0 && !loadingVuelosEstado && (
            <div className="p-3 rounded-lg bg-slate-700/20 text-slate-300 text-sm">
              No hay vuelos disponibles
            </div>
          )}

          {vuelosFiltrados.length > 0 && (
            <div className="mt-4 grid gap-3">
              {vuelosFiltrados.map((v) => {
                const fechaSalida = new Date(v.fecha_salida).toLocaleDateString(
                  "es-GT",
                  {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  }
                );
                const fechaLlegada = new Date(
                  v.fecha_llegada
                ).toLocaleDateString("es-GT", {
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                const estadoBadge =
                  v.estado === "PROGRAMADO"
                    ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                    : v.estado === "RETRASADO"
                    ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                    : "bg-rose-500/20 border-rose-500/50 text-rose-300";

                return (
                  <div
                    key={v.id_vuelo}
                    className="rounded-xl border border-white/10 p-4 bg-white/3 hover:bg-white/5 transition"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-semibold text-lg text-slate-100">
                          {v.origen} → {v.destino}
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${estadoBadge}`}
                      >
                        {v.estado}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div>
                        <div className="text-slate-400">Salida</div>
                        <div className="text-slate-200 font-medium">
                          {fechaSalida}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Llegada</div>
                        <div className="text-slate-200 font-medium">
                          {fechaLlegada}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Reportes de Clientes */}
        <div className="rounded-2xl bg-white/5 p-6 border border-white/10">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <svg
                className="w-6 h-6 text-rose-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <h2 className="text-lg font-semibold">
                Reportes de Clientes por Problemas
              </h2>
            </div>
            <div className="text-sm text-slate-400">
              {reportesClientes.length} reportes
            </div>
          </div>

          {errorReportesClientes && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
              {errorReportesClientes}
            </div>
          )}

          {loadingReportesClientes && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-400"></div>
            </div>
          )}

          {!loadingReportesClientes && reportesClientes.length === 0 && (
            <div className="text-center py-12 text-slate-400">
              <p className="text-sm">
                No hay reportes de clientes en este momento
              </p>
            </div>
          )}

          {reportesClientes.length > 0 && (
            <div className="space-y-4">
              {reportesClientes.map((reporte) => {
                const fechaSalida = new Date(
                  reporte.fecha_salida
                ).toLocaleDateString("es-GT", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                const fechaLlegada = new Date(
                  reporte.fecha_llegada
                ).toLocaleDateString("es-GT", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                const fechaReporte = new Date(
                  reporte.fecha_reporte
                ).toLocaleDateString("es-GT", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                const estadoBadge =
                  reporte.estado === "PENDIENTE"
                    ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                    : reporte.estado === "RESUELTO"
                    ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                    : "bg-rose-500/20 border-rose-500/50 text-rose-300";

                const isExpandido = reporteExpandido === reporte.id_reporte;

                return (
                  <div
                    key={reporte.id_reporte}
                    className="rounded-xl border border-white/10 bg-gradient-to-br from-white/5 to-white/3 overflow-hidden hover:border-white/20 transition"
                  >
                    {/* Header - Información del Vuelo */}
                    <div
                      className="p-5 border-b border-white/10 hover:bg-white/8 cursor-pointer transition"
                      onClick={() =>
                        setReporteExpandido(
                          isExpandido ? null : reporte.id_reporte
                        )
                      }
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-4 mb-3">
                            <div className="flex-1">
                              <div className="text-sm text-slate-400 mb-1">
                                Vuelo
                              </div>
                              <div className="text-xl font-semibold text-slate-100">
                                {reporte.origen} → {reporte.destino}
                              </div>
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${estadoBadge}`}
                            >
                              {reporte.estado}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <div className="text-slate-400 text-xs mb-1">
                                Salida
                              </div>
                              <div className="text-slate-200 font-medium">
                                {fechaSalida}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-400 text-xs mb-1">
                                Llegada
                              </div>
                              <div className="text-slate-200 font-medium">
                                {fechaLlegada}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-400 text-xs mb-1">
                                Cliente
                              </div>
                              <div className="text-slate-200 font-medium">
                                {reporte.nombre_cliente}
                              </div>
                            </div>
                            <div>
                              <div className="text-slate-400 text-xs mb-1">
                                Reportado
                              </div>
                              <div className="text-slate-200 font-medium">
                                {fechaReporte}
                              </div>
                            </div>
                          </div>
                        </div>

                        <button
                          className="flex-shrink-0 p-2 hover:bg-white/10 rounded-lg transition"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReporteExpandido(
                              isExpandido ? null : reporte.id_reporte
                            );
                          }}
                        >
                          <svg
                            className={`w-5 h-5 text-slate-400 transition-transform ${
                              isExpandido ? "rotate-180" : ""
                            }`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 14l-7-7m0 0L5 14m7-7v12"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Contenido Expandido */}
                    {isExpandido && (
                      <div className="p-5 space-y-5 bg-white/2 border-t border-white/10">
                        {/* Motivo del Reporte */}
                        <div>
                          <div className="text-sm text-slate-400 mb-2 font-medium">
                            Motivo del Reporte
                          </div>
                          <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                            <p className="text-slate-200 text-sm leading-relaxed">
                              {reporte.motivo}
                            </p>
                          </div>
                        </div>

                        {/* Información del Cliente */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                            <div className="text-xs text-slate-400 mb-1">
                              Nombre
                            </div>
                            <div className="text-sm font-medium text-slate-200">
                              {reporte.nombre_cliente}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                            <div className="text-xs text-slate-400 mb-1">
                              Email
                            </div>
                            <div className="text-sm font-medium text-slate-200 break-all">
                              {reporte.email_cliente}
                            </div>
                          </div>
                        </div>

                        {/* Evidencias */}
                        {reporte.evidencias &&
                          reporte.evidencias.length > 0 && (
                            <div>
                              <div className="text-sm text-slate-400 mb-3 font-medium">
                                Evidencias ({reporte.evidencias.length})
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {reporte.evidencias.map((evidencia) => (
                                  <div
                                    key={evidencia.id_evidencia}
                                    className="group relative rounded-lg overflow-hidden border border-white/10 hover:border-white/30 transition"
                                  >
                                    {/* Imagen base64 */}
                                    {evidencia.tipo === "FOTO" ||
                                    evidencia.tipo === "IMAGEN" ? (
                                      <img
                                        src={evidencia.url_archivo}
                                        alt={`Evidencia ${evidencia.id_evidencia}`}
                                        className="w-full h-40 object-cover bg-white/5"
                                      />
                                    ) : evidencia.tipo === "VIDEO" ? (
                                      <video
                                        src={evidencia.url_archivo}
                                        className="w-full h-40 object-cover bg-white/5"
                                        controls
                                      />
                                    ) : (
                                      <div className="w-full h-40 bg-white/5 flex items-center justify-center">
                                        <a
                                          href={evidencia.url_archivo}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-sky-400 hover:text-sky-300 text-sm underline"
                                        >
                                          Ver archivo
                                        </a>
                                      </div>
                                    )}

                                    {/* Overlay info */}
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition flex items-end">
                                      <div className="w-full p-2 bg-gradient-to-t from-black/70 to-transparent text-xs text-slate-200">
                                        {evidencia.tipo}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                        {(!reporte.evidencias ||
                          reporte.evidencias.length === 0) && (
                          <div className="p-3 rounded-lg bg-white/5 border border-dashed border-white/20 text-center text-slate-400 text-sm">
                            No hay evidencias adjuntas
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReportesAerolinea;
