import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TicketIcon, ArrowLeftIcon } from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

const CuponesSocios: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();

  const idSocioRaw = (user as any)?.id_socio ?? (user as any)?.id ?? (user as any)?.id_usuario;
  const idSocio = idSocioRaw != null ? Number(idSocioRaw) : null;

  const [codigo, setCodigo] = useState("");
  const [descuento, setDescuento] = useState(""); // lo parseamos a number al enviar
  const [fechaExpiracion, setFechaExpiracion] = useState(""); // YYYY-MM-DD

  const [sending, setSending] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cardClass =
    "rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-6 shadow-[0_20px_60px_rgba(0,0,0,0.25)]";
  const inputClass =
    "w-full rounded-xl bg-white/10 border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/50 outline-none focus:ring-2 focus:ring-emerald-300/30";
  const labelClass = "text-xs uppercase tracking-widest text-white/70";

  // Validaciones
  const validacion = useMemo(() => {
    if (!idSocio) return "No se encontró el id del socio (sesión).";
    if (!codigo.trim()) return "El código es obligatorio.";
    if (codigo.trim().length < 3) return "El código debe tener al menos 3 caracteres.";

    const d = Number(descuento);
    if (!descuento.trim()) return "El descuento es obligatorio.";
    if (Number.isNaN(d)) return "El descuento debe ser un número (ej: 10).";
    if (d <= 0 || d > 100) return "El descuento debe estar entre 1 y 100.";

    if (!fechaExpiracion.trim()) return "La fecha de expiración es obligatoria.";
    // validación simple de fecha: YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaExpiracion.trim()))
      return "La fecha debe estar en formato YYYY-MM-DD (ej: 2026-01-15).";

    return null;
  }, [idSocio, codigo, descuento, fechaExpiracion]);

  const limpiar = () => {
    setCodigo("");
    setDescuento("");
    setFechaExpiracion("");
  };

  const Enviar = async () => {
    if (validacion) {
      setMensaje(validacion);
      return;
    }

    setSending(true);
    setMensaje(null);

    const payload = {
      codigo: codigo.trim().toUpperCase(),
      descuento: Number(descuento),
      fecha_expiracion: fechaExpiracion.trim(), // YYYY-MM-DD
      tipo: "ALOJAMIENTO",
      id_creador: idSocio,
    };

    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const resp = await fetch(`${apiUrl}/cupones`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });

      const text = await resp.text();
      let json: any = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        json = null;
      }

      if (!resp.ok) {
        throw new Error(json?.message || text || `Error HTTP ${resp.status}`);
      }

      if (json?.success === false) {
        throw new Error(json?.message || "No se pudo crear el cupón.");
      }

      setMensaje(json?.message || "Cupón creado ✅");
      limpiar();
    } catch (e: any) {
      setMensaje(e?.message || "Error al crear el cupón.");
      console.error("Error al crear el cupón:", e);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
      <div className="mx-auto w-full max-w-5xl px-6">
        {/* HEADER */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-2">
              <TicketIcon className="h-7 w-7 text-white/90" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">Crear cupones</h1>
              <p className="text-xs text-white/70">Crea cupones de alojamiento para tus clientes</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/panel_socio")}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
              title="Volver al panel"
            >
              <ArrowLeftIcon className="h-5 w-5" />
              Volver
            </button>
          </div>
        </div>

        {/* MENSAJE */}
        {mensaje && (
          <div className="mb-5 rounded-xl border border-white/15 bg-white/5 p-4 text-sm">
            {mensaje}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* FORM */}
          <div className={`lg:col-span-2 ${cardClass}`}>
            <h2 className="text-lg font-bold mb-4">Crea tu cupón</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className={labelClass}>Código</p>
                <input
                  className={inputClass}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  placeholder="Ej: NAVIDAD10"
                />
              </div>

              <div>
                <p className={labelClass}>Fecha de expiración</p>
                <input
                  type="date"
                  className={inputClass}
                  value={fechaExpiracion}
                  onChange={(e) => setFechaExpiracion(e.target.value)}
                />
                <p className="mt-1 text-xs text-white/60">Formato: YYYY-MM-DD</p>
              </div>

              <div>
                <p className={labelClass}>Descuento (%)</p>
                <input
                  type="number"
                  min={1}
                  max={100}
                  className={inputClass}
                  value={descuento}
                  onChange={(e) => setDescuento(e.target.value)}
                  placeholder="Ej: 15"
                />
              </div>

              <div className="hidden md:block" />
            </div>

            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => navigate("/panel_socio")}
                disabled={sending}
                className="rounded-xl bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={Enviar}
                disabled={sending}
                className="rounded-xl bg-emerald-500/80 border border-emerald-300/30 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 transition disabled:opacity-50"
              >
                {sending ? "Enviando..." : "Crear cupón"}
              </button>
            </div>

            {/* Ayuda */}
            <div className="mt-4 text-xs text-white/60">
              * El descuento se guarda como número (ej: 15 = 15%).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CuponesSocios;
