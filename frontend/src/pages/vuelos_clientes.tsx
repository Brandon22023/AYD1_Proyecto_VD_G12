import React, { useEffect, useMemo, useState } from "react";
import Button from "../components/Button";
import Input from "../components/input";
import Modal from "../components/Modal";
import { getUserFromToken } from "../util/auth";

const BACKEND_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) ??
  (import.meta.env.VITE_BACKEND_URL as string | undefined) ??
  (import.meta as any).env?.VITE_API_URL || "http://localhost:4000"
).replace(/\/$/, "");

const WS_BASE = (() => {
  if (BACKEND_BASE.startsWith("https://"))
    return BACKEND_BASE.replace("https://", "wss://");
  if (BACKEND_BASE.startsWith("http://"))
    return BACKEND_BASE.replace("http://", "ws://");
  return `ws://${BACKEND_BASE}`;
})();
type ApiFlight = {
  id: number;
  airline: string;
  airline_id?: number;
  flight_number: string;
  origin: string;
  destination: string;
  depart_time: string; // ISO
  arrive_time: string; // ISO
  duration_min: number;
  // id del vuelo de regreso si aplica
  return_id?: number;
  price: number;
};

type Flight = ApiFlight & { rating?: number };

// extensión local para marcar redondos
type FlightExt = Flight & { is_roundtrip?: boolean };

const sampleFlights: Flight[] = [
  {
    id: 1,
    airline: "AeroExpress",
    airline_id: 10,
    flight_number: "AE123",
    origin: "Ciudad A",
    destination: "Destino X",
    depart_time: new Date(Date.now() + 1000 * 60 * 60 * 30).toISOString(),
    arrive_time: new Date(Date.now() + 1000 * 60 * 60 * 32).toISOString(),
    duration_min: 120,
    price: 250,
    rating: 4.5,
  },
  {
    id: 2,
    airline: "FlyBuen",
    airline_id: 11,
    flight_number: "FB456",
    origin: "Ciudad A",
    destination: "Destino X",
    depart_time: new Date(Date.now() + 1000 * 60 * 60 * 50).toISOString(),
    arrive_time: new Date(Date.now() + 1000 * 60 * 60 * 54).toISOString(),
    duration_min: 240,
    price: 180,
    rating: 4.0,
  },
];

const formatShort = (iso?: string) =>
  iso ? new Date(iso).toLocaleString() : "-";

const hoursUntil = (iso: string) =>
  Math.max(0, (new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60));

