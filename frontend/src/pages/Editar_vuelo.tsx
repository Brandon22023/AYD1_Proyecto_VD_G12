import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";

const API = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

function toInputDateTime(v: any) {
  if (!v) return "";
  const s = String(v).trim();
  // si ya viene tipo "2025-12-26T14:00"
  if (s.includes("T")) return s.slice(0, 16);
  // si viene "2025-12-26 14:00:00"
  if (s.includes(" ")) return s.replace(" ", "T").slice(0, 16);
  // si viene solo fecha
  return `${s}T00:00`.slice(0, 16);
}

const EditarVuelo: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();

  // puede venir por state o por ruta
  const vueloState = (location.state as any)?.vuelo ?? null;
  const idFromRoute = params?.id;
  const idVuelo = useMemo(() => {
    const raw = vueloState?.id_vuelo ?? idFromRoute;
    return raw != null ? Number(raw) : null;
  }, [vueloState, idFromRoute]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // datos del vuelo que vamos a editar
  const [origen, setOrigen] = useState( "");
  const [destino, setDestino] = useState("");
  const [fechaSalida, setFechaSalida] = useState("");
  const [fechaLlegada, setFechaLlegada] = useState("");
  const [precio, setPrecio] = useState(String( "0"));
  const rating = 4;



  const guardarCambios = async () => {
    if (!idVuelo) {
      alert("No hay ID del vuelo.");
      return;
    }

    if (!origen.trim() || !destino.trim()) {
      alert("Origen y destino son obligatorios.");
      return;
    }

    const p = Number(precio);
    if (Number.isNaN(p) || p < 0) {
      alert("Precio inválido.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        id_vuelo: idVuelo,
        origen: origen.trim(),
        destino: destino.trim(),
        fecha_salida: fechaSalida ? new Date(fechaSalida).toISOString() : null,
        fecha_llegada: fechaLlegada ? new Date(fechaLlegada).toISOString() : null,
        precio: p, // 
      };

      const resp = await fetch(`${API}/editar_vuelo`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const text = await resp.text();
      let json: any = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }

      if (!resp.ok || json?.success === false) {
        throw new Error(json?.message || text || "Error al guardar");
      }

      alert(json?.message || "Cambios guardados ");
      navigate("/panel_compania"); // 
    } catch (e: any) {
      alert(e?.message || "No se pudo conectar al servidor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white py-12">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6 p-8">
        <div className="md:col-span-2 bg-slate-800 rounded-2xl shadow p-6 space-y-6">
          <h3 className="font-bold text-lg">Editar Vuelo</h3>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 text-sm">
              {error}
            </div>
          )}

          {loading && <div className="text-sm text-slate-500">Cargando...</div>}

          <div className="grid gap-3">
            <label className="text-sm font-semibold">Origen</label>
            <input
              className="rounded-lg px-4 py-2 bg-slate-950"
              value={origen}
              onChange={(e) => setOrigen(e.target.value)}
            />

            <label className="text-sm font-semibold">Destino</label>
            <input
              className="rounded-lg px-4 py-2 bg-slate-950"
              value={destino}
              onChange={(e) => setDestino(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-semibold">Fecha salida</label>
                <input
                  type="datetime-local"
                  className="w-full rounded-lg px-4 py-2 bg-slate-950"
                  value={fechaSalida}
                  onChange={(e) => setFechaSalida(e.target.value)}
                />
              </div>

              <div>
                <label className="text-sm font-semibold">Fecha llegada</label>
                <input
                  type="datetime-local"
                  className="w-full rounded-lg px-4 py-2 bg-slate-950"
                  value={fechaLlegada}
                  onChange={(e) => setFechaLlegada(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-semibold">Precio</label>
                <input
                  className="w-full rounded-lg px-4 py-2 bg-slate-950"
                  value={precio}
                  onChange={(e) => setPrecio(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                onClick={guardarCambios}
                disabled={loading}
              >
                Guardar
              </button>

              <button
                className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold hover:bg-slate-900"
                onClick={() => navigate(-1)}
              >
                Volver
              </button>
            </div>
          </div>
        </div>

       
      </div>
    </div>
  );
};

export default EditarVuelo;
