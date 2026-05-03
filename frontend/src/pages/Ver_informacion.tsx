import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowPathIcon,
  BuildingOffice2Icon,
  PaperAirplaneIcon,
  MagnifyingGlassIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";

type Alojamiento = {
  id_alojamiento: number;
  id_socio: number;
  nombre: string;
  destino: string;
  descripcion: string;
  capacidad: number;
  precio_noche: number;
  estado: string;
  fotos: any[];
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
  id_vuelo_regreso?: number | null;
};

const API_BASE = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

type Tab = "alojamientos" | "vuelos";

const verInformacion: React.FC = () => {
  const [tab, setTab] = useState<Tab>("alojamientos");

  // data
  const [alojamientos, setAlojamientos] = useState<Alojamiento[]>([]);
  const [vuelos, setVuelos] = useState<Vuelo[]>([]);

  // ui states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // filtros comunes
  const [q, setQ] = useState("");

  // filtros alojamientos
  const [fDestino, setFDestino] = useState<string>("TODOS");
    const [fsocio, setFSocio] = useState<string>("TODOS");
  const [fEstadoAloj, setFEstadoAloj] = useState<string>("TODOS");
  const [ordenAloj, setOrdenAloj] = useState<"precio_asc" | "precio_desc" | "cap_asc" | "cap_desc">(
    "precio_asc"
  );

  // filtros vuelos
  const [fOrigen, setFOrigen] = useState<string>("TODOS");
  const [fAerolinea, setFAerolinea] = useState<string>("TODOS");
  const [fDestinoVuelo, setFDestinoVuelo] = useState<string>("TODOS");
  const [fEstadoVuelo, setFEstadoVuelo] = useState<string>("TODOS");
  const [ordenVuelo, setOrdenVuelo] = useState<"salida_desc" | "salida_asc" | "precio_asc" | "precio_desc">(
    "salida_desc"
  );

  const cargarAlojamientos = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/socio/alojamientos/verTodos`, {
        headers: { Accept: "application/json" },
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.message || `Error del servidor (${res.status})`);
      }

      const arr = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
      setAlojamientos(arr);
    } catch (e: any) {
      console.error(e);
      setAlojamientos([]);
      setError(e?.message || "No se pudieron cargar los alojamientos.");
    } finally {
      setLoading(false);
    }
  };

  const cargarVuelos = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/obtener_vuelos`, {
        headers: { Accept: "application/json" },
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(`Error del servidor (${res.status})`);
      }

      // aquí viene como []
      const arr = Array.isArray(json) ? json : Array.isArray((json as any)?.data) ? (json as any).data : [];
      setVuelos(arr);
    } catch (e: any) {
      console.error(e);
      setVuelos([]);
      setError(e?.message || "No se pudieron cargar los vuelos.");
    } finally {
      setLoading(false);
    }
  };

  // carga según tab
  useEffect(() => {
    if (tab === "alojamientos") cargarAlojamientos();
    else cargarVuelos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const refrescar = () => {
    if (tab === "alojamientos") cargarAlojamientos();
    else cargarVuelos();
  };

  // helpers
  const norm = (s: any) => String(s ?? "").trim().toLowerCase();
  const money = (n: any) =>
    Number.isFinite(Number(n))
      ? Number(n).toLocaleString("es-GT", { style: "currency", currency: "GTQ" })
      : "—";

  const fechaCorta = (iso: string) => {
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

  // opciones dinámicas filtros
  const destinosAloj = useMemo(() => {
    const set = new Set<string>();
    alojamientos.forEach((a) => {
      const v = String(a?.destino ?? "").trim();
      if (v) set.add(v);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [alojamientos]);

    const socios = useMemo(() => {
    const set = new Set<string>();
    alojamientos.forEach((a) => {
        const v = String(a?.id_socio ?? "").trim(); 
        if (v) set.add(v);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [alojamientos]);

  const estadosAloj = useMemo(() => {
    const set = new Set<string>();
    alojamientos.forEach((a) => {
      const v = String(a?.estado ?? "").trim().toUpperCase();
      if (v) set.add(v);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [alojamientos]);

  const origenesV = useMemo(() => {
    const set = new Set<string>();
    vuelos.forEach((v) => {
      const o = String(v?.origen ?? "").trim();
      if (o) set.add(o);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [vuelos]);

  const destinosV = useMemo(() => {
    const set = new Set<string>();
    vuelos.forEach((v) => {
      const d = String(v?.destino ?? "").trim();
      if (d) set.add(d);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [vuelos]);
  const aerolineasV = useMemo(() => {
    const set = new Set<string>();
    vuelos.forEach((v) => {
        const a = String(v?.id_aerolinea ?? "").trim();
        if (a) set.add(a);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
    }, [vuelos]);

  const estadosV = useMemo(() => {
    const set = new Set<string>();
    vuelos.forEach((v) => {
      const e = String(v?.estado ?? "").trim().toUpperCase();
      if (e) set.add(e);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [vuelos]);

  // filtrados
  const alojamientosFiltrados = useMemo(() => {
    let arr = [...alojamientos];

    const qq = norm(q);
    if (qq) {
      arr = arr.filter((a) => {
        return (
          norm(a.nombre).includes(qq) ||
          norm(a.destino).includes(qq) ||
          norm(a.descripcion).includes(qq) ||
          norm(a.id_socio).includes(qq) ||
          String(a.id_alojamiento).includes(qq)
        );
      });
    }

    if (fDestino !== "TODOS") arr = arr.filter((a) => String(a.destino) === fDestino);
    if (fsocio !== "TODOS") arr = arr.filter((a) => String(a.id_socio) === fsocio);
    if (fEstadoAloj !== "TODOS") arr = arr.filter((a) => String(a.estado).toUpperCase() === fEstadoAloj);

    arr.sort((a, b) => {
      if (ordenAloj === "precio_asc") return (a.precio_noche ?? 0) - (b.precio_noche ?? 0);
      if (ordenAloj === "precio_desc") return (b.precio_noche ?? 0) - (a.precio_noche ?? 0);
      if (ordenAloj === "cap_asc") return (a.capacidad ?? 0) - (b.capacidad ?? 0);
      return (b.capacidad ?? 0) - (a.capacidad ?? 0);
    });

    return arr;
  }, [alojamientos, q, fDestino, fsocio, fEstadoAloj, ordenAloj]);

  const vuelosFiltrados = useMemo(() => {
    let arr = [...vuelos];

    const qq = norm(q);
    if (qq) {
      arr = arr.filter((v) => {
        return (
          norm(v.origen).includes(qq) ||
          norm(v.destino).includes(qq) ||
          String(v.id_vuelo).includes(qq) ||
          String(v.id_aerolinea).includes(qq)
        );
      });
    }

    if (fOrigen !== "TODOS") arr = arr.filter((v) => String(v.origen) === fOrigen);
    if (fAerolinea !== "TODOS") arr = arr.filter((v) => String(v.id_aerolinea) === fAerolinea);
    if (fDestinoVuelo !== "TODOS") arr = arr.filter((v) => String(v.destino) === fDestinoVuelo);
    if (fEstadoVuelo !== "TODOS") arr = arr.filter((v) => String(v.estado).toUpperCase() === fEstadoVuelo);

    arr.sort((a, b) => {
      const ta = new Date(a.fecha_salida).getTime();
      const tb = new Date(b.fecha_salida).getTime();

      if (ordenVuelo === "salida_desc") return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
      if (ordenVuelo === "salida_asc") return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
      if (ordenVuelo === "precio_asc") return (a.precio ?? 0) - (b.precio ?? 0);
      return (b.precio ?? 0) - (a.precio ?? 0);
    });

    return arr;
  }, [vuelos, q, fOrigen, fAerolinea, fDestinoVuelo, fEstadoVuelo, ordenVuelo]);

  const badge = (estado: string) => {
    const e = String(estado ?? "").toUpperCase();
    const cls =
      e === "ACTIVO" || e === "PROGRAMADO"
        ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
        : e === "PENDIENTE" || e === "RETRASADO"
        ? "bg-amber-400/15 text-amber-200 border-amber-300/20"
        : e === "CANCELADO" || e === "RECHAZADO"
        ? "bg-rose-400/15 text-rose-200 border-rose-300/20"
        : "bg-white/10 text-gray-200 border-white/15";

    return (
      <span className={["text-[11px] font-bold px-2 py-1 rounded-full border whitespace-nowrap", cls].join(" ")}>
        {e || "—"}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-10">
      <div className="mx-auto w-full max-w-7xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          {/* ====== Sidebar ====== */}
          <aside className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur p-4 h-fit sticky top-6">
            <p className="text-xs uppercase tracking-wider text-gray-300 mb-3">Menú</p>

            <button
              onClick={() => setTab("alojamientos")}
              className={[
                "w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
                tab === "alojamientos"
                  ? "bg-white/15 border-white/30"
                  : "bg-white/5 border-white/10 hover:bg-white/10",
              ].join(" ")}
            >
              <BuildingOffice2Icon className="w-5 h-5" />
              Ver alojamientos
            </button>

            <button
              onClick={() => setTab("vuelos")}
              className={[
                "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
                tab === "vuelos" ? "bg-white/15 border-white/30" : "bg-white/5 border-white/10 hover:bg-white/10",
              ].join(" ")}
            >
              <PaperAirplaneIcon className="w-5 h-5" />
              Ver aerolíneas (vuelos)
            </button>

            <div className="mt-4 border-t border-white/10 pt-4">
              <button
                onClick={refrescar}
                disabled={loading}
                className="w-full rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15 disabled:opacity-50"
              >
                <ArrowPathIcon className="w-5 h-5 inline-block mr-2" />
                Refrescar
              </button>
            </div>
          </aside>

          {/* ====== Content ====== */}
          <main className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold">
                  {tab === "alojamientos" ? "Alojamientos" : "Vuelos"}
                </h1>
               
              </div>

              {/* Buscador */}
              <div className="w-full sm:w-[360px]">
                <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2">
                  <MagnifyingGlassIcon className="w-5 h-5 text-gray-300" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    className="w-full bg-transparent outline-none text-sm text-white placeholder:text-gray-400"
                    placeholder={tab === "alojamientos" ? "Buscar por nombre, destino ..." : "Buscar por origen, ID vuelo o ID aerolínea..."}
                  />
                </div>
              </div>
            </div>

            {/* filtros */}
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              {tab === "alojamientos" ? (
                <>
                <p>Por Destino:</p><p>Por Id de socio:</p><p>Por precio:</p>
                  <select
                    value={fDestino}
                    onChange={(e) => setFDestino(e.target.value)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    {destinosAloj.map((d) => (
                      <option key={d} value={d} className="text-black">
                        {d}
                      </option>
                    ))}
                  </select>

                  <select
                    value={fsocio}
                    onChange={(e) => setFSocio(e.target.value)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    {socios.map((e) => (
                      <option key={e} value={e} className="text-black">
                        {e}
                      </option>
                    ))}
                  </select>

                  <select
                    value={ordenAloj}
                    onChange={(e) => setOrdenAloj(e.target.value as any)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    <option value="precio_asc" className="text-black">Precio: menor → mayor</option>
                    <option value="precio_desc" className="text-black">Precio: mayor → menor</option>
                    <option value="cap_asc" className="text-black">Capacidad: menor → mayor</option>
                    <option value="cap_desc" className="text-black">Capacidad: mayor → menor</option>
                  </select>
                </>
              ) : (
                <>
                    <p>Por Destino:</p><p>Por Id de aerolínea:</p><p>Por Estado:</p>

                  <select
                    value={fOrigen}
                    onChange={(e) => setFOrigen(e.target.value)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    {origenesV.map((o) => (
                      <option key={o} value={o} className="text-black">
                        {o}
                      </option>
                    ))}
                  </select>
                  <select
                    value={fAerolinea}
                    onChange={(e) => setFAerolinea(e.target.value)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    {aerolineasV.map((a) => (
                      <option key={a} value={a} className="text-black">
                        {a}
                      </option>
                    ))}
                  </select>

                  <select
                    value={fEstadoVuelo}
                    onChange={(e) => setFEstadoVuelo(e.target.value)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    {estadosV.map((e) => (
                      <option key={e} value={e} className="text-black">
                        {e}
                      </option>
                    ))}
                  </select>

                  <div className="md:col-span-3">
                    <select
                      value={ordenVuelo}
                      onChange={(e) => setOrdenVuelo(e.target.value as any)}
                      className="w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                    >
                      <option value="salida_desc" className="text-black">Salida: más reciente → más antigua</option>
                      <option value="salida_asc" className="text-black">Salida: más antigua → más reciente</option>
                      <option value="precio_asc" className="text-black">Precio: menor → mayor</option>
                      <option value="precio_desc" className="text-black">Precio: mayor → menor</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            {/* estados */}
            {loading && <div className="mt-4 text-sm text-gray-200">Cargando...</div>}

            {error && (
              <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
                <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
                <p className="text-red-100 text-sm">{error}</p>
              </div>
            )}

            {/* list */}
            <div className="mt-6 space-y-4">
              {tab === "alojamientos" ? (
                alojamientosFiltrados.length === 0 && !loading && !error ? (
                  <div className="text-sm text-gray-200">No hay alojamientos con esos filtros.</div>
                ) : (
                  alojamientosFiltrados.map((a) => (
                    <div
                      key={a.id_alojamiento}
                      className="bg-white/5 rounded-2xl p-4 border border-white/10"
                    >
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                        <div className="space-y-1">
                          <p className="text-lg font-semibold">
                            {a.nombre}{" "}
                            <span className="text-gray-300 font-normal">· #{a.id_alojamiento}</span>
                          </p>

                          <p className="text-sm text-gray-300">
                            Destino: <span className="text-gray-100 font-medium">{a.destino}</span>
                            {" · "}Estado: {badge(a.estado)}
                            {" · "}Capacidad: <span className="text-gray-100 font-medium">{a.capacidad}</span>
                          </p>

                          <p className="text-sm text-gray-100 whitespace-pre-wrap">
                            {a.descripcion}
                          </p>

                          <p className="text-xs text-gray-300/80 mt-1">
                            Socio: {a.id_socio} · Precio/noche:{" "}
                            <span className="text-gray-100 font-semibold">{money(a.precio_noche)}</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )
              ) : vuelosFiltrados.length === 0 && !loading && !error ? (
                <div className="text-sm text-gray-200">No hay vuelos con esos filtros.</div>
              ) : (
                vuelosFiltrados.map((v) => (
                  <div key={v.id_vuelo} className="bg-white/5 rounded-2xl p-4 border border-white/10">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                      <div className="space-y-1">
                        <p className="text-lg font-semibold">
                          Vuelo #{v.id_vuelo}{" "}
                          <span className="text-gray-300 font-normal">
                            · Aerolínea #{v.id_aerolinea}
                          </span>
                        </p>

                        <p className="text-sm text-gray-300">
                          {v.origen} <span className="text-gray-400">→</span>{" "}
                          {v.destino}
                          {" · "}Estado: {badge(v.estado)}
                          {" · "}Precio: <span className="text-gray-100 font-semibold">{money(v.precio)}</span>
                        </p>

                        <p className="text-xs text-gray-300/80">
                          Salida: {fechaCorta(v.fecha_salida)} {" · "} Llegada: {fechaCorta(v.fecha_llegada)}
                          {v.id_vuelo_regreso ? (
                            <>
                              {" · "}Regreso: <span className="text-gray-100">#{v.id_vuelo_regreso}</span>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default verInformacion;
