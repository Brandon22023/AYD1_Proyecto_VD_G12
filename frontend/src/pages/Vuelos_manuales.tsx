import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";

const estados = ["PROGRAMADO", "RETRASADO", "CANCELADO"] as const;
type EstadoVuelo = (typeof estados)[number];

type TipoVuelo = "SENCILLO" | "REDONDO";

const VuelosManuales: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();

  // Ajustá esto según tu backend
  const API_BASE = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
  const ENDPOINT = "/registrar_vuelo_manual";

  const idAerolinea =(user as any)?.id; // fallback

  const token = (user as any)?.token ?? localStorage.getItem("token");

  // modo vuelo
  const [tipoVuelo, setTipoVuelo] = useState<TipoVuelo>("SENCILLO");

  // ida
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [fechaSalida, setFechaSalida] = useState("");
  const [fechaLlegada, setFechaLlegada] = useState("");

  // regreso (solo si REDONDO)
  const [fechaSalidaRegreso, setFechaSalidaRegreso] = useState("");
  const [fechaLlegadaRegreso, setFechaLlegadaRegreso] = useState("");

  const [precio, setPrecio] = useState("");
  const [precioRegreso, setPrecioRegreso] = useState("");
  const [estado, setEstado] = useState<EstadoVuelo>("PROGRAMADO");

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
function toBackendDate(dtLocal: string) {
  // "2025-12-26T14:21" -> "2025-12-26 14:21:00"
  if (!dtLocal) return "";
  return dtLocal.replace("T", " ") + ":00";
}

