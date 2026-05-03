import React, { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";

type Reserva = {
  id: number;
  idAlojamiento: number;
  alojamiento: string;
  cliente: string;
  inicio: string; // ISO
  fin: string;    // ISO
  estado: "PENDIENTE" | "CONFIRMADA" | "CANCELADA" | string;
};

type ReservaApi = {
  id_cliente: number;
  id_alojamiento: number;
  alojamiento: string;
  nombre: string;
  apellido: string;
  email: string;
  estado: string;
  fecha_inicio: string;
  fecha_fin: string;
  fecha_reserva: string;
  total: number;
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function toISODateKey(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function startOfMonth(y: number, m: number) {
  return new Date(y, m, 1);
}
function endOfMonth(y: number, m: number) {
  return new Date(y, m + 1, 0);
}
// Lunes=0 ... Domingo=6
function weekdayMon0(d: Date) {
  return (d.getDay() + 6) % 7;
}
function addDays(d: Date, days: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}
function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// Normaliza una reserva a rango de días "inclusive start, exclusive end"
// Ej: inicio 2025-12-30, fin 2026-01-01 => ocupa 30 y 31 (no el 1, porque checkout)
function eachDayKeyInStay(inicioISO: string, finISO: string) {
  const start = new Date(inicioISO);
  const end = new Date(finISO);

  // normalizamos a medianoche local para mapear por día
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const e = new Date(end.getFullYear(), end.getMonth(), end.getDate());

  const keys: string[] = [];
  for (let d = new Date(s); d <= e; d = addDays(d, 1)) {
    keys.push(toISODateKey(d));
  }
  return keys;
}

const CalendarioSocio: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();
  const name = (user as any)?.name ?? user?.email ?? "Socio";
  const idSocio = (user as any)?.id_socio ?? (user as any)?.id;

  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());

  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Vista: general o por alojamiento
  const [modo, setModo] = useState<"GENERAL" | "ALOJAMIENTO">("GENERAL");
  const [alojamientoFiltro, setAlojamientoFiltro] = useState<number | "">("");

  useEffect(() => {
    const cargar = async () => {
      setLoading(true);
      setError(null);

      try {
        const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
        const resp = await fetch(`${apiUrl}/socio/${idSocio}/clientes-alojados`);
        const json = await resp.json();

        if (!resp.ok || json?.success === false) {
          throw new Error(json?.message || "Error al cargar reservas");
        }

        const apiList: ReservaApi[] = json.data ?? [];

        const mapped: Reserva[] = apiList.map((r) => ({
          id: Number(`${r.id_cliente}${r.id_alojamiento}${r.fecha_inicio}`.replace(/\D/g, "")) || Date.now(),
          idAlojamiento: r.id_alojamiento,
          alojamiento: r.alojamiento,
          cliente: `${r.nombre} ${r.apellido}`,
          inicio: r.fecha_inicio,
          fin: r.fecha_fin,
          estado: r.estado,
        }));

        setReservas(mapped);

        // setear filtro inicial si está vacío
        if (mapped.length > 0 && alojamientoFiltro === "") {
          setAlojamientoFiltro(mapped[0].idAlojamiento);
        }
      } catch (e: any) {
        setError(e?.message || "No se pudieron cargar las reservas");
      } finally {
        setLoading(false);
      }
    };

    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idSocio, cursor]);

  // Lista única de alojamientos para el selector
  const alojamientos = useMemo(() => {
    const map = new Map<number, string>();
    for (const r of reservas) map.set(r.idAlojamiento, r.alojamiento);
    return Array.from(map.entries()).map(([id, nombre]) => ({ id, nombre }));
  }, [reservas]);

  // Reservas visibles según modo
  const reservasVisibles = useMemo(() => {
    if (modo === "GENERAL") return reservas;
    if (!alojamientoFiltro) return [];
    return reservas.filter((r) => r.idAlojamiento === alojamientoFiltro);
  }, [modo, reservas, alojamientoFiltro]);

  // Mapa de ocupación por día: dayKey -> reservas que ocupan ese día
  const ocupacionPorDia = useMemo(() => {
    const map = new Map<string, Reserva[]>();

    for (const r of reservasVisibles) {
      const keys = eachDayKeyInStay(r.inicio, r.fin);
      for (const k of keys) {
        const arr = map.get(k) ?? [];
        arr.push(r);
        map.set(k, arr);
      }
    }

    for (const [k, arr] of map.entries()) {
      arr.sort((a, b) => {
        const pa = a.estado === "CONFIRMADA" ? 0 : a.estado === "PENDIENTE" ? 1 : 2;
        const pb = b.estado === "CONFIRMADA" ? 0 : b.estado === "PENDIENTE" ? 1 : 2;
        return pa - pb;
      });
      map.set(k, arr);
    }

    return map;
  }, [reservasVisibles]);

  const monthLabel = useMemo(() => {
    return cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }, [cursor]);

  const daysGrid = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();

    const first = startOfMonth(y, m);
    const last = endOfMonth(y, m);

    const start = addDays(first, -weekdayMon0(first));
    const end = addDays(last, (6 - weekdayMon0(last)));

    const days: Date[] = [];
    for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
      days.push(new Date(d));
    }
    while (days.length < 42) days.push(addDays(days[days.length - 1], 1));
    return days;
  }, [cursor]);

  const selectedKey = toISODateKey(selectedDate);
  const reservasDelDia = ocupacionPorDia.get(selectedKey) ?? [];

  const irMes = (delta: number) => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth() + delta;
    setCursor(new Date(y, m, 1));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
      <div className="mx-auto w-full max-w-6xl px-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold">Calendario de Reservas</h1>
            <p className="text-sm text-white/70">Bienvenido, {name}</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/panel_socio")}
              className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
            >
              Volver
            </button>
          </div>
        </div>

        {/* Controles */}
        <div className="mb-6 rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setModo("GENERAL")}
                className={[
                  "px-3 py-2 rounded-xl text-sm font-semibold border transition",
                  modo === "GENERAL"
                    ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
                    : "bg-white/5 border-white/10 hover:bg-white/10",
                ].join(" ")}
              >
                General
              </button>
              <button
                onClick={() => setModo("ALOJAMIENTO")}
                className={[
                  "px-3 py-2 rounded-xl text-sm font-semibold border transition",
                  modo === "ALOJAMIENTO"
                    ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
                    : "bg-white/5 border-white/10 hover:bg-white/10",
                ].join(" ")}
              >
                Por alojamiento
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label className="text-xs uppercase tracking-widest text-white/60">
                Alojamiento
              </label>
              <select
                value={alojamientoFiltro}
                onChange={(e) => setAlojamientoFiltro(e.target.value ? Number(e.target.value) : "")}
                disabled={modo !== "ALOJAMIENTO"}
                className="rounded-xl bg-white/10 border border-white/10 px-4 py-2 text-sm text-white outline-none disabled:opacity-40"
              >
                {alojamientos.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre} (ID {a.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 text-sm text-white/70">
            {modo === "GENERAL"
              ? "Mostrando todas las reservas de todos tus alojamientos."
              : "Mostrando reservas SOLO del alojamiento seleccionado."}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Calendario */}
          <div className="lg:col-span-2 rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-5">
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => irMes(-1)}
                className="rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/15 transition"
              >
                ←
              </button>

              <div className="text-center">
                <p className="text-lg font-bold capitalize">{monthLabel}</p>
                <p className="text-xs text-white/70">Click en un día para ver detalle</p>
              </div>

              <button
                onClick={() => irMes(1)}
                className="rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/15 transition"
              >
                →
              </button>
            </div>

            {/* Header días */}
            <div className="grid grid-cols-7 gap-2 text-xs text-white/70 mb-2">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="text-center font-semibold">
                  {d}
                </div>
              ))}
            </div>

            {/* Grilla */}
            <div className="grid grid-cols-7 gap-2">
              {daysGrid.map((d, idx) => {
                const inMonth = d.getMonth() === cursor.getMonth();
                const isToday = sameDay(d, new Date());
                const isSelected = sameDay(d, selectedDate);
                const key = toISODateKey(d);

                const list = ocupacionPorDia.get(key) ?? [];
                const count = list.length;

                const hasConfirmada = list.some((x) => x.estado === "CONFIRMADA");
                const hasPendiente = list.some((x) => x.estado === "PENDIENTE");

                return (
                  <button
                    key={`${key}-${idx}`}
                    onClick={() => setSelectedDate(d)}
                    className={[
                      "relative rounded-xl p-2 text-left border transition min-h-[72px]",
                      inMonth
                        ? "bg-white/10 border-white/10 hover:bg-white/15"
                        : "bg-black/10 border-white/5 text-white/40 hover:bg-black/20",
                      isSelected ? "ring-2 ring-emerald-300" : "",
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{d.getDate()}</span>

                      {isToday && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/20">
                          Hoy
                        </span>
                      )}
                    </div>

                    {count > 0 && (
                      <div className="mt-2">
                        <div
                          className={[
                            "h-2 rounded-full border",
                            hasConfirmada
                              ? "bg-emerald-400/30 border-emerald-300/20"
                              : hasPendiente
                              ? "bg-amber-400/30 border-amber-300/20"
                              : "bg-rose-400/30 border-rose-300/20",
                          ].join(" ")}
                        />
                        <div className="mt-1 text-[11px] text-white/80">
                          {count} {count === 1 ? "ocupación" : "ocupaciones"}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {loading && <p className="mt-4 text-sm text-white/70">Cargando reservas…</p>}
            {error && <p className="mt-4 text-sm text-rose-200">{error}</p>}
          </div>

          {/* Detalle del día */}
          <div className="rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-5">
            <h2 className="text-lg font-bold mb-1">Detalle del día</h2>
            <p className="text-sm text-white/70 mb-4">
              {selectedDate.toLocaleDateString()} •{" "}
              <span className="capitalize">{modo === "GENERAL" ? "General" : "Por alojamiento"}</span>
            </p>

            {reservasDelDia.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-black/10 p-4 text-sm text-white/70">
                No hay ocupaciones para este día.
              </div>
            ) : (
              <div className="space-y-3">
                {reservasDelDia.map((r) => (
                  <div key={r.id} className="rounded-xl border border-white/10 bg-black/10 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{r.alojamiento}</p>
                        <p className="text-sm text-white/70">{r.cliente}</p>
                        <p className="text-xs text-white/60 mt-1">
                          {new Date(r.inicio).toLocaleDateString()} →{" "}
                          {new Date(r.fin).toLocaleDateString()}
                        </p>
                      </div>

                      <span
                        className={[
                          "text-[11px] font-bold px-2 py-1 rounded-full border whitespace-nowrap",
                          r.estado === "CONFIRMADA"
                            ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
                            : r.estado === "PENDIENTE"
                            ? "bg-amber-400/15 text-amber-200 border-amber-300/20"
                            : "bg-rose-400/15 text-rose-200 border-rose-300/20",
                        ].join(" ")}
                      >
                        {r.estado}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                onClick={() => setSelectedDate(new Date())}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
              >
                Ir a hoy
              </button>
              <button
                onClick={() => setSelectedDate(new Date(cursor.getFullYear(), cursor.getMonth(), 1))}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
              >
                Ir al 1ro
              </button>
            </div>

           
          </div>
        </div>

        
      </div>
    </div>
  );
};

export default CalendarioSocio;
