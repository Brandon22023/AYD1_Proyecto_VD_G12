import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";
import { TrashIcon } from "@heroicons/react/20/solid";
import { PencilSquareIcon } from "@heroicons/react/16/solid";
import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline";
import Input from "../components/input";
import Button from "../components/Button";

const API = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

const estados = ["TODOS", "PROGRAMADO", "RETRASADO", "CANCELADO"] as const;
type EstadoFiltro = (typeof estados)[number];

const ordenes = [
  { value: "salida_desc", label: "Fecha salida (más reciente)" },
  { value: "salida_asc", label: "Fecha salida (más antigua)" },
  { value: "precio_asc", label: "Precio (menor a mayor)" },
  { value: "precio_desc", label: "Precio (mayor a menor)" },
] as const;
type Orden = (typeof ordenes)[number]["value"];

function safeText(v: any) {
  return (v ?? "").toString().toLowerCase().trim();
}

function parseDateAny(v: any) {
  if (!v) return 0;
  const s = String(v).replace(/\//g, "-");
  const isoLike = s.includes("T") ? s : s.replace(" ", "T");
  const t = Date.parse(isoLike);
  return Number.isNaN(t) ? 0 : t;
}

function formatDate(v: any) {
  const t = parseDateAny(v);
  if (!t) return String(v ?? "");
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function readJsonSafe(resp: Response) {
  const ct = resp.headers.get("content-type") || "";
  if (ct.includes("application/json")) return await resp.json();

  const raw = await resp.text();
  const trimmed = raw.trim();

  try {
    return JSON.parse(trimmed);
  } catch {}

  const m = trimmed.match(/^\s*\[[\s\S]*\]\s*/);
  if (m?.[0]) {
    try {
      return JSON.parse(m[0]);
    } catch {}
  }

  return [];
}

function toDatetimeLocalValue(v: any) {
  const t = parseDateAny(v);
  if (!t) return "";
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Convierte:
 * - "YYYY-MM-DD" -> "YYYY-MM-DD"
 * - "YYYY-MM-DDTHH:mm" o "YYYY-MM-DDTHH:mm:ss" -> "YYYY-MM-DD HH:mm:ss"
 */
function normalizeToBackendDate(s: string) {
  const v = (s ?? "").trim();
  if (!v) return "";

  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;

  if (v.includes("T")) {
    const [datePart, timePartRaw] = v.split("T");
    const timePart = (timePartRaw || "").trim();

    if (/^\d{2}:\d{2}$/.test(timePart)) return `${datePart} ${timePart}:00`;
    if (/^\d{2}:\d{2}:\d{2}$/.test(timePart)) return `${datePart} ${timePart}`;
    return `${datePart} ${timePart}:00`;
  }

  return v;
}
type SimpleModalProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
};
console.log("API =>", API);
const SimpleModal: React.FC<SimpleModalProps> = ({ open, onClose, title, children }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold">{title ?? "Modal"}</h2>
          <button className="text-white/70 hover:text-white" onClick={onClose}>
            ✕
          </button>
        </div>

        {children}
      </div>
    </div>
  );
};


const VuelosAerolinea: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();

  const name = (user as any)?.name ?? user?.email ?? "Aerolínea";
  const idAerolineaRaw =
    (user as any)?.id_aerolinea ??
    (user as any)?.id_aerolinea_fk ??
    (user as any)?.id ??
    (user as any)?.id_usuario ??
    null;

  const idAerolinea = idAerolineaRaw != null ? Number(idAerolineaRaw) : null;

  const [vuelos, setVuelos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // filtros
  const [q, setQ] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoFiltro>("TODOS");
  const [tipoFiltro, setTipoFiltro] = useState<"TODOS" | "SENCILLO" | "REDONDO">("TODOS");
  const [orden, setOrden] = useState<Orden>("salida_desc");

  // Modales separados
  const [seleccionadoDetalle, setSeleccionadoDetalle] = useState<any | null>(null);

  const [modalAtrasoOpen, setModalAtrasoOpen] = useState(false);
  const [seleccionadoAtraso, setSeleccionadoAtraso] = useState<any | null>(null);
  const [atrasoSalida, setAtrasoSalida] = useState("");
  const [atrasoLlegada, setAtrasoLlegada] = useState("");
  const [atrasando, setAtrasando] = useState(false);

  const cargarVuelos = async () => {
    if (!idAerolinea) {
      setError("No se encontró id de aerolínea. Volvé a iniciar sesión.");
      setVuelos([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const url = `${API}/vuelos_por_aerolinea?id_aerolinea=${idAerolinea}`;
      const resp = await fetch(url);

      const json = await readJsonSafe(resp);

      if (!resp.ok) {
        const msg = (json as any)?.message ?? (json as any)?.mensaje ?? "Error cargando vuelos";
        throw new Error(msg);
      }

      const lista = Array.isArray(json)
        ? json
        : Array.isArray((json as any)?.data)
        ? (json as any).data
        : [];

      setVuelos(lista);
    } catch (e: any) {
      setError(e?.message ?? "Error al cargar vuelos");
      setVuelos([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarVuelos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idAerolinea]);

  const hayTipo = useMemo(() => vuelos.some((v) => v?.tipo || v?.tipo_vuelo), [vuelos]);

  const vuelosFiltrados = useMemo(() => {
    const query = q.trim().toLowerCase();
    let arr = [...vuelos];

    if (estadoFiltro !== "TODOS") {
      arr = arr.filter((v) => safeText(v?.estado) === safeText(estadoFiltro));
    }

    if (tipoFiltro !== "TODOS") {
      arr = arr.filter((v) => safeText(v?.tipo ?? v?.tipo_vuelo) === safeText(tipoFiltro));
    }

    if (query) {
      arr = arr.filter((v) => {
        const origen = safeText(v?.origen);
        const destino = safeText(v?.destino);
        const estado = safeText(v?.estado);
        const codigo = safeText(v?.codigo ?? v?.codigo_vuelo ?? v?.id_vuelo);
        return origen.includes(query) || destino.includes(query) || estado.includes(query) || codigo.includes(query);
      });
    }

    arr.sort((a, b) => {
      const fa = parseDateAny(a?.fecha_salida);
      const fb = parseDateAny(b?.fecha_salida);
      const pa = Number(a?.precio ?? 0);
      const pb = Number(b?.precio ?? 0);

      switch (orden) {
        case "salida_asc":
          return fa - fb;
        case "salida_desc":
          return fb - fa;
        case "precio_asc":
          return pa - pb;
        case "precio_desc":
          return pb - pa;
        default:
          return 0;
      }
    });

    return arr;
  }, [vuelos, q, estadoFiltro, tipoFiltro, orden]);

  // ===== Modal atraso =====
  const abrirModalAtraso = (v: any) => {
    setSeleccionadoAtraso(v);
    setAtrasoSalida(toDatetimeLocalValue(v?.fecha_salida));
    setAtrasoLlegada(toDatetimeLocalValue(v?.fecha_llegada));
    setModalAtrasoOpen(true);
  };

  const cerrarModalAtraso = () => {
    setModalAtrasoOpen(false);
    setSeleccionadoAtraso(null);
    setAtrasoSalida("");
    setAtrasoLlegada("");
  };

  
  const atrasarVuelo = async () => {
    if (!seleccionadoAtraso?.id_vuelo) {
      alert("No se encontró el ID del vuelo.");
      return;
    }

    const nueva_fecha_salida = normalizeToBackendDate(atrasoSalida);
    const nueva_fecha_llegada = normalizeToBackendDate(atrasoLlegada);

    if (!nueva_fecha_salida || !nueva_fecha_llegada) {
      alert("Debés ingresar nueva fecha de salida y nueva fecha de llegada.");
      return;
    }

    setAtrasando(true);
    try {
      const resp = await fetch(`${API}/atrasar_vuelo`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_vuelo: Number(seleccionadoAtraso.id_vuelo),
          nueva_fecha_salida,
          nueva_fecha_llegada,
        }),
      });

      const data = await readJsonSafe(resp);

      if (!resp.ok) {
        alert((data as any)?.message || (data as any)?.mensaje || "Error al atrasar vuelo");
        return;
      }

      setVuelos((prev) =>
        prev.map((x) =>
          x?.id_vuelo === seleccionadoAtraso.id_vuelo
            ? { ...x, fecha_salida: nueva_fecha_salida, fecha_llegada: nueva_fecha_llegada, estado: "RETRASADO" }
            : x
        )
      );

      cerrarModalAtraso();
      alert("Vuelo atrasado correctamente.");
    } catch (e) {
      console.error(e);
      alert("No se pudo conectar con el servidor");
    } finally {
      setAtrasando(false);
    }
  };

  // ===== Delete =====
  const eliminarVuelo = async (id: number) => {
    const ok = window.confirm("¿Estás seguro de eliminar este vuelo?\nEsta acción no se puede deshacer.");
    if (!ok) return;

    try {
      const resp = await fetch(`${API}/eliminar_vuelo/${id}`, { method: "DELETE" });
      const data = await resp.json().catch(() => null);

      if (!resp.ok) {
        alert(data?.message || "Error al eliminar vuelo");
        return;
      }

      setVuelos((prev) => prev.filter((x) => Number(x?.id_vuelo) !== Number(id)));
      if (seleccionadoDetalle?.id_vuelo === id) setSeleccionadoDetalle(null);
      if (seleccionadoAtraso?.id_vuelo === id) cerrarModalAtraso();

      alert("Vuelo eliminado correctamente");
    } catch (error) {
      console.error(error);
      alert("No se pudo conectar con el servidor");
    }
  };

  const selectClass =
    "w-full rounded-xl bg-white/10 border border-white/10 px-4 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-sky-400/30";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white py-12">
      <div className="mx-auto w-full max-w-5xl px-6 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold">Vuelos — {name}</h1>
          <p className="text-sm text-white/60">Buscá, filtrá y revisá tus vuelos registrados.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => navigate("/panel_compania/vueloManual")}>Crear vuelo</Button>
          <Button onClick={() => navigate("/panel_compania")}>Cargar CSV</Button>
          <Button onClick={cargarVuelos}>Refrescar</Button>
        </div>

        {/* Filtros */}
        <div className="rounded-2xl bg-white/5 border border-white/10 p-6">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="text-sm font-semibold">Buscar</label>
              <Input value={q} onChange={(e: any) => setQ(e.target.value)} placeholder="Origen, destino, estado, id..." />
            </div>

            <div>
              <label className="text-sm font-semibold">Estado</label>
              <select value={estadoFiltro} onChange={(e) => setEstadoFiltro(e.target.value as EstadoFiltro)} className={selectClass}>
                {estados.map((x) => (
                  <option key={x} value={x} className="text-black">
                    {x}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold">Ordenar</label>
              <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} className={selectClass}>
                {ordenes.map((o) => (
                  <option key={o.value} value={o.value} className="text-black">
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            {hayTipo && (
              <div className="md:col-span-1">
                <label className="text-sm font-semibold">Tipo</label>
                <select value={tipoFiltro} onChange={(e) => setTipoFiltro(e.target.value as any)} className={selectClass}>
                  <option value="TODOS" className="text-black">TODOS</option>
                  <option value="SENCILLO" className="text-black">SENCILLO</option>
                  <option value="REDONDO" className="text-black">REDONDO</option>
                </select>
              </div>
            )}
          </div>

          <div className="mt-3 text-sm text-white/60 flex items-center justify-between">
            <span>
              Mostrando <b>{vuelosFiltrados.length}</b> de <b>{vuelos.length}</b> vuelos
            </span>
            <button
              className="text-sky-300 hover:underline"
              onClick={() => {
                setQ("");
                setEstadoFiltro("TODOS");
                setTipoFiltro("TODOS");
                setOrden("salida_desc");
              }}
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        {loading && (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-6 text-sm text-white/70">
            Cargando vuelos...
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-rose-200 text-sm">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="rounded-2xl bg-white/5 border border-white/10 overflow-hidden">
            {/* Desktop */}
            <div className="hidden md:block">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-white/70">
                  <tr>
                    <th className="text-left p-3">Origen → Destino</th>
                    <th className="text-left p-3">Salida</th>
                    <th className="text-left p-3">Llegada</th>
                    <th className="text-left p-3">Estado</th>
                    <th className="text-right p-3">Precio</th>
                    <th className="text-right p-3">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {vuelosFiltrados.map((v) => (
                    <tr key={v?.id_vuelo ?? `${v?.origen}-${v?.destino}-${v?.fecha_salida}`} className="border-t border-white/10">
                      <td className="p-3 font-semibold">
                        {v?.origen} <span className="text-white/40">→</span> {v?.destino}
                      </td>
                      <td className="p-3 text-white/80">{formatDate(v?.fecha_salida)}</td>
                      <td className="p-3 text-white/80">{formatDate(v?.fecha_llegada)}</td>
                      <td className="p-3">
                        <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
                          {v?.estado ?? "—"}
                        </span>
                      </td>
                      <td className="p-3 text-right text-white/90">{Number(v?.precio ?? 0).toFixed(2)}</td>

                      <td className="p-3 text-right">
<button
  className="text-sky-300 hover:opacity-80"
  onClick={(e) => {
    e.preventDefault();
    e.stopPropagation();
    abrirModalAtraso(v);
  }}
  title="Atrasar vuelo"
>
  <WrenchScrewdriverIcon className="inline-block w-5 h-5" />
</button>




                        {/* Editar */}
                        <button className="text-emerald-300 hover:opacity-80 ml-3" onClick={() => navigate("/editar_vuelo", { state: { vuelo: v } })} title="Editar">
                          <PencilSquareIcon className="inline-block w-5 h-5" />
                        </button>

                        {/* Eliminar */}
                        <button className="text-rose-300 hover:opacity-80 ml-3" onClick={() => eliminarVuelo(Number(v?.id_vuelo))} title="Eliminar">
                          <TrashIcon className="inline-block w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {vuelosFiltrados.length === 0 && (
                    <tr>
                      <td className="p-6 text-white/70" colSpan={6}>
                        No hay vuelos con esos filtros.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile */}
            <div className="md:hidden divide-y divide-white/10">
              {vuelosFiltrados.map((v) => (
                <div key={v?.id_vuelo ?? `${v?.origen}-${v?.destino}-${v?.fecha_salida}`} className="p-4">
                  <div className="font-bold">
                    {v?.origen} → {v?.destino}{" "}
                    <span className="text-xs text-white/50">(# {v?.id_vuelo ?? "—"})</span>
                  </div>
                  <div className="text-xs text-white/60 mt-1">Salida: {formatDate(v?.fecha_salida)}</div>
                  <div className="text-xs text-white/60">Llegada: {formatDate(v?.fecha_llegada)}</div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">{v?.estado ?? "—"}</span>
                    <span className="font-semibold">{Number(v?.precio ?? 0).toFixed(2)}</span>
                  </div>

                  <div className="mt-3 flex gap-3">
                    <button className="text-white/80 font-semibold" onClick={() => setSeleccionadoDetalle(v)}>
                      Ver detalle
                    </button>
                    <button className="text-sky-300 font-semibold" onClick={() => abrirModalAtraso(v)}>
                      Atrasar
                    </button>
                    <button className="text-emerald-300 font-semibold" onClick={() => navigate("/editar_vuelo", { state: { vuelo: v } })}>
                      Editar
                    </button>
                  </div>
                </div>
              ))}

              {vuelosFiltrados.length === 0 && (
                <div className="p-6 text-white/70 text-sm">No hay vuelos con esos filtros.</div>
              )}
            </div>
          </div>
        )}

     <SimpleModal open={modalAtrasoOpen} onClose={cerrarModalAtraso} title="Atrasar vuelo">
  <div className="space-y-4">
    <div className="text-sm text-white/70">
      Vuelo <b>#{seleccionadoAtraso?.id_vuelo}</b> — {seleccionadoAtraso?.origen} → {seleccionadoAtraso?.destino}
    </div>

    <div>
      <label className="text-sm font-semibold">Nueva fecha de salida</label>
      <input
        type="datetime-local"
        value={atrasoSalida}
        onChange={(e) => setAtrasoSalida(e.target.value)}
        className="w-full rounded-xl bg-white/10 border border-white/10 px-4 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-sky-400/30"
      />
    </div>

    <div>
      <label className="text-sm font-semibold">Nueva fecha de llegada</label>
      <input
        type="datetime-local"
        value={atrasoLlegada}
        onChange={(e) => setAtrasoLlegada(e.target.value)}
        className="w-full rounded-xl bg-white/10 border border-white/10 px-4 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-sky-400/30"
      />
    </div>

    <div className="flex gap-2 justify-end">
      <Button onClick={cerrarModalAtraso}>Cancelar</Button>
      <Button onClick={atrasarVuelo} disabled={atrasando}>
        {atrasando ? "Guardando..." : "Atrasar vuelo"}
      </Button>
    </div>
  </div>
</SimpleModal>


       
      </div>
    </div>
  );
};

export default VuelosAerolinea;
