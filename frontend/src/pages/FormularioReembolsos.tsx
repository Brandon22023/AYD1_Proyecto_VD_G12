import React, { useEffect, useState } from "react";
import { getUserFromToken } from "../util/auth";

/* =======================
   TIPOS
======================= */

type Pago = {
  id_pago: number;
  monto: number;
  fecha: string;
};

type Reembolso = {
  id_reembolso: number;
  id_pago: number;
  monto: number;
  fecha_solicitud: string;
  estado: "PENDIENTE" | "ACEPTADO" | "RECHAZADO";
  excusa: string;
};

/* =======================
   COMPONENTE
======================= */

const FormularioReembolso: React.FC = () => {
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [reembolsos, setReembolsos] = useState<Reembolso[]>([]);
  const [pagoSeleccionado, setPagoSeleccionado] = useState<Pago | null>(null);
  const [excusa, setExcusa] = useState("");
  const [loading, setLoading] = useState(false);

  const authUser = getUserFromToken();
  const idUsuario = authUser?.id ?? null;

  /* =======================
     CARGAR PAGOS
  ======================= */

  useEffect(() => {
    if (!idUsuario) return;

    fetch(`${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/cliente/pagos/${idUsuario}`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.pagos)) {
          setPagos(data.pagos);
        } else {
          setPagos([]);
        }
      })
      .catch(() => setPagos([]));
  }, [idUsuario]);

  /* =======================
     CARGAR REEMBOLSOS
  ======================= */

  const cargarReembolsos = () => {
    if (!idUsuario) return;

    fetch(`${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/cliente/reembolsos/${idUsuario}`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) {
          setReembolsos(data.data);
        } else {
          setReembolsos([]);
        }
      })
      .catch(() => setReembolsos([]));
  };

  useEffect(() => {
    cargarReembolsos();
  }, [idUsuario]);

  /* =======================
     UTILIDADES
  ======================= */

  const pagoYaReembolsado = (idPago: number) =>
    Array.isArray(reembolsos) &&
    reembolsos.some((r) => r.id_pago === idPago);

  const estadoColorTexto = (estado: string) => {
    switch (estado) {
      case "PENDIENTE":
        return "text-yellow-400";
      case "ACEPTADO":
        return "text-green-400";
      case "RECHAZADO":
        return "text-red-400";
      default:
        return "text-slate-400";
    }
  };

  /* =======================
     ENVIAR REEMBOLSO
  ======================= */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!pagoSeleccionado || !excusa || !idUsuario) {
      alert("Selecciona un pago y escribe el motivo");
      return;
    }

    try {
      setLoading(true);

      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const response = await fetch(`${apiUrl}/cliente/reembolsos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_pago: pagoSeleccionado.id_pago,
          excusa,
          id_usuario: idUsuario,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data?.message || "Error al solicitar reembolso");
        return;
      }

      alert("✅ Reembolso solicitado correctamente");

      setPagoSeleccionado(null);
      setExcusa("");
      cargarReembolsos();

    } catch {
      alert("Error de conexión con el servidor");
    } finally {
      setLoading(false);
    }
  };

  /* =======================
     UI
  ======================= */

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-card-lg max-w-xl text-slate-200">

      <h2 className="text-xl font-semibold mb-4">
        Solicitud de Reembolso
      </h2>

      {/* PAGOS */}
      <div className="space-y-2 mb-4">
        {pagos.length === 0 && (
          <p className="text-sm text-slate-400">
            No tienes pagos disponibles
          </p>
        )}

        {pagos.map((pago) => {
          const bloqueado = pagoYaReembolsado(pago.id_pago);

          return (
            <button
              key={pago.id_pago}
              disabled={bloqueado}
              onClick={() => setPagoSeleccionado(pago)}
              className={`w-full text-left p-3 rounded-lg border transition
                ${bloqueado
                  ? "opacity-40 cursor-not-allowed border-red-500/30"
                  : pagoSeleccionado?.id_pago === pago.id_pago
                    ? "border-sky-500/40 bg-sky-500/10"
                    : "border-white/10 bg-white/5 hover:bg-white/10"
                }`}
            >
              <div className="flex justify-between items-center">
                <span>
                  Monto: <b>Q {pago.monto}</b>
                </span>
                {bloqueado && (
                  <span className="text-xs text-red-400 font-semibold">
                    YA REEMBOLSADO
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-400">
                Fecha: {new Date(pago.fecha).toLocaleDateString()}
              </div>
            </button>
          );
        })}
      </div>

      {/* FORM */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <textarea
          value={excusa}
          onChange={(e) => setExcusa(e.target.value)}
          rows={4}
          className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 focus:ring-2 focus:ring-sky-600"
          placeholder="Describe el motivo del reembolso..."
          required
        />

        <div className="text-right">
          <button
            type="submit"
            disabled={loading || !pagoSeleccionado}
            className="px-6 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-400 text-white disabled:opacity-50"
          >
            {loading ? "Enviando..." : "Solicitar reembolso"}
          </button>
        </div>
      </form>

      {/* REEMBOLSOS */}
      <div className="mt-8">
        <h3 className="text-lg font-semibold mb-3">
          Mis Reembolsos
        </h3>

        {reembolsos.length === 0 && (
          <p className="text-sm text-slate-400">
            No has solicitado reembolsos
          </p>
        )}

        <div className="space-y-3">
          {reembolsos.map((r) => (
            <div
              key={r.id_reembolso}
              className="p-4 rounded-xl border border-white/10 bg-white/5"
            >
              <div className="flex justify-between items-center">
                <span className="font-medium">Q {r.monto}</span>
                <span
                  className={`text-xs font-semibold uppercase ${estadoColorTexto(r.estado)}`}
                >
                  {r.estado}
                </span>
              </div>

              <div className="text-xs text-slate-400 mt-1">
                {new Date(r.fecha_solicitud).toLocaleDateString()}
              </div>

              <p className="text-sm mt-2 text-slate-300">
                {r.excusa}
              </p>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};

export default FormularioReembolso;