const VuelosClientes: React.FC = () => {
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [airline, setAirline] = useState("");
  const [roundtrip, setRoundtrip] = useState(false);

  const [flights, setFlights] = useState<Flight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sortKey, setSortKey] = useState("price:asc");
  const [timeFilter, setTimeFilter] = useState<
    "any" | "morning" | "afternoon" | "evening"
  >("any");
  const [maxDuration, setMaxDuration] = useState<number | "">("");

  const [selected, setSelected] = useState<Flight | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [showConfirmFlight, setShowConfirmFlight] = useState(false);
  const [reviews, setReviews] = useState<any[]>([]);
  const [newReviewRating, setNewReviewRating] = useState<number>(5);
  const [newReviewComment, setNewReviewComment] = useState<string>("");

  const [reserving, setReserving] = useState(false);
  const [postReserved, setPostReserved] = useState(false);
  const [flightCartId, setFlightCartId] = useState<number | null>(null);
  const [addedAccommodationId, setAddedAccommodationId] = useState<
    number | null
  >(null);

  // suggested accommodations cache
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [suggestionsDetails, setSuggestionsDetails] = useState<
    Record<number, { promedio_calificacion?: number; total_resenas?: number }>
  >({});
  const [wsQuery, setWsQuery] = useState<string>("");
  const [wsUrl, setWsUrl] = useState<string>("");
  const [roundtripCount, setRoundtripCount] = useState<number>(0);
  const [roundtripSamples, setRoundtripSamples] = useState<FlightExt[]>([]);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let mounted = true;

    const formatDay = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    const buildQuery = () => {
      // If the user selected a date, use that as departure date filter.
      // For single-day searches we send fecha_inicio=date & fecha_fin=date.
      // For roundtrip searches with returnDate, send fecha_inicio=date & fecha_fin=returnDate.
      if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const inicio = date;
        let fin = date;
        if (roundtrip && returnDate && /^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
          fin = returnDate;
        }
        return `fecha_inicio=${inicio}&fecha_fin=${fin}`;
      }

      // Default: from today to one year ahead (keeps previous behavior)
      const start = new Date();
      const end = new Date(start);
      end.setFullYear(start.getFullYear() + 1);
      return `fecha_inicio=${formatDay(start)}&fecha_fin=${formatDay(end)}`;
    };

    const connect = () => {
      setLoading(true);
      setError(null);
      const qs = buildQuery();
      setWsQuery(qs);
      const url = `${WS_BASE}/ws/vuelos?${qs}`;
      setWsUrl(url);
      try {
        console.log("[vuelos] connecting to", url);
        socket = new WebSocket(url);
      } catch (err: any) {
        console.error("[vuelos] websocket create error", err);
        setError(String(err));
        setLoading(false);
        return;
      }

      socket.onopen = () => {
        if (!mounted) return;
        console.log("[vuelos] websocket open", url);
        setLoading(false);
      };

      socket.onmessage = (ev) => {
        if (!mounted) return;
        try {
          console.log("[vuelos] raw message:", ev.data);
          const msg = JSON.parse(ev.data);
          const raw = Array.isArray(msg)
            ? msg
            : Array.isArray(msg.vuelos)
            ? msg.vuelos
            : Array.isArray(msg.data)
            ? msg.data
            : [];

          console.log("[vuelos] parsed payload items:", raw.length);

          const list: FlightExt[] = raw.map((r: any, i: number) => {
            const depart = r.fecha_salida ?? r.depart_time ?? r.salida;
            const arrive = r.fecha_llegada ?? r.arrive_time ?? r.llegada;
            let duration = r.duration_min ?? r.duration;
            if (!duration && depart && arrive) {
              try {
                duration = Math.max(
                  0,
                  (new Date(arrive).getTime() - new Date(depart).getTime()) /
                    (1000 * 60)
                );
              } catch (e) {
                duration = 60;
              }
            }

            // normalize airline value: backend may send an object like { id, nombre, rating, resenas }
            const rawAirline =
              r.aerolinea ?? r.airline ?? r.airline_name ?? "Desconocida";
            const airlineName =
              typeof rawAirline === "string"
                ? rawAirline
                : rawAirline?.nombre ??
                  rawAirline?.nombre_comercial ??
                  rawAirline?.name ??
                  "Desconocida";
            const airlineId =
              r.id_aerolinea ??
              r.airline_id ??
              (typeof rawAirline === "object" ? rawAirline?.id : undefined);
            const airlineRating = Number(
              r.rating ??
                r.rating_aerolinea ??
                (typeof rawAirline === "object"
                  ? rawAirline?.rating
                  : undefined) ??
                0
            );

            const rawReturnId =
              r.id_vuelo_regreso ?? r.return_id ?? r.id_regreso ?? null;
            const parsedReturnId =
              rawReturnId === null || rawReturnId === undefined
                ? undefined
                : Number(rawReturnId);

            return {
              id: r.id_vuelo ?? r.id ?? i + 1,
              airline: String(airlineName),
              airline_id: airlineId,
              flight_number: r.flight_number ?? r.codigo ?? "",
              origin: r.origen ?? r.origin ?? "",
              destination: r.destino ?? r.destination ?? "",
              depart_time: depart ?? new Date().toISOString(),
              arrive_time: arrive ?? new Date().toISOString(),
              duration_min: Number(duration ?? 60),
              price: r.precio ?? r.price ?? 0,
              return_id: parsedReturnId,
              rating: airlineRating,
              // tentative; we'll finalize after we know which IDs exist in the
              // payload so we only mark roundtrip when the matching leg is present
              is_roundtrip: false,
            } as FlightExt;
          });

          // Decide roundtrip only if the paired flight id exists in payload
          const idSet = new Set(list.map((f) => f.id));
          list.forEach((f) => {
            if (typeof f.return_id === "number" && !Number.isNaN(f.return_id)) {
              f.is_roundtrip = idSet.has(f.return_id);
            } else {
              f.is_roundtrip = false;
            }
          });

          setFlights(list.length ? (list as Flight[]) : sampleFlights);
          // estadísticas de redondos (pares completos en este payload)
          const rts = list.filter((f) => f.is_roundtrip);
          setRoundtripCount(rts.length);
          setRoundtripSamples(rts.slice(0, 3));
          if (list.length) {
            console.log(
              `[vuelos] updated flights list (${list.length}) - sample:`,
              list[0]
            );
          } else {
            console.log("[vuelos] no flights in payload, using sampleFlights");
          }
        } catch (err) {
          // ignore parse errors
        }
      };

      socket.onerror = (e) => {
        if (!mounted) return;
        console.error("[vuelos] websocket error", e);
        setError("WebSocket error");
      };

      socket.onclose = (ev) => {
        if (!mounted) return;
        console.log("[vuelos] websocket closed", ev);
        reconnectTimer = window.setTimeout(() => connect(), 3000);
      };
    };

    connect();

    return () => {
      mounted = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (socket) socket.close();
    };
    // Reconnect websocket when date filters change so backend receives the
    // desired departure-date range (fecha_inicio/fecha_fin).
  }, [date, returnDate, roundtrip]);

  // debug: log flights and filtered counts to help diagnose UI updates
  useEffect(() => {
    try {
      const sel =
        date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? date
          : date
          ? new Date(date).toISOString().slice(0, 10)
          : null;
      const selStart =
        date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? date
          : date
          ? new Date(date).toISOString().slice(0, 10)
          : null;
      const selEnd = roundtrip && returnDate ? returnDate : selStart;
      const total = flights.length;
      const matched = flights.filter((f) => {
        if (selStart) {
          const key = getDateKey(f.depart_time);
          if (!key) return false;
          if (selEnd) {
            if (key < selStart || key > selEnd) return false;
          } else {
            if (key !== selStart) return false;
          }
        }
        if (airline && f.airline !== airline) return false;
        if (
          destination &&
          !f.destination.toLowerCase().includes(destination.toLowerCase())
        )
          return false;
        return true;
      }).length;
      console.log(
        `[vuelos.debug] total=${total} matched=${matched} date=${sel} airline=${airline} dest=${destination}`
      );
    } catch (e) {
      /* ignore */
    }
  }, [flights, date, airline, destination]);

  // TRACE: debug more details about filtered results and date mapping
  useEffect(() => {
    try {
      const fCount = flights.length;
      const sampleFlights = flights.slice(0, 5).map((f) => ({
        id: f.id,
        depart_time: f.depart_time,
        depart_key: getDateKey(f.depart_time),
        destination: f.destination,
        return_id: f.return_id,
      }));
      // compute filtered quickly (same rules as `filtered` memo)
      const quickFiltered = flights
        .filter((f) =>
          destination
            ? f.destination.toLowerCase().includes(destination.toLowerCase())
            : true
        )
        .filter((f) => (airline ? f.airline === airline : true))
        .filter((f) => {
          if (!date) return true;
          const fKey = getDateKey(f.depart_time);
          if (!roundtrip) return fKey === date;
          if (date && returnDate) return fKey >= date && fKey <= returnDate;
          return fKey >= date;
        });

      console.log("[vuelos.trace] flights.count=", fCount);
      console.log("[vuelos.trace] sampleFlights=", sampleFlights);
      console.log("[vuelos.trace] quickFiltered.count=", quickFiltered.length);
      console.log(
        "[vuelos.trace] quickFiltered.sample=",
        quickFiltered.slice(0, 5)
      );
    } catch (e) {
      console.error("[vuelos.trace] debug error", e);
    }
  }, [flights, date, returnDate, airline, destination, roundtrip]);

  const airlines = useMemo(
    () => Array.from(new Set(flights.map((f) => f.airline))).sort(),
    [flights]
  );

  const renderStars = (rating?: number) => {
    const r = Math.max(0, Math.min(5, Math.round(Number(rating ?? 0))));
    const filled = "★".repeat(r);
    const empty = "☆".repeat(5 - r);
    const text = Number.isFinite(Number(rating))
      ? ` ${Number(rating ?? 0).toFixed(1)} ★`
      : "";
    return (
      <span className="text-sm text-amber-300">
        {filled}
        {empty}
        {text}
      </span>
    );
  };

  const getDateKey = (isoOrDate?: string) => {
    if (!isoOrDate) return "";
    // if already in YYYY-MM-DD format (from <input type=date>) return as-is
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
    try {
      const d = new Date(isoOrDate);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    } catch (e) {
      return "";
    }
  };

  const filtered = useMemo(() => {
    return (
      flights
        .filter((f) =>
          destination
            ? f.destination.toLowerCase().includes(destination.toLowerCase())
            : true
        )
        .filter((f) => (airline ? f.airline === airline : true))
        .filter((f) => {
          if (!date) return true;
          const fKey = getDateKey(f.depart_time);
          if (!roundtrip) return fKey === date;
          // roundtrip: if both dates provided, accept if depart is in [date, returnDate]
          if (date && returnDate) return fKey >= date && fKey <= returnDate;
          // if only start provided, accept depart on or after start
          return fKey >= date;
        })
        .filter((f) =>
          maxDuration === "" ? true : f.duration_min <= Number(maxDuration)
        )
        .filter((f) => {
          if (timeFilter === "any") return true;
          const h = new Date(f.depart_time).getHours();
          if (timeFilter === "morning") return h >= 5 && h < 12;
          if (timeFilter === "afternoon") return h >= 12 && h < 18;
          return h >= 18 || h < 5;
        })
        // si el usuario marca "Redondo", mostrar solo vuelos que traigan id de regreso
        // y si se seleccionó `returnDate`, asegurarse que el vuelo de regreso coincida
        .filter((f) => {
          if (!roundtrip) return true;
          // debe tener id de vuelo de regreso
          if (!f.return_id) return false;
          // si no se especificó fecha de regreso, aceptamos cualquier regreso
          if (!returnDate) return true;
          // si hay fecha de regreso, buscar el vuelo de vuelta en la lista y comparar fechas
          const returnFlight = flights.find((x) => x.id === f.return_id);
          if (!returnFlight) return false;
          const returnKey = getDateKey(returnFlight.depart_time);
          if (!returnKey) return false;
          if (date && returnKey < date) return false;
          return returnKey <= returnDate;
        })
        .sort((a, b) => {
          switch (sortKey) {
            case "price:asc":
              return a.price - b.price;
            case "price:desc":
              return b.price - a.price;
            case "duration:asc":
              return a.duration_min - b.duration_min;
            case "duration:desc":
              return b.duration_min - a.duration_min;
            case "rating:desc":
              return (b.rating ?? 0) - (a.rating ?? 0);
            case "rating:asc":
              return (a.rating ?? 0) - (b.rating ?? 0);
            default:
              return a.price - b.price;
          }
        })
    );
  }, [
    flights,
    destination,
    airline,
    date,
    returnDate,
    roundtrip,
    timeFilter,
    maxDuration,
    sortKey,
  ]);

  const openDetail = async (f: Flight) => {
    setSelected(f);
    setModalOpen(true);
    // fetch reviews for airline if airline_id present
    try {
      if (f.airline_id) {
        const r = await fetch(
          `${BACKEND_BASE}/cliente/resenas/aerolinea/${f.airline_id}`
        );
        const txt = await r.text();
        const payload = JSON.parse(txt);
        setReviews(Array.isArray(payload.data) ? payload.data : []);
      } else {
        setReviews([]);
      }
    } catch (e) {
      setReviews([]);
    }

    // suggestions: obtener alojamientos y filtrar por destino
    try {
      const resp = await fetch(`${BACKEND_BASE}/socio/alojamientos/verTodos`);
      const txt = await resp.text();
      const payload = JSON.parse(txt);
      const raw: any[] = Array.isArray(payload.data)
        ? payload.data
        : payload.data
        ? payload.data
        : [];
      // map and filter by destination
      const mapped = raw
        .map((r) => ({
          id: r.id_alojamiento,
          nombre: r.nombre,
          destino: r.destino,
        }))
        .filter(
          (a) =>
            a.destino &&
            f.destination &&
            a.destino.toLowerCase().includes(f.destination.toLowerCase())
        );
      // take up to 3 and prefetch their detalle (rating)
      const top = mapped.slice(0, 3);
      setSuggestions(top);
      top.forEach(async (item) => {
        try {
          const rdet = await fetch(
            `${BACKEND_BASE}/cliente/alojamientos/${item.id}/detalle`
          );
          const txt2 = await rdet.text();
          const pl2 = JSON.parse(txt2);
          if (pl2 && pl2.success && pl2.data) {
            const d = pl2.data.alojamiento ?? pl2.data;
            const promedio =
              typeof d?.promedio_calificacion === "number"
                ? d.promedio_calificacion
                : Number(d?.promedio_calificacion) || 0;
            const total =
              typeof d?.total_resenas === "number"
                ? d.total_resenas
                : Number(d?.total_resenas) || 0;
            setSuggestionsDetails((p) => ({
              ...p,
              [item.id]: {
                promedio_calificacion: promedio,
                total_resenas: total,
              },
            }));
          }
        } catch (e) {
          /* ignore */
        }
      });
    } catch (e) {
      setSuggestions([]);
    }
  };

  const canReserve = (flight: Flight | null) => {
    if (!flight) return false;
    return hoursUntil(flight.depart_time) >= 24;
  };

  const addFlightToCart = async () => {
    if (!selected) return { ok: false, message: "No hay vuelo seleccionado" };
    if (!canReserve(selected))
      return {
        ok: false,
        message: "Debe reservar con al menos 24 horas de anticipación.",
      };

    const user = getUserFromToken();
    if (!user || !user.id) {
      return { ok: false, message: "Debe iniciar sesión para reservar" };
    }

    setReserving(true);
    try {
      // crear o pedir carrito
      const resp = await fetch(`${BACKEND_BASE}/carrito`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_cliente: Number(user.id) }),
      });
      const j = await resp.json().catch(() => ({}));
      const idCarrito =
        j.id_carrito ?? j.data?.id_carrito ?? j.id_carrito_new ?? null;
      if (!idCarrito) {
        setReserving(false);
        return { ok: false, message: "No se pudo obtener/crear carrito" };
      }

      // agregar detalle vuelo
      const payload: any = {
        id_carrito: Number(idCarrito),
        tipo: "VUELO",
        id_vuelo: Number(selected.id),
        fecha_inicio: getDateKey(selected.depart_time) || null,
        fecha_fin: getDateKey(selected.arrive_time) || null,
        cantidad: 1,
        precio_unitario: Number(selected.price),
      };

      const addResp = await fetch(`${BACKEND_BASE}/carrito/detalle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const addJson = await addResp.json().catch(() => ({}));
      setFlightCartId(Number(idCarrito));
      setPostReserved(true);
      setReserving(false);
      return { ok: true, data: addJson };
    } catch (err: any) {
      setReserving(false);
      return { ok: false, message: String(err) };
    }
  };

  const addAlojamientoToCart = async (idAlojamiento: number) => {
    if (!flightCartId) return { ok: false, message: "Carrito no disponible" };
    setReserving(true);
    try {
      const payload = {
        id_carrito: Number(flightCartId),
        tipo: "ALOJAMIENTO",
        id_alojamiento: Number(idAlojamiento),
        fecha_inicio: date || null,
        fecha_fin: returnDate || null,
        cantidad: 1,
        precio_unitario: 0,
      };
      const resp = await fetch(`${BACKEND_BASE}/carrito/detalle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await resp.json().catch(() => ({}));
      setAddedAccommodationId(idAlojamiento);
      setReserving(false);
      return { ok: true, data: j };
    } catch (err: any) {
      setReserving(false);
      return { ok: false, message: String(err) };
    }
  };

  const submitAirlineReview = async () => {
    if (!selected || !selected.airline_id) {
      alert("No hay aerolínea asociada a este vuelo");
      return;
    }
    const user = getUserFromToken();
    if (!user || !user.id) {
      alert("Debes iniciar sesión para enviar una reseña");
      return;
    }
    try {
      const payload = {
        id_cliente: Number(user.id),
        tipo: "AEROLINEA",
        id_referenciado: Number(selected.airline_id),
        calificacion: Number(newReviewRating),
        comentario: newReviewComment,
      };
      const res = await fetch(`${BACKEND_BASE}/cliente/resena/crear`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.success) {
        alert(j?.message || "Error enviando reseña");
        return;
      }
      // recargar reseñas
      try {
        const r = await fetch(
          `${BACKEND_BASE}/cliente/resenas/aerolinea/${selected.airline_id}`
        );
        const txt = await r.text();
        const pl = JSON.parse(txt);
        setReviews(Array.isArray(pl.data) ? pl.data : []);
      } catch (e) {
        // ignore
      }
      setNewReviewComment("");
      setNewReviewRating(5);
      alert("Reseña enviada");
    } catch (err: any) {
      alert(err?.message || "Error enviando reseña");
    }
  };

  const handleReserve = async () => {
    const res = await addFlightToCart();
    if (!res.ok) {
      alert(res.message || "No se pudo reservar el vuelo");
      return;
    }
    // dejar el modal abierto para que el cliente elija alojamientos
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white">
      <div className="mx-auto max-w-6xl p-6">
        <h1 className="text-3xl font-semibold mb-4">Buscar vuelos</h1>

        <div className="mb-4 text-sm text-slate-300">
          <div className="mt-2">
            <span>Vuelos redondos detectados: </span>
            <span className="text-sm text-amber-300">{roundtripCount}</span>
            {roundtripSamples.length > 0 && (
              <div className="text-xs text-slate-200 mt-1">
                Muestras: {roundtripSamples.map((s) => s.id).join(", ")}
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-4 mb-4">
          <Input
            placeholder="Destino"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          />
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {roundtrip ? (
            <Input
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
            />
          ) : (
            <div />
          )}
          <select
            value={airline}
            onChange={(e) => setAirline(e.target.value)}
            className="rounded-xl bg-slate-900 px-3 py-2"
          >
            <option value="">Todas las aerolíneas</option>
            {airlines.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-3 items-center mb-6">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={roundtrip}
              onChange={(e) => setRoundtrip(e.target.checked)}
            />{" "}
            Redondo
          </label>
          <label className="text-sm">Hora salida:</label>
          <select
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value as any)}
            className="rounded-xl bg-slate-900 px-3 py-2"
          >
            <option value="any">Cualquiera</option>
            <option value="morning">Mañana</option>
            <option value="afternoon">Tarde</option>
            <option value="evening">Noche</option>
          </select>
          <Input
            type="number"
            placeholder="Max duración (min)"
            value={maxDuration === "" ? "" : String(maxDuration)}
            onChange={(e) =>
              setMaxDuration(
                e.target.value === "" ? "" : Number(e.target.value)
              )
            }
          />
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value)}
            className="rounded-xl bg-slate-900 px-3 py-2"
          >
            <option value="price:asc">Precio más bajo</option>
            <option value="price:desc">Precio más alto</option>
            <option value="duration:asc">Duración menor</option>
            <option value="duration:desc">Duración mayor</option>
            <option value="rating:desc">Aerolínea mejor calificada</option>
          </select>
        </div>

        {loading ? (
          <p>Cargando vuelos...</p>
        ) : error ? (
          <p className="text-rose-400">{error}</p>
        ) : (
          <>
            <section className="grid gap-4">
              {filtered.map((f) => (
                <article
                  key={f.id}
                  className="rounded-xl border border-white/10 p-4 flex justify-between items-center bg-white/5"
                >
                  <div>
                    <div className="text-sm text-slate-300">
                      {f.airline} · {f.flight_number}
                    </div>
                    <h3 className="text-xl font-semibold">
                      {f.origin} → {f.destination}
                    </h3>
                    <div className="text-sm text-slate-200">
                      Salida: {formatShort(f.depart_time)} · Llegada:{" "}
                      {formatShort(f.arrive_time)}
                    </div>
                    <div className="text-sm text-slate-200">
                      Duración: {f.duration_min} min
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-semibold">Q{f.price}</div>
                    <div className="text-sm">
                      {(f.rating ?? 0) > 0 ? (
                        renderStars(f.rating)
                      ) : (
                        <span className="text-sm text-slate-300">
                          Sin calificaciones
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex gap-2 justify-end">
                      <Button onClick={() => openDetail(f)} variant="ghost">
                        Ver detalle
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        <Modal show={modalOpen} onClose={() => setModalOpen(false)}>
          {selected && (
            <div>
              <h2 className="text-2xl font-semibold flex items-center gap-3">
                <span>{selected.airline}</span>
                {selected.rating && renderStars(selected.rating)}
                <span className="ml-2 text-base text-slate-400">
                  · {selected.flight_number}
                </span>
              </h2>
              <p className="text-sm text-slate-400">
                {selected.origin} → {selected.destination}
              </p>
              <p className="mt-2">
                Salida: {formatShort(selected.depart_time)}
              </p>
              <p>Llegada: {formatShort(selected.arrive_time)}</p>
              <p>Duración: {selected.duration_min} minutos</p>
              <p className="mt-2">Precio: Q{selected.price}</p>

              <div className="mt-4">
                <h3 className="font-semibold">Reseñas de la aerolínea</h3>
                {reviews.length === 0 ? (
                  <p className="text-sm text-slate-400">Sin reseñas</p>
                ) : (
                  reviews.map((r: any, i: number) => {
                    const cliente = r?.cliente ?? r?.author ?? null;
                    const author =
                      typeof cliente === "string"
                        ? cliente
                        : cliente && typeof cliente === "object"
                        ? cliente.nombre_completo ||
                          cliente.nombre ||
                          cliente.email ||
                          "Cliente"
                        : r.autor || r.author || "Cliente";
                    const rating = Number(r.calificacion ?? r.rating ?? 0) || 0;
                    const comment = r.comentario ?? r.comment ?? "";
                    const fecha = r.fecha ? new Date(String(r.fecha)) : null;
                    const fechaStr = fecha
                      ? fecha.toLocaleDateString("es-GT", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "";
                    const respuesta =
                      r.respuesta ?? r.response ?? r.respuesta_text ?? "";
                    const fechaResp = r.fecha_respuesta
                      ? new Date(String(r.fecha_respuesta))
                      : null;
                    const fechaRespStr = fechaResp
                      ? fechaResp.toLocaleDateString("es-GT", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "";
                    const hasResponse =
                      r.respuesta !== null &&
                      r.respuesta !== undefined &&
                      r.fecha_respuesta !== null &&
                      r.fecha_respuesta !== undefined &&
                      String(respuesta).trim() !== "";

                    return (
                      <div key={i} className="mt-2 rounded p-3 bg-white/5">
                        <div className="flex items-center justify-between">
                          <div className="text-sm text-slate-300 font-medium">
                            {author}
                          </div>
                          <div className="text-sm text-amber-300">
                            {rating} ★
                          </div>
                        </div>
                        {fechaStr && (
                          <div className="text-xs text-slate-400">
                            {fechaStr}
                          </div>
                        )}
                        {comment && (
                          <div className="text-sm mt-2">{comment}</div>
                        )}

                        {hasResponse && (
                          <div className="mt-2 text-sm text-sky-300">
                            <div className="text-xs text-slate-300">
                              Respuesta de {selected?.airline || "Aerolínea"}
                              {fechaRespStr ? ` · ${fechaRespStr}` : ""}
                            </div>
                            {respuesta ? (
                              <div className="mt-1">{respuesta}</div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div className="mt-4 rounded p-3 bg-white/5">
                  <div className="text-sm font-medium mb-2">Enviar reseña</div>
                  <div className="flex items-center gap-2 mb-2">
                    <label className="text-sm">Calificación:</label>
                    <select
                      value={newReviewRating}
                      onChange={(e) =>
                        setNewReviewRating(Number(e.target.value))
                      }
                      className="rounded bg-slate-900 px-2 py-1"
                    >
                      <option value={5}>5</option>
                      <option value={4}>4</option>
                      <option value={3}>3</option>
                      <option value={2}>2</option>
                      <option value={1}>1</option>
                    </select>
                  </div>
                  <textarea
                    value={newReviewComment}
                    onChange={(e) => setNewReviewComment(e.target.value)}
                    placeholder="Escribe tu reseña..."
                    className="w-full rounded bg-slate-900 p-2 mb-2"
                  />
                  <div className="flex gap-2">
                    <Button variant="primary" onClick={submitAirlineReview}>
                      Enviar reseña
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setNewReviewComment("");
                        setNewReviewRating(5);
                      }}
                    >
                      Limpiar
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="font-semibold">
                  Sugerencias de alojamientos en {selected.destination}
                </h3>
                {suggestions.length === 0 ? (
                  <p className="text-sm text-slate-400">No hay sugerencias</p>
                ) : (
                  suggestions.map((s) => (
                    <div
                      key={s.id}
                      className="mt-2 rounded p-2 bg-white/5 flex justify-between items-center"
                    >
                      <div>
                        <div className="font-semibold">{s.nombre}</div>
                        <div className="flex items-center gap-2">
                          <div className="text-sm text-slate-300">
                            {s.destino}
                          </div>
                          <div>
                            {renderStars(
                              suggestionsDetails[s.id]?.promedio_calificacion
                            )}
                          </div>
                          {suggestionsDetails[s.id]?.total_resenas ? (
                            <div className="text-xs text-slate-400">
                              ({suggestionsDetails[s.id]?.total_resenas})
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {!postReserved ? (
                          <Button
                            variant="ghost"
                            onClick={() =>
                              window.open("/alojamientos_clientes", "_blank")
                            }
                          >
                            Ver
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="primary"
                              disabled={
                                reserving || addedAccommodationId === s.id
                              }
                              onClick={async () => {
                                const r = await addAlojamientoToCart(s.id);
                                if (!r.ok) alert(r.message || "Error");
                                else alert("Alojamiento agregado al carrito");
                              }}
                            >
                              {addedAccommodationId === s.id
                                ? "Agregado"
                                : "Reservar alojamiento"}
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() =>
                                window.open("/alojamientos_clientes", "_blank")
                              }
                            >
                              Ver
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
                <div className="mt-3 flex gap-2">
                  <Button
                    onClick={() =>
                      window.open("/alojamientos_clientes", "_blank")
                    }
                  >
                    Ver todos alojamientos
                  </Button>
                  {postReserved && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        window.location.href = "/carrito_compras";
                        setModalOpen(false);
                      }}
                    >
                      Ir al carrito
                    </Button>
                  )}
                </div>
              </div>

              <div className="mt-6 flex gap-2">
                {!postReserved ? (
                  <Button
                    variant="primary"
                    onClick={() => setShowConfirmFlight(true)}
                    disabled={!canReserve(selected) || reserving}
                  >
                    {reserving ? "Reservando..." : "Reservar (24h mínimo)"}
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="text-sm text-slate-300">
                      Vuelo agregado al carrito
                      {flightCartId ? ` (#${flightCartId})` : ""}.
                    </div>
                  </div>
                )}
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cerrar
                </Button>
              </div>
            </div>
          )}
        </Modal>
        <Modal
          show={showConfirmFlight}
          onClose={() => setShowConfirmFlight(false)}
          title="Confirmar reserva de vuelo"
        >
          {selected && (
            <div className="space-y-4">
              <p>
                Confirmar reserva del vuelo{" "}
                <strong>
                  {selected.airline} {selected.flight_number}
                </strong>
              </p>
              <p>
                {selected.origin} → {selected.destination}
              </p>
              <p>Salida: {formatShort(selected.depart_time)}</p>
              <p>Llegada: {formatShort(selected.arrive_time)}</p>
              <p className="font-semibold">Precio: Q{selected.price}</p>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="ghost"
                  onClick={() => setShowConfirmFlight(false)}
                >
                  Cancelar
                </Button>
                <Button
                  variant="primary"
                  onClick={async () => {
                    await handleReserve();
                    setShowConfirmFlight(false);
                  }}
                  disabled={reserving}
                >
                  {reserving ? "Reservando..." : "Confirmar reserva"}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
};

export default VuelosClientes;