const postVuelo = async (payload: any) => {
  console.log("TOKEN:", token);

  console.log("POST a", `${API_BASE}${ENDPOINT}`);
console.log("PAYLOAD", payload);

  const res = await fetch(`${API_BASE}${ENDPOINT}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },

    body: JSON.stringify(payload),
  });

  const ct = res.headers.get("content-type") || "";
  const data = ct.includes("application/json") ? await res.json() : await res.text();

  if (!res.ok) {
    console.error("STATUS", res.status);
    console.error("RESPUESTA BACKEND", data);
    throw new Error(
      typeof data === "string"
        ? data
        : data?.message ?? data?.mensaje ?? "Error creando vuelo"
    );
  }

  return data;
};


const crearVuelo = async () => {
  setMsg(null);
  setError(null);

  // validaciones básicas
  if (!origen.trim() || !destino.trim()) return setError("Origen y destino son obligatorios.");
  if (origen.trim().toLowerCase() === destino.trim().toLowerCase())
    return setError("Origen y destino no pueden ser iguales.");

  if (!fechaSalida || !fechaLlegada)
    return setError("Fecha de salida y llegada (ida) son obligatorias.");

  const pIda = Number(precio);
  if (!precio || Number.isNaN(pIda) || pIda <= 0) return setError("Precio inválido.");

  // ✅ si es redondo, validá TODO antes de crear la ida
  let pReg = pIda;
  if (tipoVuelo === "REDONDO") {
    if (!fechaSalidaRegreso || !fechaLlegadaRegreso)
      return setError("Fecha de salida y llegada (regreso) son obligatorias para vuelo redondo.");

    pReg = precioRegreso ? Number(precioRegreso) : pIda;
    if (Number.isNaN(pReg) || pReg <= 0) return setError("Precio de regreso inválido.");
  }

  try {
    setLoading(true);

    // 1) POST IDA
    const ida = {
      id_aerolinea: Number(idAerolinea),
      origen: origen.trim(),
      destino: destino.trim(),
      fecha_salida: toBackendDate(fechaSalida),
      fecha_llegada: toBackendDate(fechaLlegada),
      precio: pIda,
      estado,
    };

    await postVuelo(ida);

    // 2) POST REGRESO si aplica
    if (tipoVuelo === "REDONDO") {
      const regreso = {
        id_aerolinea: Number(idAerolinea),
        origen: destino.trim(),
        destino: origen.trim(),
        fecha_salida: toBackendDate(fechaSalidaRegreso),
        fecha_llegada: toBackendDate(fechaLlegadaRegreso),
        precio: pReg,
        estado,
      };

      await postVuelo(regreso);
      setMsg("Vuelo redondo creado (ida y regreso).");
    } else {
      setMsg("Vuelo sencillo creado.");
    }

    // limpiar
    setOrigen("");
    setDestino("");
    setFechaSalida("");
    setFechaLlegada("");
    setFechaSalidaRegreso("");
    setFechaLlegadaRegreso("");
    setPrecio("");
    setPrecioRegreso("");
    setEstado("PROGRAMADO");
    setTipoVuelo("SENCILLO");
  } catch (e: any) {
    setError(e?.message ?? "Ocurrió un error.");
  } finally {
    setLoading(false);
  }
};


  const btnBase =
    "inline-flex items-center justify-center rounded-lg px-5 py-2 text-sm font-semibold shadow-sm transition disabled:opacity-50 disabled:cursor-not-allowed";
  const btnOn = "bg-sky-600 text-white hover:bg-sky-700";
  const btnOff = "bg-slate-100 text-slate-700 hover:bg-slate-200";

  return (
    <div className="max-w-3xl mx-auto py-10 px-4">
      <div className="bg-white rounded-2xl shadow p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Gestión de vuelos — Aerolínea</h1>
          <p className="text-sm text-slate-500">Creación manual de vuelos</p>
        </div>

        {/* Selector de tipo de vuelo */}
        <div className="flex gap-3 mb-6">
          <button
            type="button"
            onClick={() => setTipoVuelo("SENCILLO")}
            disabled={loading}
            className={`${btnBase} ${tipoVuelo === "SENCILLO" ? btnOn : btnOff}`}
          >
            Vuelo sencillo
          </button>

          <button
            type="button"
            onClick={() => setTipoVuelo("REDONDO")}
            disabled={loading}
            className={`${btnBase} ${tipoVuelo === "REDONDO" ? btnOn : btnOff}`}
          >
            Vuelo redondo
          </button>
        </div>

        {/* Formulario */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold">Origen</label>
            <input
              type="text"
              value={origen}
              onChange={(e) => setOrigen(e.target.value)}
              className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
              placeholder="Guatemala"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold">Destino</label>
            <input
              type="text"
              value={destino}
              onChange={(e) => setDestino(e.target.value)}
              className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
              placeholder="Miami"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold">Fecha salida (ida)</label>
            <input
              type="datetime-local"
              value={fechaSalida}
              onChange={(e) => setFechaSalida(e.target.value)}
              className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold">Fecha llegada (ida)</label>
            <input
              type="datetime-local"
              value={fechaLlegada}
              onChange={(e) => setFechaLlegada(e.target.value)}
              className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>

          {tipoVuelo === "REDONDO" && (
            <>
              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold">Fecha salida (regreso)</label>
                <input
                  type="datetime-local"
                  value={fechaSalidaRegreso}
                  onChange={(e) => setFechaSalidaRegreso(e.target.value)}
                  className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm font-semibold">Fecha llegada (regreso)</label>
                <input
                  type="datetime-local"
                  value={fechaLlegadaRegreso}
                  onChange={(e) => setFechaLlegadaRegreso(e.target.value)}
                  className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
                />
              </div>
          
            <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold">Precio regreso</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={precioRegreso}
              onChange={(e) => setPrecioRegreso(e.target.value)}
              className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
              placeholder="1500.00"
            />
          </div>
            </>
          )}

          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold">Precio ida</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
              placeholder="1500.00"
            />
          </div>
          

          <div className="flex flex-col gap-1">
            <label className="text-sm font-semibold">Estado</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value as EstadoVuelo)}
              className="rounded-lg px-4 py-2 bg-gray-100 outline-none focus:ring-2 focus:ring-sky-400"
            >
              {estados.map((est) => (
                <option key={est} value={est}>
                  {est}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mensajes */}
        {msg && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {msg}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {/* Acciones */}
        <div className="mt-8 flex justify-end gap-3">
          <button
            type="button"
            onClick={crearVuelo}
            disabled={loading}
            className={`${btnBase} ${btnOn}`}
          >
            {loading ? "Guardando..." : "Crear vuelo "}
          </button>

          <button
            type="button"
            onClick={() => navigate(-1)}
            disabled={loading}
            className={`${btnBase} ${btnOff}`}
          >
            {loading ? "Regresando..." : "Regresar"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default VuelosManuales;
