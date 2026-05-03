import React, { useEffect, useMemo, useState } from "react";
import Button from "../components/Button";
import Input from "../components/input";
import { getUserFromToken } from "../util/auth";
import Carousel from "../components/Carousel";
import Modal from "../components/Modal";

type BookingWindow = {
  from: string;
  to: string;
};

type Review = {
  id: number;
  author: string;
  role: string;
  rating: number;
  comment: string;
  date: string;
  response?: {
    socio_nombre?: string;
    texto?: string;
  };
};

type ApiAccommodation = {
  id_alojamiento: number;
  id_socio: number;
  nombre: string;
  destino: string;
  capacidad: number;
  precio_noche: number;
  descripcion: string;
  estado: string;
  fotos: Array<{ id_foto: number; url_foto: string }>;
};

type Accommodation = {
  id: number;
  name: string;
  destination: string;
  provider: string;
  summary: string;
  description: string;
  pricePerNight: number;
  rating: number;
  capacity: number;
  image: string;
  photos: string[];
  features: string[];
  bookings: BookingWindow[];
  reviews: Review[];
};

type ApiFlight = {
  id_vuelo: number;
  id_aerolinea?: number;
  aerolinea?: string;
  airline?: string;
  operador?: string;
  origen?: string;
  from?: string;
  destino?: string;
  destination?: string;
  to?: string;
  precio?: number;
  price?: number;
  fecha_salida?: string;
  fecha_llegada?: string;
  estado?: string;
  arrival?: string;
  origin?: string;
};

type FlightSuggestion = ApiFlight & {
  rating: number;
};

const sortOptions = [
  { label: "Nombre A→Z", value: "name:asc" },
  { label: "Nombre Z→A", value: "name:desc" },
  { label: "Precio más bajo", value: "price:asc" },
  { label: "Precio más alto", value: "price:desc" },
  { label: "Capacidad (mayor primero)", value: "capacity:desc" },
  { label: "Capacidad (menor primero)", value: "capacity:asc" },
  { label: "Calificación (mayor primero)", value: "rating:desc" },
  { label: "Calificación (menor primero)", value: "rating:asc" },
];

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
  });

const formatDateFull = (value: string) =>
  new Date(value).toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const checkOverlap = (
  rangeStart: Date,
  rangeEnd: Date,
  bookings: BookingWindow[]
) =>
  bookings.some((booking) => {
    const bookingStart = new Date(booking.from);
    const bookingEnd = new Date(booking.to);
    return rangeStart < bookingEnd && rangeEnd > bookingStart;
  });
const nightsBetween = (from: string, to: string) => {
  const start = new Date(from);
  const end = new Date(to);
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) return 0;
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
};

const buildSummary = (text: string) => {
  const trimmed = text.trim();
  if (trimmed.length <= 110) return trimmed;
  return `${trimmed.slice(0, 110).trim()}...`;
};

const normalizeText = (value: string | undefined) =>
  value?.toString().trim().toLowerCase() ?? "";

const generateFlightRating = () => Math.floor(Math.random() * 5) + 1; // calificación simulada

const buildFlightStars = (rating: number) =>
  Array.from({ length: 5 }, (_, index) => (index < rating ? "★" : "☆")).join(
    ""
  );

// Extrae texto de una posible respuesta del socio buscando varias claves
const extractRespuestaTexto = (cand: any): string => {
  if (!cand) return "";
  if (typeof cand === "string") return cand.trim();
  const tryStr = (v: any) =>
    typeof v === "string" && v.trim() ? v.trim() : "";
  const keys = [
    "texto",
    "text",
    "respuesta",
    "mensaje",
    "message",
    "comentario",
  ];
  for (const k of keys) {
    const v = tryStr(cand[k]);
    if (v) return v;
  }
  // buscar cualquier valor string dentro del objeto (excluyendo campos binarios como socio_foto)
  for (const k of Object.keys(cand)) {
    if (k.toLowerCase().includes("foto")) continue;
    const v = tryStr(cand[k]);
    if (v) return v;
  }
  return "";
};

const BACKEND_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) ??
  (import.meta.env.VITE_BACKEND_URL as string | undefined) ??
  "http://localhost:4000"
).replace(/\/$/, "");

const stripOuterQuotes = (value: string) => value.replace(/^['"]|['"]$/g, "");

const stripWhitespace = (value: string) => value.replace(/\s+/g, "");

const toStandardBase64 = (value: string) => {
  // Soporta base64url (- _) y agrega padding si falta
  let out = value.replace(/-/g, "+").replace(/_/g, "/");
  const mod = out.length % 4;
  if (mod !== 0) out += "=".repeat(4 - mod);
  return out;
};

const detectImageMimeFromBase64 = (b64: string) => {
  // Detectar por prefijo base64 (magic bytes)
  if (b64.startsWith("/9j/")) return "image/jpeg";
  if (b64.startsWith("iVBORw0KGgo")) return "image/png";
  if (b64.startsWith("R0lGOD")) return "image/gif";
  if (b64.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
};

const normalizeImageSrc = (raw: any): string => {
  if (!raw) return "";
  const s = stripOuterQuotes(String(raw).trim());
  if (!s) return "";
  if (s.startsWith("data:")) {
    // Si es data URL base64, remover espacios/saltos de línea del payload
    const commaIdx = s.indexOf(",");
    if (
      commaIdx > -1 &&
      s.slice(0, commaIdx).toLowerCase().includes("base64")
    ) {
      const head = s.slice(0, commaIdx);
      const payload = stripWhitespace(s.slice(commaIdx + 1));
      return `${head},${payload}`;
    }
    return s;
  }
  if (s.startsWith("http://") || s.startsWith("https://")) return s;

  // Heurística: si parece base64/base64url, construir data URL.
  // IMPORTANTE: algunos JPEG base64 comienzan con "/9j/" (incluye '/'),
  // y NO deben tratarse como rutas relativas ("/...").
  const compact = stripWhitespace(s);
  const looksBase64 =
    /^[A-Za-z0-9+/=_-]+$/.test(compact) && compact.length > 80;
  const looksLikeKnownPath =
    s.startsWith("/uploads/") ||
    s.startsWith("uploads/") ||
    s.startsWith("/images/") ||
    s.startsWith("images/") ||
    s.startsWith("/static/") ||
    s.startsWith("static/") ||
    s.startsWith("/assets/") ||
    s.startsWith("assets/") ||
    s.includes(".") ||
    s.includes("?") ||
    s.includes("#");
  if (looksBase64 && !looksLikeKnownPath) {
    const b64 = toStandardBase64(compact);
    const mime = detectImageMimeFromBase64(b64);
    return `data:${mime};base64,${b64}`;
  }

  // Paths relativos (ej: /uploads/xxx.jpg o uploads/xxx.jpg)
  if (s.startsWith("/")) return `${BACKEND_BASE}${s}`;
  if (s.startsWith("./")) return `${BACKEND_BASE}/${s.slice(2)}`;
  if (
    s.startsWith("uploads/") ||
    s.startsWith("images/") ||
    s.includes("/uploads/")
  ) {
    return `${BACKEND_BASE}/${s.replace(/^\/+/, "")}`;
  }

  // Fallback: tratar como ruta relativa al backend
  return `${BACKEND_BASE}/${s.replace(/^\/+/, "")}`;
};

const uniqueNonEmpty = (values: Array<string | undefined | null>) =>
  Array.from(new Set(values.map((v) => (v ?? "").trim()).filter(Boolean)));

const extractPhotoUrls = (rawFotos: any): string[] => {
  const list = Array.isArray(rawFotos) ? rawFotos : [];
  const normalized = list
    .map((f: any) => f?.url_foto ?? f?.url ?? f)
    .map(normalizeImageSrc)
    .filter(Boolean);
  return uniqueNonEmpty(normalized);
};

const mapFromApi = (item: ApiAccommodation): Accommodation => {
  const description = item.descripcion?.trim() ?? "Experiencia BKNG-HUB";
  const uniquePhotos = extractPhotoUrls(item.fotos);
  const normalizedImage = uniquePhotos[0] ?? "";

  return {
    id: item.id_alojamiento,
    name: item.nombre || `Alojamiento ${item.id_alojamiento}`,
    destination: item.destino || "Destino por definir",
    provider: `Socio ${item.id_socio}`,
    summary: buildSummary(description),
    description,
    pricePerNight: item.precio_noche || 0,
    rating: 4.55,
    capacity: item.capacidad,
    image: normalizedImage,
    photos: uniquePhotos,
    features: [
      `Estado: ${item.estado || "pendiente"}`,
      `Capacidad: ${item.capacidad} pax`,
      `ID socio ${item.id_socio}`,
    ],
    bookings: [],
    reviews: [],
  };
};

// Datos de ejemplo para fallback cuando la API no responde
const sampleAccommodations: Accommodation[] = [
  {
    id: 1,
    name: "Finca Lago Azul",
    destination: "Lago de Atitlán",
    provider: "Socio 2",
    summary: "Casa amplia frente al lago, 4 habitaciones, piscina.",
    description: "Hermosa finca con vista al lago, ideal para familias.",
    pricePerNight: 150,
    rating: 4.6,
    capacity: 6,
    image: "", // puede rellenarse con una imagen de dataURL si se desea
    photos: [],
    features: ["Estado: ACTIVO", "Capacidad: 6 pax", "ID socio 2"],
    bookings: [],
    reviews: [],
  },
  {
    id: 2,
    name: "Cabaña Bosque Verde",
    destination: "Antigua",
    provider: "Socio 3",
    summary: "Cabaña acogedora en bosque privado.",
    description: "Perfecta para parejas que buscan tranquilidad.",
    pricePerNight: 80,
    rating: 4.3,
    capacity: 4,
    image: "",
    photos: [],
    features: ["Estado: ACTIVO", "Capacidad: 4 pax", "ID socio 3"],
    bookings: [],
    reviews: [],
  },
];

const AlojamientoClientes: React.FC = () => {
  const [search] = useState("");
  const [selectedDestination, setSelectedDestination] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("");
  const [minCapacity, setMinCapacity] = useState<number | "">("");
  const [sortKey, setSortKey] = useState("price:asc");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reserveQuantity, setReserveQuantity] = useState<number>(1);
  const [selectedAccommodation, setSelectedAccommodation] =
    useState<Accommodation | null>(null);
  const [carouselImages, setCarouselImages] = useState<string[]>([]);
  const [carouselIndex, setCarouselIndex] = useState<number>(0);
  const [reservationStatus, setReservationStatus] = useState<string | null>(
    null
  );
  const [accommodations, setAccommodations] = useState<Accommodation[]>([]);
  const [loadingAccommodations, setLoadingAccommodations] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [photosCache, setPhotosCache] = useState<Record<number, string[]>>({});
  const [detailsCache, setDetailsCache] = useState<
    Record<
      number,
      {
        nombre_socio?: string;
        promedio_calificacion?: number;
        total_resenas?: number;
      }
    >
  >({});
  const [, setLoadingDetailId] = useState<number | null>(null);
  const [reviewsCache, setReviewsCache] = useState<Record<number, Review[]>>(
    {}
  );
  const [newReviewRating, setNewReviewRating] = useState<number>(5);
  const [newReviewComment, setNewReviewComment] = useState<string>("");
  const [suggestedFlights, setSuggestedFlights] = useState<
    Record<number, FlightSuggestion[]>
  >({});
  const [selectedFlightToReserve, setSelectedFlightToReserve] = useState<
    number | null
  >(null);
  const [showConfirmReserveModal, setShowConfirmReserveModal] = useState(false);

  // Cuando el modal está abierto, bloquear el scroll del body
  useEffect(() => {
    const prev = document.body.style.overflow;
    if (selectedAccommodation) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = prev;
    }
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedAccommodation]);

  const normalizedQuery = search.trim().toLowerCase();
  const availableDestinations = useMemo(
    () =>
      Array.from(
        new Set(
          accommodations.map(
            (accommodation: Accommodation) => accommodation.destination
          )
        )
      ),
    [accommodations]
  );
  const availableProviders = useMemo(
    () =>
      Array.from(
        new Set(
          accommodations.map(
            (accommodation: Accommodation) => accommodation.provider
          )
        )
      ),
    [accommodations]
  );

  const filteredAccommodations = useMemo(() => {
    return accommodations
      .filter((accommodation) => {
        const matchesSearch = normalizedQuery
          ? [
              accommodation.name,
              accommodation.destination,
              accommodation.provider,
            ]
              .join(" ")
              .toLowerCase()
              .includes(normalizedQuery)
          : true;
        const matchesDestination = selectedDestination
          ? accommodation.destination === selectedDestination
          : true;
        const matchesProvider = selectedProvider
          ? accommodation.provider === selectedProvider
          : true;
        const matchesCapacity =
          minCapacity === ""
            ? true
            : accommodation.capacity >= Number(minCapacity);

        return (
          matchesSearch &&
          matchesDestination &&
          matchesProvider &&
          matchesCapacity
        );
      })
      .sort((a, b) => {
        switch (sortKey) {
          case "price:desc":
            return b.pricePerNight - a.pricePerNight;
          case "price:asc":
            return a.pricePerNight - b.pricePerNight;
          case "capacity:desc":
            return b.capacity - a.capacity;
          case "capacity:asc":
            return a.capacity - b.capacity;
          case "rating:desc":
            return b.rating - a.rating;
          case "rating:asc":
            return a.rating - b.rating;
          case "name:asc":
            return a.name.localeCompare(b.name);
          case "name:desc":
            return b.name.localeCompare(a.name);
          default:
            return a.pricePerNight - b.pricePerNight;
        }
      });
  }, [
    normalizedQuery,
    selectedDestination,
    selectedProvider,
    sortKey,
    minCapacity,
  ]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const loadAlojamientos = async (signal?: AbortSignal) => {
      try {
        const url = `${BACKEND_BASE}/socio/alojamientos/verTodos`;
        console.log("[ALOJ] Fetching:", url);
        const response = await fetch(url, { signal });
        console.log("[ALOJ] Response status:", response.status);
        const text = await response.text();
        console.log("[ALOJ] Body preview:", text.slice(0, 300));
        const contentType = response.headers.get("content-type") ?? "";
        if (!contentType.includes("application/json")) {
          const msg = `Respuesta inesperada desde el backend (no JSON). status=${
            response.status
          } bodyPreview=${text.slice(0, 240)}`;
          console.error("[ALOJ]", msg);
          throw new Error(msg);
        }
        const payload = JSON.parse(text);
        if (!payload.success) {
          const msg =
            payload.message || "No se pudieron cargar los alojamientos";
          console.error("[ALOJ] payload.success=false", payload);
          throw new Error(msg);
        }
        const rawList: ApiAccommodation[] = Array.isArray(payload.data)
          ? payload.data
          : [];
        const visibleRaw = rawList.filter(
          (item) => String(item?.estado ?? "").toUpperCase() !== "OCULTO"
        );
        const mapped = visibleRaw.map(mapFromApi);
        if (!cancelled) {
          setAccommodations(mapped);
          setFetchError(
            mapped.length === 0 ? "No se encontraron alojamientos" : null
          );
          // Prefetch detalles (nombre_socio, promedio_calificacion, total_resenas)
          mapped.forEach(async (item) => {
            try {
              const resp = await fetch(
                `${BACKEND_BASE}/cliente/alojamientos/${item.id}/detalle`
              );
              const txt2 = await resp.text();
              const pl = JSON.parse(txt2);
              if (pl && pl.success && pl.data) {
                const d = pl.data.alojamiento ?? pl.data;
                const detailPhotos = extractPhotoUrls(d?.fotos);
                if (detailPhotos.length > 0) {
                  setPhotosCache((p) => ({ ...p, [item.id]: detailPhotos }));
                }
                setDetailsCache((p) => ({
                  ...p,
                  [item.id]: {
                    nombre_socio: d?.nombre_socio || undefined,
                    promedio_calificacion:
                      typeof d?.promedio_calificacion === "number"
                        ? d.promedio_calificacion
                        : Number(d?.promedio_calificacion) || 0,
                    total_resenas:
                      typeof d?.total_resenas === "number"
                        ? d.total_resenas
                        : Number(d?.total_resenas) || 0,
                  },
                }));
                // Actualizar provider, destino y features en la lista principal para mostrar nombre del socio y destino exacto
                setAccommodations((prev) =>
                  prev.map((accommodationItem: Accommodation) =>
                    accommodationItem.id === item.id
                      ? {
                          ...accommodationItem,
                          provider:
                            d?.nombre_socio ?? accommodationItem.provider,
                          destination: (
                            d?.destino ?? accommodationItem.destination
                          )
                            ?.toString()
                            .trim(),
                          features: accommodationItem.features.map((f) =>
                            String(f).toLowerCase().includes("id socio")
                              ? `Nombre socio: ${d?.nombre_socio ?? ""}`
                              : f
                          ),
                        }
                      : accommodationItem
                  )
                );
              }
            } catch (e) {
              // ignorar errores de detalle para no bloquear la lista
            }
          });
        }
      } catch (error) {
        const isAbort = (error as any)?.name === "AbortError";
        if (isAbort) {
          console.log("[ALOJ] Fetch aborted by signal; ignoring.");
        } else {
          console.error("[ALOJ] load error:", error);
        }
        if (!cancelled) {
          if (!isAbort) {
            setFetchError(
              error instanceof Error ? error.message : "Error desconocido"
            );
          } else {
            setFetchError(null);
          }
        }
      } finally {
        if (!cancelled) {
          setLoadingAccommodations(false);
        }
      }
    };

    // primera carga
    loadAlojamientos(controller.signal);

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  // Sincronizar carrusel cuando se abre el modal o llegan fotos por caché
  useEffect(() => {
    if (!selectedAccommodation) return;
    const id = selectedAccommodation.id;
    const merged = uniqueNonEmpty([
      ...(Array.isArray(selectedAccommodation.photos)
        ? selectedAccommodation.photos
        : []),
      selectedAccommodation.image,
      ...(photosCache[id] ?? []),
    ]);
    setCarouselImages(merged);
    setCarouselIndex((prev) => (prev >= 0 && prev < merged.length ? prev : 0));
  }, [selectedAccommodation, photosCache]);

  const nights = useMemo(() => {
    if (!startDate || !endDate) return 0;
    return nightsBetween(startDate, endDate);
  }, [startDate, endDate]);

  const validRange = useMemo(() => {
    if (!startDate || !endDate) return false;
    const start = new Date(startDate);
    const end = new Date(endDate);
    return end.getTime() > start.getTime();
  }, [startDate, endDate]);

  const handleReserve = async () => {
    if (!selectedAccommodation || !validRange) return;
    const conflict = checkOverlap(
      new Date(startDate),
      new Date(endDate),
      selectedAccommodation.bookings
    );
    if (conflict) {
      setReservationStatus(
        `Ya existe una reserva en esas fechas para ${selectedAccommodation.name}`
      );
      return;
    }

    const user = getUserFromToken();
    if (!user?.id) {
      setReservationStatus("Debes iniciar sesión para agregar al carrito");
      return;
    }

    try {
      // Usar endpoint especializado que puede recibir id_vuelo opcional
      const payload: any = {
        id_cliente: Number(user.id),
        id_alojamiento: selectedAccommodation.id,
        fecha_inicio: startDate,
        fecha_fin: endDate,
      };
      if (selectedFlightToReserve && selectedFlightToReserve > 0) {
        payload.id_vuelo = Number(selectedFlightToReserve);
      }

      const resp = await fetch(
        `${BACKEND_BASE}/cliente/carrito/agregar-alojamiento`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        throw new Error(data?.message || "Error agregando al carrito");
      }

      setReservationStatus(
        `Agregado al carrito: ${selectedAccommodation.name} (${nights} noches)` +
          (payload.id_vuelo ? ` + vuelo seleccionado` : "")
      );
      setTimeout(() => setReservationStatus(null), 4200);
    } catch (err: any) {
      setReservationStatus(err?.message || "Error al agregar al carrito");
    }
  };

  const currentTotal = selectedAccommodation
    ? selectedAccommodation.pricePerNight * nights
    : 0;

  const flightsForSelectedAccommodation = selectedAccommodation
    ? suggestedFlights[selectedAccommodation.id] ?? []
    : [];
  const topFlightSuggestions = flightsForSelectedAccommodation.slice(0, 3);
  const extraFlightsCount = Math.max(
    0,
    flightsForSelectedAccommodation.length - topFlightSuggestions.length
  );
  const flightsLink = selectedAccommodation
    ? `/vuelos_clientes?dest=${encodeURIComponent(
        selectedAccommodation.destination
      )}`
    : "/vuelos_clientes";

  // Cargar reseñas y vuelos sugeridos cuando se abre el modal
  useEffect(() => {
    if (!selectedAccommodation) return;
    const id = selectedAccommodation.id;

    (async () => {
      try {
        if (!reviewsCache[id]) {
          const resp = await fetch(
            `${BACKEND_BASE}/cliente/resenas/alojamiento/${id}`
          );
          const txt = await resp.text();
          const pl = JSON.parse(txt);
          // soportar distintas formas: pl.data (array), pl.data.resenas, pl.resenas
          const rawList: any[] = Array.isArray(pl?.data)
            ? pl.data
            : Array.isArray(pl?.data?.resenas)
            ? pl.data.resenas
            : Array.isArray(pl?.resenas)
            ? pl.resenas
            : [];
          if (rawList.length > 0) {
            const mapped: Review[] = rawList.map((it: any) => {
              // Extraer nombre desde `it.cliente` si existe (string u objeto)
              let author = "Cliente";
              if (it.cliente) {
                if (typeof it.cliente === "string") {
                  author = it.cliente.trim() || "Cliente";
                } else if (typeof it.cliente === "object") {
                  author = String(
                    it.cliente.nombre ||
                      it.cliente.nombre_completo ||
                      it.cliente.email ||
                      "Cliente"
                  );
                }
              } else if (it.autor || it.autor_nombre) {
                author = String(it.autor ?? it.autor_nombre ?? "Cliente");
              }
              const _rawResp = it.respuesta ?? it.respuesta_detalle ?? null;
              const respuesta = (() => {
                if (
                  !_rawResp &&
                  (it.socio_nombre || it.texto || it.nombre_socio || it.text)
                ) {
                  return {
                    socio_nombre:
                      it.socio_nombre ??
                      it.nombre_socio ??
                      detailsCache[id]?.nombre_socio ??
                      "",
                    texto: it.texto ?? it.text ?? "",
                  };
                }
                const cand = Array.isArray(_rawResp) ? _rawResp[0] : _rawResp;
                if (!cand) return undefined;
                const socioName =
                  cand.socio_nombre ??
                  cand.nombre_socio ??
                  cand.socio ??
                  cand.nombre ??
                  detailsCache[id]?.nombre_socio ??
                  "";
                const textoVal =
                  extractRespuestaTexto(cand) ||
                  cand.texto ||
                  cand.text ||
                  cand.respuesta ||
                  "";
                return {
                  socio_nombre: socioName,
                  texto: textoVal,
                } as { socio_nombre?: string; texto?: string };
              })();
              return {
                id: Number(it.id_resena ?? it.id ?? 0),
                author: String(author),
                role: "Cliente",
                rating: Number(it.calificacion ?? it.rating ?? 0) || 0,
                comment: it.comentario ?? it.comment ?? "",
                date: it.fecha ? formatDateFull(String(it.fecha)) : "",
                response: respuesta,
              };
            });
            setReviewsCache((p) => ({ ...p, [id]: mapped }));
          }
        }
      } catch (e) {
        // ignore
      }

      try {
        if (!suggestedFlights[id]) {
          const r2 = await fetch(`${BACKEND_BASE}/obtener_vuelos`);
          console.log(
            "[ALOJ] Fetching vuelos:",
            `${BACKEND_BASE}/obtener_vuelos`
          );
          console.log("[ALOJ] Response status:", r2.status);
          const txt2 = await r2.text();
          let pl2: any = null;
          try {
            pl2 = JSON.parse(txt2);
          } catch (err) {
            console.error(
              "[ALOJ] Failed to parse obtener_vuelos response",
              err,
              txt2
            );
            pl2 = txt2;
          }
          console.log("[ALOJ] Body preview:", pl2);
          const destNormalized = normalizeText(
            selectedAccommodation.destination
          );
          let flightsToStore: FlightSuggestion[] = [];

          // soporte para distintos formatos: array directo o { data: [...] }
          let flightArray: ApiFlight[] = [];
          if (Array.isArray(pl2)) flightArray = pl2 as ApiFlight[];
          else if (pl2 && Array.isArray(pl2.data))
            flightArray = pl2.data as ApiFlight[];
          else flightArray = [];

          console.log("[ALOJ] vuelos raw count:", flightArray.length);

          if (flightArray.length > 0) {
            const filtered = flightArray.filter((flight: ApiFlight) => {
              const candidate = normalizeText(
                (flight.destino ??
                  flight.destination ??
                  flight.to ??
                  flight.arrival) as any
              );
              return destNormalized
                ? candidate === destNormalized
                : Boolean(candidate);
            });

            console.log(
              "[ALOJ] vuelos filtered count:",
              filtered.length,
              "destNormalized:",
              destNormalized
            );
            console.log(
              "[ALOJ] filtered sample:",
              filtered.slice(0, 10).map((f) => ({
                id: f.id_vuelo,
                destino: f.destino ?? f.destination,
              }))
            );

            const prioritized: FlightSuggestion[] = filtered
              .map((flight: ApiFlight) => ({
                ...flight,
                rating: generateFlightRating(),
              }))
              .sort(
                (a: FlightSuggestion, b: FlightSuggestion) =>
                  b.rating - a.rating
              );
            flightsToStore = prioritized;
          }

          setSuggestedFlights((p) => ({ ...p, [id]: flightsToStore }));
        }
      } catch (e) {
        setSuggestedFlights((p) => ({ ...p, [id]: [] }));
      }
    })();
  }, [selectedAccommodation]);

  const submitReview = async (id: number) => {
    const user = getUserFromToken();
    if (!user?.id) {
      alert("Debes iniciar sesión para enviar una reseña");
      return;
    }
    try {
      const payload = {
        id_cliente: Number(user.id),
        tipo: "ALOJAMIENTO",
        id_referenciado: id,
        calificacion: Number(newReviewRating),
        comentario: newReviewComment,
      };
      const res = await fetch(`${BACKEND_BASE}/cliente/resena/crear`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!res.ok || !j?.success) throw new Error(j?.message || "Error");
      // recargar reseñas
      const resp = await fetch(
        `${BACKEND_BASE}/cliente/resenas/alojamiento/${id}`
      );
      const txt = await resp.text();
      const pl = JSON.parse(txt);
      if (pl && pl.success) {
        const rawList: any[] = Array.isArray(pl?.data)
          ? pl.data
          : Array.isArray(pl?.data?.resenas)
          ? pl.data.resenas
          : Array.isArray(pl?.resenas)
          ? pl.resenas
          : [];
        if (rawList.length > 0) {
          const mapped: Review[] = rawList.map((it: any) => {
            // Extraer nombre desde `it.cliente` si existe (string u objeto)
            let author = "Cliente";
            if (it.cliente) {
              if (typeof it.cliente === "string") {
                author = it.cliente.trim() || "Cliente";
              } else if (typeof it.cliente === "object") {
                author = String(
                  it.cliente.nombre ||
                    it.cliente.nombre_completo ||
                    it.cliente.email ||
                    "Cliente"
                );
              }
            } else if (it.autor || it.autor_nombre) {
              author = String(it.autor ?? it.autor_nombre ?? "Cliente");
            }
            const _rawResp2 = it.respuesta ?? it.respuesta_detalle ?? null;
            const respuesta = (() => {
              if (
                !_rawResp2 &&
                (it.socio_nombre || it.texto || it.nombre_socio || it.text)
              ) {
                return {
                  socio_nombre:
                    it.socio_nombre ??
                    it.nombre_socio ??
                    detailsCache[id]?.nombre_socio ??
                    "",
                  texto: it.texto ?? it.text ?? "",
                };
              }
              const cand = Array.isArray(_rawResp2) ? _rawResp2[0] : _rawResp2;
              if (!cand) return undefined;
              const socioName =
                cand.socio_nombre ??
                cand.nombre_socio ??
                cand.socio ??
                cand.nombre ??
                detailsCache[id]?.nombre_socio ??
                "";
              const textoVal =
                extractRespuestaTexto(cand) ||
                cand.texto ||
                cand.text ||
                cand.respuesta ||
                "";
              return {
                socio_nombre: socioName,
                texto: textoVal,
              } as { socio_nombre?: string; texto?: string };
            })();
            return {
              id: Number(it.id_resena ?? it.id ?? 0),
              author: String(author),
              role: "Cliente",
              rating: Number(it.calificacion ?? it.rating ?? 0) || 0,
              comment: it.comentario ?? it.comment ?? "",
              date: it.fecha ? formatDateFull(String(it.fecha)) : "",
              response: respuesta,
            };
          });
          setReviewsCache((p) => ({ ...p, [id]: mapped }));
        }
      }
      setNewReviewComment("");
      setNewReviewRating(5);
      alert("Reseña enviada");
    } catch (err: any) {
      alert(err?.message || "Error enviando reseña");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-12">
        <section className="rounded-3xl bg-white/5 p-8 shadow-2xl backdrop-blur-lg">
          <p className="text-sm uppercase tracking-[0.3em] text-amber-200">
            Club Alojamiento
          </p>
          <h1 className="mt-2 text-4xl font-semibold leading-tight text-white">
            Diseña tu estadía, filtra destinos y reserva con 24 horas de
            anticipación.
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-slate-100/80">
            Cada socio recibe recomendaciones con experiencias verificadas,
            filtros intuitivos y una vista previa clara del total antes de
            confirmar.
          </p>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                className="rounded-2xl border border-white/20 bg-slate-900 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                value={selectedDestination}
                onChange={(event) => setSelectedDestination(event.target.value)}
              >
                <option value="">Todos los destinos</option>
                {availableDestinations.map((destination) => (
                  <option key={destination} value={destination}>
                    {destination}
                  </option>
                ))}
              </select>
              <select
                className="rounded-2xl border border-white/20 bg-slate-900 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                value={selectedProvider}
                onChange={(event) => setSelectedProvider(event.target.value)}
              >
                <option value="">Todos los socios</option>
                {availableProviders.map((provider) => (
                  <option key={provider} value={provider}>
                    {provider}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col gap-1">
              <label className="text-xs uppercase tracking-[0.4em] text-slate-200">
                Ordenar por
              </label>
              <select
                value={sortKey}
                onChange={(event) => setSortKey(event.target.value)}
                className="rounded-2xl border border-white/20 bg-slate-900 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs uppercase tracking-[0.4em] text-slate-200">
                Capacidad mínima
              </label>
              <input
                type="number"
                min={1}
                value={minCapacity === "" ? "" : String(minCapacity)}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "") setMinCapacity("");
                  else setMinCapacity(Math.max(0, Number(v)));
                }}
                placeholder="Todas"
                className="rounded-2xl border border-white/20 bg-slate-900 px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs uppercase tracking-[0.4em] text-slate-200">
                Fecha inicio
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-2xl border border-white/20 bg-slate-900 px-4 py-3 text-sm text-white"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs uppercase tracking-[0.4em] text-slate-200">
                Fecha fin
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-2xl border border-white/20 bg-slate-900 px-4 py-3 text-sm text-white"
              />
            </div>
            <div className="flex flex-col gap-2 rounded-2xl border border-amber-400/60 bg-slate-900/60 p-4">
              <p className="text-xs uppercase tracking-[0.4em] text-amber-200">
                Resumen
              </p>
              <p className="text-2xl font-semibold text-white">
                {filteredAccommodations.length} alojamientos listos
              </p>
              <p className="text-sm text-slate-200">
                {validRange
                  ? `${nights} noche(s) entre ${formatDate(
                      startDate
                    )} y ${formatDate(endDate)}`
                  : "Selecciona fechas para ver totales"}
              </p>
            </div>
          </div>
        </section>
        {loadingAccommodations && (
          <div className="mx-auto w-full max-w-6xl rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-sm text-slate-200 shadow-xl">
            <p>Cargando alojamientos disponibles...</p>
          </div>
        )}
        {fetchError && (
          <div className="mx-auto w-full max-w-6xl rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100 shadow-xl">
            <p>{fetchError}</p>
          </div>
        )}

        {/* Si no hay alojamientos después de cargar, ofrecemos reintento y fallback de ejemplo */}
        {!loadingAccommodations && accommodations.length === 0 && (
          <div className="mx-auto w-full max-w-6xl rounded-2xl border border-white/10 bg-slate-800/60 p-4 text-sm text-slate-200 shadow-xl flex gap-3 items-center">
            <p className="flex-1">No hay alojamientos para mostrar.</p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setAccommodations(sampleAccommodations);
                  setFetchError(null);
                }}
              >
                Mostrar alojamientos de ejemplo
              </Button>
              <Button
                variant="primary"
                onClick={async () => {
                  setLoadingAccommodations(true);
                  setFetchError(null);
                  try {
                    const resp = await fetch(
                      `${BACKEND_BASE}/socio/alojamientos/verTodos`
                    );
                    const txt = await resp.text();
                    try {
                      const payload = JSON.parse(txt);
                      const rawList: ApiAccommodation[] = Array.isArray(
                        payload.data
                      )
                        ? payload.data
                        : [];
                      const visibleRaw = rawList.filter(
                        (item) =>
                          String(item?.estado ?? "").toUpperCase() !== "OCULTO"
                      );
                      setAccommodations(visibleRaw.map(mapFromApi));
                      setFetchError(
                        visibleRaw.length === 0
                          ? "No se encontraron alojamientos"
                          : null
                      );
                    } catch (e) {
                      setFetchError(
                        `Respuesta no válida: ${txt.slice(0, 120)}`
                      );
                    }
                  } catch (e: any) {
                    setFetchError(e?.message ?? "Error al reintentar");
                  } finally {
                    setLoadingAccommodations(false);
                  }
                }}
              >
                Reintentar carga
              </Button>
            </div>
          </div>
        )}

        <section className="grid gap-6 lg:grid-cols-2">
          {filteredAccommodations.map((accommodation) => {
            const isUnavailable = validRange
              ? checkOverlap(
                  new Date(startDate),
                  new Date(endDate),
                  accommodation.bookings
                )
              : false;
            return (
              <article
                key={accommodation.id}
                onClick={async () => {
                  setSelectedAccommodation(accommodation);
                  const id = accommodation.id;

                  // Cargar carrusel de inmediato con lo que ya tenemos
                  try {
                    const merged = uniqueNonEmpty([
                      ...(Array.isArray(accommodation.photos)
                        ? accommodation.photos
                        : []),
                      accommodation.image,
                      ...(photosCache[id] ?? []),
                    ]);
                    setCarouselImages(merged);
                    setCarouselIndex(0);
                  } catch (err) {
                    setCarouselImages([]);
                    setCarouselIndex(0);
                  }

                  // Si ya tenemos detalles y fotos cacheadas, no re-consultar
                  if (detailsCache[id] && (photosCache[id]?.length ?? 0) > 0) {
                    return;
                  }

                  try {
                    setLoadingDetailId(id);
                    const resp = await fetch(
                      `${BACKEND_BASE}/cliente/alojamientos/${id}/detalle`
                    );
                    const txt = await resp.text();
                    const payload = JSON.parse(txt);
                    if (payload && payload.success && payload.data) {
                      const d = payload.data.alojamiento ?? payload.data;
                      const detailPhotos = extractPhotoUrls(d?.fotos);
                      if (detailPhotos.length > 0) {
                        setPhotosCache((p) => ({ ...p, [id]: detailPhotos }));
                      }
                      setDetailsCache((p) => ({
                        ...p,
                        [id]: {
                          nombre_socio: d?.nombre_socio || undefined,
                          promedio_calificacion:
                            typeof d?.promedio_calificacion === "number"
                              ? d.promedio_calificacion
                              : Number(d?.promedio_calificacion) || 0,
                          total_resenas:
                            typeof d?.total_resenas === "number"
                              ? d.total_resenas
                              : Number(d?.total_resenas) || 0,
                        },
                      }));
                      // si el detalle incluye reseñas, mapearlas y guardarlas
                      const rawRes =
                        d?.resenas ?? d?.reseñas ?? (d?.resenas || null);
                      if (Array.isArray(rawRes)) {
                        const mapped: Review[] = rawRes.map((it: any) => {
                          // Extraer nombre desde `it.cliente` si existe (string u objeto)
                          let author = "Cliente";
                          if (it.cliente) {
                            if (typeof it.cliente === "string") {
                              author = it.cliente.trim() || "Cliente";
                            } else if (typeof it.cliente === "object") {
                              author = String(
                                it.cliente.nombre ||
                                  it.cliente.nombre_completo ||
                                  it.cliente.email ||
                                  "Cliente"
                              );
                            }
                          } else if (it.autor || it.autor_nombre) {
                            author = String(
                              it.autor ?? it.autor_nombre ?? "Cliente"
                            );
                          }
                          const _rawResp3 =
                            it.respuesta ?? it.respuesta_detalle ?? null;
                          const respuesta = (() => {
                            if (
                              !_rawResp3 &&
                              (it.socio_nombre ||
                                it.texto ||
                                it.nombre_socio ||
                                it.text)
                            ) {
                              return {
                                socio_nombre:
                                  it.socio_nombre ?? it.nombre_socio ?? "",
                                texto: it.texto ?? it.text ?? "",
                              };
                            }
                            const cand = Array.isArray(_rawResp3)
                              ? _rawResp3[0]
                              : _rawResp3;
                            if (!cand) return undefined;
                            return {
                              socio_nombre:
                                cand.socio_nombre ??
                                cand.nombre_socio ??
                                cand.socio ??
                                cand.nombre ??
                                "",
                              texto:
                                extractRespuestaTexto(cand) ||
                                cand.texto ||
                                cand.text ||
                                cand.respuesta ||
                                "",
                            } as { socio_nombre?: string; texto?: string };
                          })();
                          return {
                            id: Number(it.id_resena ?? it.id ?? 0),
                            author: String(author),
                            role: "Cliente",
                            rating:
                              Number(it.calificacion ?? it.rating ?? 0) || 0,
                            comment: it.comentario ?? it.comment ?? "",
                            date: it.fecha
                              ? formatDateFull(String(it.fecha))
                              : "",
                            response: respuesta,
                          };
                        });
                        setReviewsCache((p) => ({ ...p, [id]: mapped }));
                      }
                      // También actualizamos la lista principal para reemplazar el ID por el nombre del socio y sincronizar destino
                      setAccommodations((prev) =>
                        prev.map((accommodationItem: Accommodation) =>
                          accommodationItem.id === id
                            ? {
                                ...accommodationItem,
                                provider:
                                  d?.nombre_socio ?? accommodationItem.provider,
                                destination: (
                                  d?.destino ?? accommodationItem.destination
                                )
                                  ?.toString()
                                  .trim(),
                                features: accommodationItem.features.map((f) =>
                                  String(f).toLowerCase().includes("id socio")
                                    ? `Nombre socio: ${d?.nombre_socio ?? ""}`
                                    : f
                                ),
                              }
                            : accommodationItem
                        )
                      );

                      // Refrescar carrusel con la mezcla lista + detalle
                      try {
                        const merged = uniqueNonEmpty([
                          ...(Array.isArray(accommodation.photos)
                            ? accommodation.photos
                            : []),
                          accommodation.image,
                          ...detailPhotos,
                        ]);
                        setCarouselImages(merged);
                        setCarouselIndex(0);
                      } catch (err) {
                        // no bloquear la UI por errores de imágenes
                        setCarouselImages([]);
                        setCarouselIndex(0);
                      }
                    }
                  } catch (e) {
                    console.error("Error fetching detail:", e);
                  } finally {
                    setLoadingDetailId(null);
                  }
                }}
                className="group cursor-pointer rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl transition hover:border-amber-400/60 hover:bg-white/10"
              >
                <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
                  <img
                    src={accommodation.image || undefined}
                    alt={accommodation.name}
                    className="h-48 w-full rounded-2xl object-cover shadow-lg"
                  />
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs uppercase tracking-[0.4em] text-slate-300">
                        {accommodation.destination}
                      </p>
                      {(detailsCache[accommodation.id]?.promedio_calificacion ??
                        accommodation.rating ??
                        0) > 0 && (
                        <span className="rounded-full bg-amber-500/90 px-3 py-1 text-xs font-semibold text-slate-950">
                          {(
                            detailsCache[accommodation.id]
                              ?.promedio_calificacion ?? accommodation.rating
                          ).toFixed(2)}{" "}
                          ★
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="text-2xl font-semibold text-white">
                        {accommodation.name}
                      </h3>
                      <p className="text-sm text-slate-200">
                        {detailsCache[accommodation.id]?.nombre_socio ||
                          accommodation.provider}
                      </p>
                    </div>
                    <p className="text-sm text-slate-100/80">
                      {accommodation.summary}
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs text-slate-200">
                      {accommodation.features.map((feature) => (
                        <span
                          key={feature}
                          className="rounded-full border border-white/20 px-3 py-1 text-[11px] uppercase tracking-[0.2em]"
                        >
                          {feature}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-200">
                      <p>
                        Capacidad:{" "}
                        <span className="font-semibold text-white">
                          {accommodation.capacity}
                        </span>
                      </p>
                      <p>
                        Precio desde:
                        <span className="ml-1 text-lg font-semibold text-white">
                          Q{accommodation.pricePerNight}
                        </span>
                        <span className="text-xs text-slate-400"> / dia</span>
                      </p>
                    </div>
                    <p className="text-sm text-amber-300">
                      {validRange
                        ? isUnavailable
                          ? "Ya reservado en las fechas seleccionadas"
                          : `Disponible por ${nights} noche(s) → Q${
                              selectedAccommodation?.id === accommodation.id
                                ? currentTotal
                                : accommodation.pricePerNight * nights
                            }`
                        : "Selecciona fechas para estimar total"}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {selectedAccommodation && (
        <div className="fixed left-0 right-0 bottom-0 top-20 z-40 flex items-start justify-center bg-slate-950/80 p-4">
          <div className="relative w-full max-w-5xl max-h-[calc(100vh-5rem)] overflow-auto rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
            <button
              className="absolute right-5 top-4 rounded-full border border-white/20 px-3 py-1 text-sm text-slate-200 transition hover:bg-white/10"
              onClick={() => setSelectedAccommodation(null)}
            >
              Cerrar
            </button>
            <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
              <div>
                {/* Carousel: componente reutilizable */}
                <Carousel
                  images={
                    carouselImages && carouselImages.length > 0
                      ? carouselImages
                      : selectedAccommodation.image
                      ? [selectedAccommodation.image]
                      : []
                  }
                  index={carouselIndex}
                  onIndexChange={(v) => setCarouselIndex(v)}
                />
                <div className="mt-4 flex flex-wrap gap-3">
                  {selectedAccommodation.features.map((feature) => (
                    <span
                      key={feature}
                      className="rounded-full border border-white/20 px-3 py-1 text-xs uppercase tracking-[0.3em] text-slate-100"
                    >
                      {feature}
                    </span>
                  ))}
                </div>
                <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-200">
                  <p className="text-xs uppercase tracking-[0.4em] text-amber-200">
                    Reservas previas
                  </p>
                  <div className="mt-2 grid gap-2 text-xs text-slate-400">
                    {selectedAccommodation.bookings.map((booking) => (
                      <span key={`${booking.from}-${booking.to}`}>
                        {formatDate(booking.from)} - {formatDate(booking.to)}
                      </span>
                    ))}
                  </div>
                </div>
                {/* Vuelos sugeridos (movido aquí desde la columna derecha) */}
                <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-200">
                  <p className="text-xs uppercase tracking-[0.4em] text-amber-200">
                    Vuelos sugeridos
                  </p>
                  <p className="text-xs text-slate-500">
                    {flightsForSelectedAccommodation.length === 0
                      ? `Sin vuelos confirmados hacia ${selectedAccommodation.destination}`
                      : `Tres aerolíneas mejor calificadas para viajar a ${selectedAccommodation.destination}`}
                  </p>
                  <div className="mt-3 space-y-3">
                    {topFlightSuggestions.length === 0 && (
                      <p className="text-sm text-slate-400">
                        Actualiza la selección o prueba otro destino para ver
                        opciones.
                      </p>
                    )}
                    {topFlightSuggestions.map((flight, idx) => {
                      const origin =
                        flight.origen ??
                        flight.origin ??
                        flight.from ??
                        "Origen";
                      const destination =
                        flight.destino ??
                        flight.destination ??
                        flight.to ??
                        flight.arrival ??
                        "Destino";
                      const departureLabel = flight.fecha_salida
                        ? formatDateFull(flight.fecha_salida)
                        : "";
                      const arrivalLabel = flight.fecha_llegada
                        ? formatDateFull(flight.fecha_llegada)
                        : "";
                      return (
                        <div
                          key={`${flight.id_vuelo}-${idx}`}
                          className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200 shadow-inner"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="text-base font-semibold text-white">
                                {flight.aerolinea ??
                                  flight.airline ??
                                  flight.operador ??
                                  `Aerolinea ${flight.id_aerolinea ?? ""}`}
                              </p>
                              <p className="text-xs uppercase tracking-[0.3em] text-slate-300">
                                {origin} → {destination}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {departureLabel && `Salida: ${departureLabel}`}
                                {departureLabel && arrivalLabel && " · "}
                                {arrivalLabel && `Llegada: ${arrivalLabel}`}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {flight.estado ?? "Estado desconocido"}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-semibold text-white">
                                Q{flight.precio ?? flight.price ?? "-"}
                              </p>
                              <p className="text-amber-300 text-xs">
                                {(flight.rating ?? 0).toFixed(1)} ★
                              </p>
                              <p className="text-amber-200 text-[11px]">
                                {buildFlightStars(flight.rating ?? 0)}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-300">
                    <span>
                      {extraFlightsCount > 0
                        ? `${extraFlightsCount} vuelos adicionales disponibles`
                        : "Explora nuestra flota completa"}
                    </span>
                    <a className="text-amber-300" href={flightsLink}>
                      Ver todos los vuelos
                    </a>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.4em] text-slate-400">
                    {detailsCache[selectedAccommodation.id]?.nombre_socio ||
                      selectedAccommodation.provider}
                  </p>
                  <h2 className="text-3xl font-semibold text-white">
                    {selectedAccommodation.name}
                  </h2>
                  <p className="text-xl text-amber-300">
                    {selectedAccommodation.destination}
                  </p>
                </div>
                <p className="text-sm text-slate-200">
                  {selectedAccommodation.description}
                </p>
                <div className="grid gap-2">
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <span>Precio por dia</span>
                    <span className="text-lg font-semibold text-white">
                      Q{selectedAccommodation.pricePerNight}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <span>Capacidad</span>
                    <span className="text-white">
                      {selectedAccommodation.capacity} personas
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <span>Calificación promedio</span>
                    {(detailsCache[selectedAccommodation.id]
                      ?.promedio_calificacion ??
                      selectedAccommodation.rating ??
                      0) > 0 ? (
                      <span className="text-white">
                        {(
                          detailsCache[selectedAccommodation.id]
                            ?.promedio_calificacion ??
                          selectedAccommodation.rating
                        ).toFixed(2)}{" "}
                        ★
                      </span>
                    ) : (
                      <span className="text-slate-400">Sin calificaciones</span>
                    )}
                  </div>
                </div>
                <div className="mt-2 text-sm text-slate-300">
                  <span>Total reseñas: </span>
                  <span className="font-semibold text-white">
                    {detailsCache[selectedAccommodation.id]?.total_resenas ?? 0}
                  </span>
                </div>
                <div className="space-y-2 rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                  <div className="flex items-center justify-between text-sm text-slate-400">
                    <span>Fechas</span>
                    <span>
                      {validRange
                        ? `${formatDate(startDate)} → ${formatDate(endDate)}`
                        : "Selecciona fechas"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <span>Días</span>
                    <span>{nights || "d/a"}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm text-slate-300">
                    <span>Cantidad</span>
                    <Input
                      type="number"
                      min={1}
                      max={selectedAccommodation.capacity}
                      value={String(reserveQuantity)}
                      onChange={(e) => {
                        const v = Math.max(1, Number(e.target.value || 1));
                        setReserveQuantity(
                          Math.min(v, selectedAccommodation.capacity)
                        );
                      }}
                      className="w-28 text-right"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xl font-semibold text-white">
                    <span>Total estimado</span>
                    <span>
                      Q
                      {validRange
                        ? currentTotal
                        : selectedAccommodation.pricePerNight}
                    </span>
                  </div>
                  {/* Opcional: seleccionar vuelo sugerido a incluir en la reserva */}
                  <div className="mt-3 mb-2 rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-sm text-slate-200">
                    <p className="text-xs text-amber-200 uppercase tracking-[0.3em]">
                      Incluir vuelo
                    </p>
                    {topFlightSuggestions.length === 0 ? (
                      <p className="text-xs text-slate-400 mt-1">
                        No hay vuelos sugeridos para este destino
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        <label className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="reserve_flight"
                            checked={selectedFlightToReserve === null}
                            onChange={() => setSelectedFlightToReserve(null)}
                          />
                          <span className="text-xs text-slate-300">
                            No incluir vuelo
                          </span>
                        </label>
                        {topFlightSuggestions.map((f) => (
                          <label
                            key={f.id_vuelo}
                            className="flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-3">
                              <input
                                type="radio"
                                name="reserve_flight"
                                checked={
                                  selectedFlightToReserve === Number(f.id_vuelo)
                                }
                                onChange={() =>
                                  setSelectedFlightToReserve(Number(f.id_vuelo))
                                }
                              />
                              <div className="text-xs">
                                <div className="font-semibold text-white">
                                  {f.aerolinea ??
                                    f.airline ??
                                    `Aerolínea ${f.id_aerolinea ?? ""}`}
                                </div>
                                <div className="text-slate-400">
                                  {f.origen ?? f.origin ?? f.from ?? "Origen"} →{" "}
                                  {f.destino ??
                                    f.destination ??
                                    f.to ??
                                    "Destino"}
                                </div>
                              </div>
                            </div>
                            <div className="text-right text-xs">
                              <div className="font-semibold">
                                Q{f.precio ?? f.price ?? "-"}
                              </div>
                              <div className="text-amber-300">
                                {(f.rating ?? 0).toFixed(1)} ★
                              </div>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="primary"
                    className="w-full"
                    disabled={
                      !validRange ||
                      checkOverlap(
                        new Date(startDate),
                        new Date(endDate),
                        selectedAccommodation.bookings
                      )
                    }
                    onClick={() => setShowConfirmReserveModal(true)}
                  >
                    {checkOverlap(
                      new Date(startDate),
                      new Date(endDate),
                      selectedAccommodation.bookings
                    )
                      ? "Conflicto de fechas"
                      : "Reservar ahora"}
                  </Button>
                  {reservationStatus && (
                    <p className="text-sm text-amber-200">
                      {reservationStatus}
                    </p>
                  )}
                  <Modal
                    show={showConfirmReserveModal}
                    onClose={() => setShowConfirmReserveModal(false)}
                    title="Confirmar reserva"
                  >
                    <div className="space-y-4">
                      <p>
                        Confirmar reserva de{" "}
                        <strong>{selectedAccommodation.name}</strong>
                      </p>
                      <p>
                        Fechas: {startDate} → {endDate} ({nights} noche(s))
                      </p>
                      <p>
                        Total estimado: <strong>Q{currentTotal}</strong>
                      </p>
                      {selectedFlightToReserve ? (
                        <p className="text-sm text-slate-300">
                          Incluye vuelo asociado (ID {selectedFlightToReserve})
                        </p>
                      ) : null}
                      <div className="flex gap-3 justify-end">
                        <Button
                          variant="ghost"
                          onClick={() => setShowConfirmReserveModal(false)}
                        >
                          Cancelar
                        </Button>
                        <Button
                          variant="primary"
                          onClick={async () => {
                            await handleReserve();
                            setShowConfirmReserveModal(false);
                          }}
                        >
                          Confirmar
                        </Button>
                      </div>
                    </div>
                  </Modal>
                </div>
                <div className="space-y-3">
                  <p className="text-xs uppercase tracking-[0.4em] text-slate-400">
                    Reseñas recientes
                  </p>
                  <div className="space-y-3">
                    {(
                      reviewsCache[selectedAccommodation.id] ||
                      selectedAccommodation.reviews ||
                      []
                    )
                      .slice(0, 6)
                      .map((review: Review, idx: number) => (
                        <div
                          key={`${review.id || "r"}-${idx}`}
                          className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200"
                        >
                          <div className="flex items-center justify-between text-xs text-slate-400">
                            <span>{review.role}</span>
                            <span>{review.date}</span>
                          </div>
                          <p className="mt-1 font-semibold text-white">
                            {review.author}
                          </p>
                          <p className="text-amber-300">
                            {Number(review.rating).toFixed(1)} ★
                          </p>
                          <p className="mt-2 text-sm text-slate-100">
                            {review.comment}
                          </p>
                          {review.response && (
                            <div className="mt-3 rounded-lg border border-white/6 bg-slate-800/60 p-3 text-sm text-slate-200">
                              <div className="text-xs text-slate-400">
                                Respuesta del/la socio{" "}
                                {review.response.socio_nombre ||
                                  detailsCache[selectedAccommodation.id]
                                    ?.nombre_socio ||
                                  "Socio"}
                              </div>
                              <div className="mt-1 text-slate-100">
                                {review.response.texto || "(sin texto)"}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>

                  <div className="space-y-2 pt-2">
                    <p className="text-sm font-semibold">Escribe una reseña</p>
                    <div className="flex items-center gap-2">
                      {[5, 4, 3, 2, 1].map((s) => (
                        <button
                          key={s}
                          onClick={() => setNewReviewRating(s)}
                          className={`rounded-full px-3 py-1 text-sm font-medium ${
                            newReviewRating === s
                              ? "bg-amber-400 text-slate-900"
                              : "bg-white/5 text-white"
                          }`}
                        >
                          {s}★
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={newReviewComment}
                      onChange={(e) => setNewReviewComment(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white"
                      rows={3}
                      placeholder="Cuenta tu experiencia..."
                    />
                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        onClick={() => submitReview(selectedAccommodation.id)}
                      >
                        Enviar reseña
                      </Button>
                    </div>
                  </div>

                  {/* vuelos sugeridos moved to left column */}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AlojamientoClientes;
