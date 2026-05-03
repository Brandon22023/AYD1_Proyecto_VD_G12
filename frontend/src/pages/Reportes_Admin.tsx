import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowPathIcon,
  MagnifyingGlassIcon,
  InformationCircleIcon,
  ClipboardDocumentListIcon,
  ChartBarIcon,
} from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { useRef } from "react";

import { Pie, Bar , Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  LineElement,
  PointElement,
  Filler,
} from "chart.js";

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  LineElement,
  PointElement,
  Filler
);


const API_BASE = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

type LogRegistroVeto = {
  id_log: number;
  id_usuario: number;
  email: string;
  rol: string;
  accion: string;
  detalle: string;
  fecha_hora: string;
};

type UsuariosAceptadosRechazados = {
  rol: string;
  aceptados: number;
  rechazados: number;
};
type DestinosMasUtilizadosItem = { destino: string; total: number };




type ResumenReportesItem = {
  estado: string;
  cantidad: number;
};

type UsuarioGasto = {
  id_usuario: number;
  nombre: string;
  apellido: string;
  email: string;
  total_gastado: number;
  cantidad_compras: number;
};


type HistorialVueloItem = {
  id_vuelo: number;
  origen: string;
  destino: string;
  fecha_salida: string;
  fecha_llegada: string;
  precio: number;
  estado: string;
  nombre_aerolinea: string;
  cantidad_vendida: number;
  total_ventas: number;
  fecha_compra: string;
};



type HistorialAlojamientoItem = {
  id_alojamiento: number;
  nombre_alojamiento: string;
  destino: string;
  precio_noche: number;
  id_socio: number;
  nombre_socio: string;
  apellido_socio: string;
  cantidad_reservas: number;
  total_noches: number;
  total_ventas: number;
  fecha_compra: string;
};


type DestinoVisitadoItem = {
  destino: string;
  total_visitas: number;
  total_ventas: number;
  tipo_servicio: string; // "Alojamiento, Vuelo"
};



type UsoClientesResp = {
  success: boolean;
  total_clientes: number;
  solo_vuelos: number;
  solo_alojamiento: number;
  ambos: number;
};

type Tab =
  | "logs_registro_vetos"
  | "usuarios_aceptados_rechazados"
  | "destinos_mas_utilizados"
  | "ingresos_alojamiento_vuelo"
  | "resumen_reportes"
  | "usuarios_gastaron"
  | "historial_vuelos"
  | "historial_alojamientos"
  | "destinos_visitados"
  | "uso_clientes"
  | "otro2";


const ReportesAdmin: React.FC = () => {

    const pdfRef = useRef<HTMLDivElement>(null);

  const getReportTitle = (t: Tab) => {
  switch (t) {
    case "ingresos_alojamiento_vuelo":
      return "Ingresos (Alojamientos / Vuelos)";
    case "logs_registro_vetos":
      return "Historial de Logs de Registro y Vetos";
    case "usuarios_aceptados_rechazados":
      return "Grafica de Usuarios Aceptados y Rechazados";
    case "destinos_mas_utilizados":
      return "Grafica de Destinos Más Utilizados";
    case "resumen_reportes":
      return "Resumen de Reportes";
    case "usuarios_gastaron":
      return "Historial de Usuarios que Más Gastaron";
    case "historial_vuelos":
      return "Historial de vuelos";
    case "historial_alojamientos":
      return "Historial de alojamientos";
    case "destinos_visitados":
      return "Grafica de Destinos Mas Visitados";
    case "uso_clientes":
      return "Grafica de Uso de Clientes";
    default:
      return "Reporte";
  }
};

const descargarPDF = async () => {
      const user = getUserFromToken();
    
      // id del admin logueado (para filtrarlo)
      const idAdminRaw =
        (user as any)?.id ?? (user as any)?.id_admin ?? (user as any)?.id_usuario;

      const idAdmin = idAdminRaw != null ? Number(idAdminRaw) : null;
const correoAdminRaw =
  (user as any)?.email ??
  (user as any)?.correo ??
  (user as any)?.mail ??
  (user as any)?.username; // por si tu token usa username como correo

const correoAdmin = correoAdminRaw ? String(correoAdminRaw).trim() : null;
  const el = pdfRef.current;
  if (!el) return;

  // Esperar a que Chart.js termine de pintar
  await new Promise((r) => requestAnimationFrame(() => r(null)));

  const canvas = await html2canvas(el, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#062A3A",
    logging: false,
    scrollX: 0,
    scrollY: -window.scrollY,
  });

  const pdf = new jsPDF("p", "mm", "a4");
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  // ====== Tema (colores) ======
  const GREEN = "#18528C";
  const TEXT = "#111827";
  const MUTED = "#2274C7";
  const CARD_BORDER = "#113B64";

  // Márgenes y layout
  const margin = 12;
  const headerH = 26; // más alto para que el header se vea “pro”
  const footerH = 12;
  const contentW = pageW - margin * 2;

  // Área útil: debajo de header, arriba de footer
  const contentTop = margin + headerH;
  const contentBottom = pageH - margin - footerH;
  const contentH = contentBottom - contentTop;

  const reportTitle = getReportTitle(tab);
  const now = new Date();

  const fecha = now.toLocaleDateString("es-GT", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const hora = now.toLocaleTimeString("es-GT", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const fechaHora = `${fecha} ${hora}`;

  // Convertimos canvas a imagen
  // (nota: imgData no se pega directo, lo cortamos por páginas)
  const pxPerMm = canvas.width / contentW;
  const slicePxH = Math.floor(contentH * pxPerMm);
  const totalSlices = Math.ceil(canvas.height / slicePxH);

  // Canvas temporal para recortar por páginas
  const pageCanvas = document.createElement("canvas");
  pageCanvas.width = canvas.width;
  pageCanvas.height = slicePxH;
  const ctx = pageCanvas.getContext("2d");
  if (!ctx) return;

  // Helpers dibujo
  const drawHeader = (pageIndex: number) => {
    // Marca
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    pdf.setTextColor(GREEN);
    pdf.text("BKNKLH", margin, margin + 10);

    // Fecha derecha
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.setTextColor(MUTED);
    pdf.text(`Fecha: ${fecha}`, pageW - margin, margin + 10, { align: "right" });

    // Título
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(13);
    pdf.setTextColor(TEXT);
    pdf.text(reportTitle, margin, margin + 18);

    // Línea verde debajo del título
    pdf.setDrawColor(GREEN);
    pdf.setLineWidth(0.8);
    pdf.line(margin, margin + 21, pageW - margin, margin + 21);

   
    pdf.setFontSize(9);
    pdf.setTextColor(MUTED);
    pdf.text(`Generado por: ${correoAdmin ?? "—"}`, margin, margin + 25);

  };

  const drawFooter = (pageIndex: number) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(MUTED);

    pdf.text(`Página ${pageIndex + 1} de ${totalSlices}`, pageW - margin, pageH - margin, {
      align: "right",
    });

    pdf.text(`Sistema BKNKLH • Reporte automático`, pageW / 2, pageH - margin, {
      align: "center",
    });
  };

  const drawCard = () => {
    // Card para el contenido (bordecito y fondo blanco)
    pdf.setDrawColor(CARD_BORDER);
    pdf.setLineWidth(0.6);
    pdf.setFillColor(255, 255, 255);

    // roundedRect(x, y, w, h, rx, ry, style)
    // style: "S" stroke, "F" fill, "FD" fill+stroke
    (pdf as any).roundedRect(margin, contentTop, contentW, contentH, 3, 3, "FD");
  };

  for (let i = 0; i < totalSlices; i++) {
    if (i > 0) pdf.addPage();

    // Header + Card + Footer
    drawHeader(i);
    drawCard();
    drawFooter(i);

    // Recortar el slice
    ctx.clearRect(0, 0, pageCanvas.width, pageCanvas.height);
    ctx.drawImage(
      canvas,
      0,
      i * slicePxH,
      canvas.width,
      slicePxH,
      0,
      0,
      canvas.width,
      slicePxH
    );

    const sliceData = pageCanvas.toDataURL("image/png", 1.0);
    const sliceMmH = pageCanvas.height / pxPerMm;

    // Pegar imagen dentro del card con padding interno
    const innerPad = 6;
    const x = margin + innerPad;
    const y = contentTop + innerPad;
    const w = contentW - innerPad * 2;
    const h = Math.min(sliceMmH, contentH - innerPad * 2);

    pdf.addImage(sliceData, "PNG", x, y, w, h, undefined, "FAST");
  }

  const safeTitle = reportTitle.replace(/[^\w\s-]/g, "").replace(/\s+/g, "_");
  pdf.save(`BKNKLH_${safeTitle}_${now.toISOString().slice(0, 10)}.pdf`);
};

 
  const [tab, setTab] = useState<Tab>("logs_registro_vetos");

  // ===== Logs =====
  const [logs, setLogs] = useState<LogRegistroVeto[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [errorLogs, setErrorLogs] = useState<string | null>(null);

  // filtros logs
  const [q, setQ] = useState("");
  const [fRol, setFRol] = useState("TODOS");
  const [fAccion, setFAccion] = useState("TODOS");

  // ===== Stats =====
  const [stats, setStats] = useState<UsuariosAceptadosRechazados[]>([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [errorStats, setErrorStats] = useState<string | null>(null);


  const [destinos, setDestinos] = useState<DestinosMasUtilizadosItem[]>([]);
const [loadingDestinos, setLoadingDestinos] = useState(false);
const [errorDestinos, setErrorDestinos] = useState<string | null>(null);
// ===== Ingresos =====
type ModoCrono = "ALOJAMIENTOS" | "VUELOS" | "AMBOS";
const [modoCrono, setModoCrono] = useState<ModoCrono>("AMBOS");

const [loadingCrono, setLoadingCrono] = useState(false);
const [errorCrono, setErrorCrono] = useState<string | null>(null);
const [serieVuelos, setSerieVuelos] = useState<PuntoSerie[]>([]);
const [serieAlojamientos, setSerieAlojamientos] = useState<PuntoSerie[]>([]);

const totalVuelos = useMemo(() => (serieVuelos.at(-1)?.valor ?? 0), [serieVuelos]);
const totalAlojs = useMemo(() => (serieAlojamientos.at(-1)?.valor ?? 0), [serieAlojamientos]);
const totalGeneral2 = useMemo(() => totalVuelos + totalAlojs, [totalVuelos, totalAlojs]);

type PuntoSerie = { dia: string; valor: number };

const toDia = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  // YYYY-MM-DD
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const buildAcumulado = (items: { fecha_compra: string; total_ventas: number }[]) => {
  const map = new Map<string, number>();

  for (const it of items) {
    const dia = toDia(it.fecha_compra);
    const val = Number(it.total_ventas) || 0;
    if (dia === "—") continue;
    map.set(dia, (map.get(dia) || 0) + val);
  }

  const dias = Array.from(map.keys()).sort((a, b) => a.localeCompare(b));
  let acc = 0;

  const serie: PuntoSerie[] = dias.map((dia) => {
    acc += map.get(dia) || 0;
    return { dia, valor: acc };
  });

  return serie;
};

const cargarIngresosCronologicos = async () => {
  setLoadingCrono(true);
  setErrorCrono(null);

  try {
    // Traer ambos en paralelo
    const [rv, ra] = await Promise.all([
      fetch(`${API_BASE}/admin/reportes/historial-vuelos`, { headers: { Accept: "application/json" } }),
      fetch(`${API_BASE}/admin/reportes/historial-alojamientos`, { headers: { Accept: "application/json" } }),
    ]);

    const tv = await rv.text();
    const ta = await ra.text();

    const dv = tv ? JSON.parse(tv) : null;
    const da = ta ? JSON.parse(ta) : null;

    if (!rv.ok) throw new Error(dv?.message || `Error vuelos (${rv.status})`);
    if (!ra.ok) throw new Error(da?.message || `Error alojamientos (${ra.status})`);

    const vuelosArr = Array.isArray(dv?.vuelos) ? dv.vuelos : [];
    const alojArr = Array.isArray(da?.alojamientos) ? da.alojamientos : [];

    const serieVuelos = buildAcumulado(
      vuelosArr.map((x: any) => ({
        fecha_compra: x.fecha_compra,
        total_ventas: Number(x.total_ventas) || 0,
      }))
    );

    const serieAloj = buildAcumulado(
      alojArr.map((x: any) => ({
        fecha_compra: x.fecha_compra,
        total_ventas: Number(x.total_ventas) || 0,
      }))
    );

    // Guardamos en estados (abajo te los pongo)
    setSerieVuelos(serieVuelos);
    setSerieAlojamientos(serieAloj);
  } catch (e: any) {
    console.error(e);
    setErrorCrono(e?.message || "No se pudo cargar ingresos cronológicos.");
    setSerieVuelos([]);
    setSerieAlojamientos([]);
  } finally {
    setLoadingCrono(false);
  }
};

const serieAmbos = useMemo(() => {
  // unir por día, acumulado total = acumulado vuelos + acumulado aloj
  const mapV = new Map(serieVuelos.map((p) => [p.dia, p.valor]));
  const mapA = new Map(serieAlojamientos.map((p) => [p.dia, p.valor]));

  const dias = Array.from(new Set([...mapV.keys(), ...mapA.keys()])).sort((a, b) => a.localeCompare(b));

  return dias.map((dia) => ({
    dia,
    valor: (mapV.get(dia) || 0) + (mapA.get(dia) || 0),
  }));
}, [serieVuelos, serieAlojamientos]);

const lineData = useMemo(() => {
  const pick =
    modoCrono === "VUELOS"
      ? serieVuelos
      : modoCrono === "ALOJAMIENTOS"
      ? serieAlojamientos
      : serieAmbos;

  return {
    labels: pick.map((p) => p.dia),
    datasets: [
      {
        label:
          modoCrono === "VUELOS"
            ? "Ingresos acumulados (Vuelos)"
            : modoCrono === "ALOJAMIENTOS"
            ? "Ingresos acumulados (Alojamientos)"
            : "Ingresos acumulados (Total)",
        data: pick.map((p) => p.valor),

        borderColor: "rgba(59, 130, 246, 1)",      
        backgroundColor: "rgba(59, 130, 246, 0.25)", 
        pointBackgroundColor: "rgba(59, 130, 246, 1)",
        pointBorderColor: "rgba(255,255,255,0.8)",
        pointHoverBackgroundColor: "rgba(255,255,255,1)",
        pointHoverBorderColor: "rgba(59, 130, 246, 1)",

        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 6,
      },
    ],
  };
}, [modoCrono, serieVuelos, serieAlojamientos, serieAmbos]);

const lineOptions = useMemo(() => {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "bottom" as const, labels: { color: "#E5E7EB" } },
      tooltip: {
        callbacks: {
          label: (ctx: any) =>
            ` ${ctx.dataset.label}: ${Number(ctx.raw || 0).toLocaleString("es-GT", {
              style: "currency",
              currency: "GTQ",
            })}`,
        },
      },
    },
    scales: {
      x: {
        ticks: { color: "#E5E7EB", maxRotation: 0, autoSkip: true, maxTicksLimit: 8 },
        grid: { color: "rgba(255,255,255,0.06)" },
      },
      y: {
        ticks: {
          color: "#E5E7EB",
          callback: (v: any) =>
            Number(v).toLocaleString("es-GT", { style: "currency", currency: "GTQ" }),
        },
        grid: { color: "rgba(255,255,255,0.08)" },
      },
    },
  };
}, []);

// ===== grafica de usos=====
const [usoClientes, setUsoClientes] = useState<UsoClientesResp>({
  success: true,
  total_clientes: 0,
  solo_vuelos: 0,
  solo_alojamiento: 0,
  ambos: 0,
});
const [loadingUC, setLoadingUC] = useState(false);
const [errorUC, setErrorUC] = useState<string | null>(null);

const cargarUsoClientes = async () => {
  setLoadingUC(true);
  setErrorUC(null);
  try {
    const res = await fetch(`${API_BASE}/admin/reportes/uso-clientes`, {
      headers: { Accept: "application/json" },
    });

    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);
    if (data?.success === false) throw new Error(data?.message || "Respuesta no exitosa.");

    setUsoClientes({
      success: true,
      total_clientes: Number(data?.total_clientes ?? 0) || 0,
      solo_vuelos: Number(data?.solo_vuelos ?? 0) || 0,
      solo_alojamiento: Number(data?.solo_alojamiento ?? 0) || 0,
      ambos: Number(data?.ambos ?? 0) || 0,
    });
  } catch (e: any) {
    console.error(e);
    setUsoClientes({ success: true, total_clientes: 0, solo_vuelos: 0, solo_alojamiento: 0, ambos: 0 });
    setErrorUC(e?.message || "No se pudo cargar el uso de clientes.");
  } finally {
    setLoadingUC(false);
  }
};
const usoClientesPieData = useMemo(() => {
  return {
    labels: ["Solo vuelos", "Solo alojamiento", "Ambos"],
    datasets: [
      {
        data: [usoClientes.solo_vuelos, usoClientes.solo_alojamiento, usoClientes.ambos],
        backgroundColor: [
          "rgba(59, 130, 246, 0.85)",  // azul
          "rgba(34, 197, 94, 0.85)",   // verde
          "rgba(244, 63, 94, 0.85)",   // rojo/rosa
        ],
        borderColor: "rgba(255,255,255,0.18)",
        borderWidth: 2,
        hoverOffset: 10,
      },
    ],
  };
}, [usoClientes]);


const usoClientesPieOptions = useMemo(() => {
  const total = Math.max(0, Number(usoClientes.total_clientes || 0));

  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "62%",
    plugins: {
      legend: {
        position: "bottom" as const,
        labels: {
          color: "#E5E7EB",
          usePointStyle: true,
          pointStyle: "circle",
          padding: 18,
          boxWidth: 10,
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx: any) => {
            const val = Number(ctx.raw ?? 0);
            const pct = total > 0 ? Math.round((val / total) * 100) : 0;
            return ` ${ctx.label}: ${val} (${pct}%)`;
          },
        },
      },
    },
  };
}, [usoClientes.total_clientes]);


// == historial de destinos visitados ==
const [destinosVisitados, setDestinosVisitados] = useState<DestinoVisitadoItem[]>([]);
const [loadingDV, setLoadingDV] = useState(false);
const [errorDV, setErrorDV] = useState<string | null>(null);

const [qDV, setQDV] = useState("");
const [fTipoDV, setFTipoDV] = useState("TODOS");

const cargarDestinosVisitados = async () => {
  setLoadingDV(true);
  setErrorDV(null);

  try {
    const res = await fetch(`${API_BASE}/admin/reportes/destinos-visitados`, {
      headers: { Accept: "application/json" },
    });

    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);

    const arr: DestinoVisitadoItem[] = Array.isArray(data?.destinos)
      ? data.destinos
      : Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
      ? data.data
      : [];

    const fixed = arr.map((x: any) => ({
      destino: String(x?.destino ?? "").trim(),
      total_visitas: Number(x?.total_visitas ?? 0) || 0,
      total_ventas: Number(x?.total_ventas ?? 0) || 0,
      tipo_servicio: String(x?.tipo_servicio ?? "").trim(),
    }));

    fixed.sort((a, b) => b.total_visitas - a.total_visitas);
    setDestinosVisitados(fixed);
  } catch (e: any) {
    console.error(e);
    setDestinosVisitados([]);
    setErrorDV(e?.message || "No se pudo cargar destinos visitados.");
  } finally {
    setLoadingDV(false);
  }
};

const tiposDV = useMemo(() => {
  const s = new Set<string>();
  destinosVisitados.forEach((d) => {
    const t = String(d.tipo_servicio ?? "").toUpperCase();
    if (t) s.add(t);
  });
  return ["TODOS", ...Array.from(s).sort()];
}, [destinosVisitados]);

const destinosVisitadosFiltrados = useMemo(() => {
  const qq = String(qDV ?? "").trim().toLowerCase();
  let arr = [...destinosVisitados];

  if (qq) {
    arr = arr.filter((d) => {
      const full = `${d.destino} ${d.tipo_servicio}`.toLowerCase();
      return full.includes(qq);
    });
  }

  if (fTipoDV !== "TODOS") {
    arr = arr.filter((d) => String(d.tipo_servicio ?? "").toUpperCase() === fTipoDV);
  }

  arr.sort((a, b) => b.total_visitas - a.total_visitas);
  return arr;
}, [destinosVisitados, qDV, fTipoDV]);

const totDV = useMemo(() => {
  return destinosVisitadosFiltrados.reduce(
    (acc, x) => {
      acc.total_visitas += x.total_visitas || 0;
      acc.total_ventas += Number(x.total_ventas) || 0;
      return acc;
    },
    { total_visitas: 0, total_ventas: 0 }
  );
}, [destinosVisitadosFiltrados]);

const barDestinosData2 = useMemo(() => {
  return {
    labels: destinosVisitadosFiltrados.map((x) => x.destino),
    datasets: [
      {
        label: "Visitas",
        data: destinosVisitadosFiltrados.map((x) => x.total_visitas),
        backgroundColor: "rgba(244, 63, 94, 0.75)",
        borderColor: "rgba(244, 63, 94, 1)",
        borderWidth: 1,
        borderRadius: 10,
      },
    ],
  };
}, [destinosVisitadosFiltrados]);

const barDestinosOptions2 = useMemo(() => {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "bottom" as const, labels: { color: "#E5E7EB" } },
      tooltip: {
        callbacks: {
          afterBody: (ctx: any) => {
            const idx = ctx?.[0]?.dataIndex ?? -1;
            const item = destinosVisitadosFiltrados[idx];
            if (!item) return "";
            const ventas = moneyGTQ(item.total_ventas);
            return [`Ventas: ${ventas}`, `Tipo: ${item.tipo_servicio || "—"}`];
          },
        },
      },
    },
    scales: {
      x: {
        ticks: { color: "#E5E7EB", autoSkip: true, maxTicksLimit: 8 },
        grid: { color: "rgba(255,255,255,0.06)" },
      },
      y: {
        ticks: { color: "#E5E7EB" },
        grid: { color: "rgba(255,255,255,0.08)" },
      },
    },
  };
}, [destinosVisitadosFiltrados]);
//== Hitorial de vuelos y alojamientos==
const [histVuelos, setHistVuelos] = useState<HistorialVueloItem[]>([]);
const [totVuelos, setTotVuelos] = useState({
  total_asientos_vendidos: 0,
  total_ventas: 0,
  total_vuelos: 0,
});
const [loadingHV, setLoadingHV] = useState(false);
const [errorHV, setErrorHV] = useState<string | null>(null);
const [qHV, setQHV] = useState("");
const [fEstadoHV, setFEstadoHV] = useState("TODOS");
const [fAerolineaHV, setFAerolineaHV] = useState("TODOS");

const [histAlojs, setHistAlojs] = useState<HistorialAlojamientoItem[]>([]);
const [totAlojs, setTotAlojs] = useState({
  total_ventas: 0,
  total_reservas: 0,
  total_noches: 0,
  total_alojamientos: 0,
});
const [loadingHA, setLoadingHA] = useState(false);
const [errorHA, setErrorHA] = useState<string | null>(null);
const [qHA, setQHA] = useState("");
const [fDestinoHA, setFDestinoHA] = useState("TODOS");
const [fSocioHA, setFSocioHA] = useState("TODOS");

const cargarHistorialVuelos = async () => {
  setLoadingHV(true);
  setErrorHV(null);
  try {
    const res = await fetch(`${API_BASE}/admin/reportes/historial-vuelos`, {
      headers: { Accept: "application/json" },
    });

    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);
    if (data?.success === false) throw new Error(data?.message || "Respuesta no exitosa.");

    const vuelos: HistorialVueloItem[] = Array.isArray(data?.vuelos) ? data.vuelos : [];

    setTotVuelos({
      total_asientos_vendidos: Number(data?.total_asientos_vendidos ?? 0) || 0,
      total_ventas: Number(data?.total_ventas ?? 0) || 0,
      total_vuelos: Number(data?.total_vuelos ?? vuelos.length) || vuelos.length,
    });

    // orden por fecha_compra desc
    vuelos.sort((a, b) => new Date(b.fecha_compra).getTime() - new Date(a.fecha_compra).getTime());
    setHistVuelos(vuelos);
  } catch (e: any) {
    console.error(e);
    setHistVuelos([]);
    setTotVuelos({ total_asientos_vendidos: 0, total_ventas: 0, total_vuelos: 0 });
    setErrorHV(e?.message || "No se pudo cargar el historial de vuelos.");
  } finally {
    setLoadingHV(false);
  }
};

const cargarHistorialAlojamientos = async () => {
  setLoadingHA(true);
  setErrorHA(null);
  try {
    const res = await fetch(`${API_BASE}/admin/reportes/historial-alojamientos`, {
      headers: { Accept: "application/json" },
    });

    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);

    const aloj: HistorialAlojamientoItem[] = Array.isArray(data?.alojamientos)
      ? data.alojamientos
      : Array.isArray(data?.data)
      ? data.data
      : [];

    // Totales calculados (por si backend no los manda)
    const total_ventas = aloj.reduce((s, x) => s + (Number(x.total_ventas) || 0), 0);
    const total_reservas = aloj.reduce((s, x) => s + (Number(x.cantidad_reservas) || 0), 0);
    const total_noches = aloj.reduce((s, x) => s + (Number(x.total_noches) || 0), 0);

    setTotAlojs({
      total_ventas,
      total_reservas,
      total_noches,
      total_alojamientos: aloj.length,
    });

    aloj.sort((a, b) => new Date(b.fecha_compra).getTime() - new Date(a.fecha_compra).getTime());
    setHistAlojs(aloj);
  } catch (e: any) {
    console.error(e);
    setHistAlojs([]);
    setTotAlojs({ total_ventas: 0, total_reservas: 0, total_noches: 0, total_alojamientos: 0 });
    setErrorHA(e?.message || "No se pudo cargar el historial de alojamientos.");
  } finally {
    setLoadingHA(false);
  }
};

const estadosHV = useMemo(() => {
  const s = new Set<string>();
  histVuelos.forEach((v) => s.add(String(v.estado ?? "").toUpperCase()));
  return ["TODOS", ...Array.from(s).filter(Boolean).sort()];
}, [histVuelos]);

const aerolineasHV = useMemo(() => {
  const s = new Set<string>();
  histVuelos.forEach((v) => s.add(String(v.nombre_aerolinea ?? "").toUpperCase()));
  return ["TODOS", ...Array.from(s).filter(Boolean).sort()];
}, [histVuelos]);

const destinosHA = useMemo(() => {
  const s = new Set<string>();
  histAlojs.forEach((a) => s.add(String(a.destino ?? "").toUpperCase()));
  return ["TODOS", ...Array.from(s).filter(Boolean).sort()];
}, [histAlojs]);

const sociosHA = useMemo(() => {
  const s = new Set<string>();
  histAlojs.forEach((a) => {
    const name = `${a.nombre_socio ?? ""} ${a.apellido_socio ?? ""}`.trim().toUpperCase();
    if (name) s.add(name);
  });
  return ["TODOS", ...Array.from(s).sort()];
}, [histAlojs]);

const histVuelosFiltrados = useMemo(() => {
  const qq = String(qHV ?? "").trim().toLowerCase();
  let arr = [...histVuelos];

  if (qq) {
    arr = arr.filter((v) => {
      const full = `${v.id_vuelo} ${v.origen} ${v.destino} ${v.estado} ${v.nombre_aerolinea} ${v.fecha_compra}`.toLowerCase();
      return full.includes(qq);
    });
  }

  if (fEstadoHV !== "TODOS") {
    arr = arr.filter((v) => String(v.estado ?? "").toUpperCase() === fEstadoHV);
  }
  if (fAerolineaHV !== "TODOS") {
    arr = arr.filter((v) => String(v.nombre_aerolinea ?? "").toUpperCase() === fAerolineaHV);
  }

  return arr;
}, [histVuelos, qHV, fEstadoHV, fAerolineaHV]);

const histAlojsFiltrados = useMemo(() => {
  const qq = String(qHA ?? "").trim().toLowerCase();
  let arr = [...histAlojs];

  if (qq) {
    arr = arr.filter((a) => {
      const socio = `${a.nombre_socio ?? ""} ${a.apellido_socio ?? ""}`;
      const full = `${a.id_alojamiento} ${a.nombre_alojamiento} ${a.destino} ${socio} ${a.fecha_compra}`.toLowerCase();
      return full.includes(qq);
    });
  }

  if (fDestinoHA !== "TODOS") {
    arr = arr.filter((a) => String(a.destino ?? "").toUpperCase() === fDestinoHA);
  }

  if (fSocioHA !== "TODOS") {
    const f = fSocioHA.toUpperCase();
    arr = arr.filter((a) => `${a.nombre_socio} ${a.apellido_socio}`.trim().toUpperCase() === f);
  }

  return arr;
}, [histAlojs, qHA, fDestinoHA, fSocioHA]);

// === usuarios que gastaron más ===
const [usuariosGastaron, setUsuariosGastaron] = useState<UsuarioGasto[]>([]);
const [totUGCompras, setTotUGCompras] = useState(0);
const [totUGGastado, setTotUGGastado] = useState(0);
const [totUGUsuarios, setTotUGUsuarios] = useState(0);

const [loadingUG, setLoadingUG] = useState(false);
const [errorUG, setErrorUG] = useState<string | null>(null);

const [qUG, setQUG] = useState("");

const cargarUsuariosGastaron = async () => {
  setLoadingUG(true);
  setErrorUG(null);
  try {
    const res = await fetch(`${API_BASE}/admin/reportes/usuarios-gastaron`, {
      headers: { Accept: "application/json" },
    });

    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);

    const usuarios: UsuarioGasto[] = Array.isArray(data?.usuarios) ? data.usuarios : [];

    setTotUGCompras(Number(data?.total_compras ?? 0) || 0);
    setTotUGGastado(Number(data?.total_gastado ?? 0) || 0);
    setTotUGUsuarios(Number(data?.total_usuarios ?? 0) || 0);

    // ordenar por mayor gasto
    setUsuariosGastaron(
      [...usuarios].sort((a, b) => (b.total_gastado ?? 0) - (a.total_gastado ?? 0))
    );
  } catch (e: any) {
    console.error(e);
    setUsuariosGastaron([]);
    setTotUGCompras(0);
    setTotUGGastado(0);
    setTotUGUsuarios(0);
    setErrorUG(e?.message || "No se pudo cargar el reporte de usuarios que gastaron.");
  } finally {
    setLoadingUG(false);
  }
};
const moneyGTQ = (n: number) =>
  Number(n || 0).toLocaleString("es-GT", { style: "currency", currency: "GTQ" });

const usuariosGastaronFiltrados = useMemo(() => {
  const qq = String(qUG || "").trim().toLowerCase();
  if (!qq) return usuariosGastaron;

  return usuariosGastaron.filter((u) => {
    const full = `${u.nombre} ${u.apellido} ${u.email} ${u.id_usuario}`.toLowerCase();
    return full.includes(qq);
  });
}, [usuariosGastaron, qUG]);


const pieUGData = useMemo(() => {
  const labels = usuariosGastaronFiltrados.map(
    (u) => `${u.nombre} ${u.apellido} (#${u.id_usuario})`
  );
  const values = usuariosGastaronFiltrados.map((u) => Number(u.total_gastado ?? 0) || 0);

  const palette = [
    "rgba(59, 130, 246, 0.85)",
    "rgba(34, 197, 94, 0.85)",
    "rgba(244, 63, 94, 0.85)",
    "rgba(234, 179, 8, 0.85)",
    "rgba(168, 85, 247, 0.85)",
    "rgba(14, 165, 233, 0.85)",
    "rgba(249, 115, 22, 0.85)",
    "rgba(236, 72, 153, 0.85)",
  ];

  return {
    labels,
    datasets: [
      {
        label: "Total gastado",
        data: values,
        backgroundColor: values.map((_, i) => palette[i % palette.length]),
        borderColor: "rgba(255,255,255,0.18)",
        borderWidth: 2,
        hoverOffset: 10,
      },
    ],
  };
}, [usuariosGastaronFiltrados]);


const pieUGOptions = useMemo(() => {
  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "62%",
    plugins: {
      legend: {
        position: "bottom" as const,
        labels: {
          color: "#E5E7EB",
          usePointStyle: true,
          pointStyle: "circle",
          padding: 18,
          boxWidth: 10,
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx: any) => ` ${ctx.label}: ${moneyGTQ(Number(ctx.raw ?? 0))}`,
        },
      },
    },
  };
}, []);


//=== historial de reportes ===
const [resumenReportes, setResumenReportes] = useState<ResumenReportesItem[]>([]);
const [loadingResumen, setLoadingResumen] = useState(false);
const [errorResumen, setErrorResumen] = useState<string | null>(null);

const cargarResumenReportes = async () => {
  setLoadingResumen(true);
  setErrorResumen(null);
  try {
    const res = await fetch(`${API_BASE}/resumen_reportes`, {
      headers: { Accept: "application/json" },
    });

    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);

    const arr = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
      ? data.data
      : [];

    const fixed: ResumenReportesItem[] = (arr || []).map((x: any) => ({
      estado: String(x?.estado ?? "").trim().toUpperCase(),
      cantidad: Number(x?.cantidad ?? 0) || 0,
    }));

    fixed.sort((a, b) => b.cantidad - a.cantidad);
    setResumenReportes(fixed);
  } catch (e: any) {
    console.error(e);
    setResumenReportes([]);
    setErrorResumen(e?.message || "No se pudo cargar el resumen de reportes.");
  } finally {
    setLoadingResumen(false);
  }
};

const totalReportes = useMemo(
  () => resumenReportes.reduce((s, x) => s + x.cantidad, 0),
  [resumenReportes]
);

const pieResumenData = useMemo(() => {
  return {
    labels: resumenReportes.map((x) => x.estado),
    datasets: [
      {
        data: resumenReportes.map((x) => x.cantidad),
        backgroundColor: [
          "rgba(34, 197, 94, 0.85)",   // verde
          "rgba(59, 130, 246, 0.85)",  // azul
          "rgba(244, 63, 94, 0.85)",   // rojo
          "rgba(234, 179, 8, 0.85)",   // amarillo
          "rgba(168, 85, 247, 0.85)",  // morado
          "rgba(14, 165, 233, 0.85)",  // celeste
        ],
        borderColor: "rgba(255,255,255,0.18)",
        borderWidth: 2,
        hoverOffset: 10,
      },
    ],
  };
}, [resumenReportes]);


const pieResumenOptions = useMemo(() => {
  const total = resumenReportes.reduce((s, x) => s + (x.cantidad || 0), 0);

  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: "62%", // ✅ donut moderno (en Pie también funciona en Chart.js v3+)
    plugins: {
      legend: {
        position: "bottom" as const,
        labels: {
          color: "#E5E7EB",
          usePointStyle: true,
          pointStyle: "circle",
          padding: 18,
          boxWidth: 10,
        },
      },
      tooltip: {
        callbacks: {
          label: (ctx: any) => {
            const val = Number(ctx.raw ?? 0);
            const pct = total > 0 ? Math.round((val / total) * 100) : 0;
            return ` ${ctx.label}: ${val} (${pct}%)`;
          },
        },
      },
    },
  };
}, [resumenReportes]);



//=== pra ingresos alojamiento y vuelo ===





  const norm = (s: any) => String(s ?? "").trim().toLowerCase();
//========================================
  const fechaCorta = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso ?? "—");
    return d.toLocaleString("es-GT", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  const fetchJsonSafe = async (url: string) => {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const text = await res.text();

    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);

    const arr = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
      ? data.data
      : [];

    return arr;
  };

  const cargarLogsRegistroVetos = async () => {
    setLoadingLogs(true);
    setErrorLogs(null);
    try {
      const arr = await fetchJsonSafe(`${API_BASE}/logs_registro_vetos`);
      setLogs(arr);
    } catch (e: any) {
      console.error(e);
      setLogs([]);
      setErrorLogs(e?.message || "No se pudieron cargar los logs.");
    } finally {
      setLoadingLogs(false);
    }
  };

  const cargarUsuariosAceptadosRechazados = async () => {
    setLoadingStats(true);
    setErrorStats(null);
    try {
      const arr = await fetchJsonSafe(`${API_BASE}/usuarios_aceptados_rechazados`);
      const fixed: UsuariosAceptadosRechazados[] = (arr || []).map((x: any) => ({
        rol: String(x?.rol ?? "").trim(),
        aceptados: Number(x?.aceptados ?? 0) || 0,
        rechazados: Number(x?.rechazados ?? 0) || 0,
      }));
      setStats(fixed);
    } catch (e: any) {
      console.error(e);
      setStats([]);
      setErrorStats(e?.message || "No se pudieron cargar los datos.");
    } finally {
      setLoadingStats(false);
    }
  };

   const cargarDestinosMasUtilizados = async () => {
  setLoadingDestinos(true);
  setErrorDestinos(null);
  try {
    const res = await fetch(`${API_BASE}/destinos_mas_utilizados`, {
      headers: { Accept: "application/json" },
    });
    const text = await res.text();

    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (!res.ok) throw new Error(data?.message || `Error (${res.status})`);

    // data = {"Berlin":4,...}
    const arr: DestinosMasUtilizadosItem[] = data && typeof data === "object"
      ? Object.entries(data).map(([k, v]) => ({
          destino: String(k),
          total: Number(v ?? 0) || 0,
        }))
      : [];

    // orden: mayor a menor
    arr.sort((a, b) => b.total - a.total);
    setDestinos(arr);
  } catch (e: any) {
    console.error(e);
    setDestinos([]);
    setErrorDestinos(e?.message || "No se pudieron cargar los destinos.");
  } finally {
    setLoadingDestinos(false);
  }
};

  useEffect(() => {
    if (tab === "logs_registro_vetos") cargarLogsRegistroVetos();
    if (tab === "usuarios_aceptados_rechazados") cargarUsuariosAceptadosRechazados();
    if (tab === "destinos_mas_utilizados") cargarDestinosMasUtilizados();
    if (tab === "usuarios_gastaron") cargarUsuariosGastaron();
 if (tab === "historial_vuelos") cargarHistorialVuelos();
  if (tab === "historial_alojamientos") cargarHistorialAlojamientos();
    if (tab === "resumen_reportes") cargarResumenReportes();
    if (tab === "destinos_visitados") cargarDestinosVisitados();
if (tab === "uso_clientes") cargarUsoClientes();
if (tab === "ingresos_alojamiento_vuelo") cargarIngresosCronologicos();



    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

 const refrescar = () => {
  if (tab === "logs_registro_vetos") cargarLogsRegistroVetos();
  if (tab === "usuarios_aceptados_rechazados") cargarUsuariosAceptadosRechazados();
  if (tab === "destinos_mas_utilizados") cargarDestinosMasUtilizados();
  if (tab === "usuarios_gastaron") cargarUsuariosGastaron();
 if (tab === "historial_vuelos") cargarHistorialVuelos();
  if (tab === "historial_alojamientos") cargarHistorialAlojamientos();
    if (tab === "resumen_reportes") cargarResumenReportes();
    if (tab === "destinos_visitados") cargarDestinosVisitados();
    if (tab === "uso_clientes") cargarUsoClientes();
    if (tab === "ingresos_alojamiento_vuelo") cargarIngresosCronologicos();



};


 


  // ======= Logs: opciones dinámicas =======
  const roles = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      const v = String(l?.rol ?? "").trim().toUpperCase();
      if (v) set.add(v);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [logs]);

  const acciones = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      const v = String(l?.accion ?? "").trim().toUpperCase();
      if (v) set.add(v);
    });
    return ["TODOS", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [logs]);

  // ======= Logs: filtrado =======
  const logsFiltrados = useMemo(() => {
    let arr = [...logs];

    const qq = norm(q);
    if (qq) {
      arr = arr.filter((l) => {
        return (
          norm(l.email).includes(qq) ||
          norm(l.rol).includes(qq) ||
          norm(l.accion).includes(qq) ||
          norm(l.detalle).includes(qq) ||
          String(l.id_log).includes(qq) ||
          String(l.id_usuario).includes(qq) ||
          norm(l.fecha_hora).includes(qq)
        );
      });
    }

    if (fRol !== "TODOS") arr = arr.filter((l) => String(l.rol ?? "").toUpperCase() === fRol);
    if (fAccion !== "TODOS")
      arr = arr.filter((l) => String(l.accion ?? "").toUpperCase() === fAccion);

    const timeSafe = (v: any) => {
      const t = new Date(String(v ?? "")).getTime();
      return Number.isNaN(t) ? 0 : t;
    };
    arr.sort((a, b) => timeSafe(b.fecha_hora) - timeSafe(a.fecha_hora));

    return arr;
  }, [logs, q, fRol, fAccion]);

  // ======= Stats: totales + data charts =======
  const totalAceptados = useMemo(() => stats.reduce((s, x) => s + x.aceptados, 0), [stats]);
  const totalRechazados = useMemo(() => stats.reduce((s, x) => s + x.rechazados, 0), [stats]);
  const totalGeneral = totalAceptados + totalRechazados;

  const pieGlobalData = useMemo(() => {
    return {
      labels: ["Aceptados", "Rechazados"],
      datasets: [
        {
          data: [totalAceptados, totalRechazados],
          backgroundColor: ["rgba(52, 211, 153, 0.85)", "rgba(251, 113, 133, 0.85)"], // emerald / rose
          borderColor: ["rgba(52, 211, 153, 1)", "rgba(251, 113, 133, 1)"],
          borderWidth: 1,
          hoverOffset: 8,
        },
      ],
    };
  }, [totalAceptados, totalRechazados]);

  const pieOptions = useMemo(() => {
    return {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom" as const,
          labels: { color: "#E5E7EB" },
        },
        tooltip: {
          callbacks: {
            label: (ctx: any) => {
              const val = Number(ctx?.raw ?? 0);
              const pct = totalGeneral > 0 ? Math.round((val / totalGeneral) * 100) : 0;
              return `${ctx.label}: ${val} (${pct}%)`;
            },
          },
        },
      },
    };
  }, [totalGeneral]);




const isLoading =
  tab === "logs_registro_vetos"
    ? loadingLogs
    : tab === "usuarios_aceptados_rechazados"
    ? loadingStats
    : tab === "destinos_mas_utilizados"
    
    ? loadingDestinos
    : tab === "resumen_reportes"
    ? loadingResumen
    : false;

const error =
  tab === "logs_registro_vetos"
    ? errorLogs
    : tab === "usuarios_aceptados_rechazados"
    ? errorStats
    : tab === "destinos_mas_utilizados"
    
    ? errorDestinos
    : tab === "resumen_reportes"
    ? errorResumen
    : null;

    const totalUsosDestinos = useMemo(
  () => destinos.reduce((s, x) => s + x.total, 0),
  [destinos]
);

const barDestinosData = useMemo(() => {
  const labels = destinos.map((x) => x.destino);
  const values = destinos.map((x) => x.total);

  return {
    labels,
    datasets: [
      {
        label: "Veces utilizado",
        data: values,
        backgroundColor: "rgba(96, 165, 250, 0.85)", // blue
        borderColor: "rgba(96, 165, 250, 1)",
        borderWidth: 1,
        borderRadius: 10,
      },
    ],
  };
}, [destinos]);

const barDestinosOptions = useMemo(() => {
  return {
    responsive: true,
    indexAxis: "y" as const, // horizontal
    plugins: {
      legend: {
        position: "bottom" as const,
        labels: { color: "#E5E7EB" },
      },
      title: {
        display: false,
        text: "Destinos más utilizados",
      },
      tooltip: {
        callbacks: {
          label: (ctx: any) => ` ${ctx.raw} usos`,
        },
      },
    },
    scales: {
      x: {
        ticks: { color: "#E5E7EB" },
        grid: { color: "rgba(255,255,255,0.08)" },
      },
      y: {
        ticks: { color: "#E5E7EB" },
        grid: { color: "rgba(255,255,255,0.04)" },
      },
    },
  };
}, []);


  return (
    <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-10">
      <div className="mx-auto w-full max-w-7xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
          {/* ====== Sidebar ====== */}
          <aside className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur p-4 h-fit sticky top-6">
            <p className="text-xs uppercase tracking-wider text-gray-300 mb-3">
              Reportes (Admin)
            </p>

            <button
              onClick={() => setTab("logs_registro_vetos")}
              className={[
                "w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
                tab === "logs_registro_vetos"
                  ? "bg-white/15 border-white/30"
                  : "bg-white/5 border-white/10 hover:bg-white/10",
              ].join(" ")}
            >
              <ClipboardDocumentListIcon className="w-5 h-5" />
              Registro / Vetos
            </button>

            <button
              onClick={() => setTab("usuarios_aceptados_rechazados")}
              className={[
                "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
                tab === "usuarios_aceptados_rechazados"
                  ? "bg-white/15 border-white/30"
                  : "bg-white/5 border-white/10 hover:bg-white/10",
              ].join(" ")}
            >
              <ChartBarIcon className="w-5 h-5" />
              Aceptados / Rechazados
            </button>

<button
  onClick={() => setTab("destinos_mas_utilizados")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "destinos_mas_utilizados"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ChartBarIcon className="w-5 h-5" />
  Destinos más usados
</button>

<button
  onClick={() => setTab("ingresos_alojamiento_vuelo")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "ingresos_alojamiento_vuelo"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ChartBarIcon className="w-5 h-5" />
  Ingresos (Aloj/Vuelos)
</button>

<button
  onClick={() => setTab("resumen_reportes")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "resumen_reportes"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ClipboardDocumentListIcon className="w-5 h-5" />
  Resumen de reportes
</button>
<button
  onClick={() => setTab("usuarios_gastaron")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "usuarios_gastaron"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ClipboardDocumentListIcon className="w-5 h-5" />
  Usuarios que gastaron
</button>
<button
  onClick={() => setTab("historial_vuelos")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "historial_vuelos"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ClipboardDocumentListIcon className="w-5 h-5" />
  Historial de vuelos
</button>

<button
  onClick={() => setTab("historial_alojamientos")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "historial_alojamientos"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ClipboardDocumentListIcon className="w-5 h-5" />
  Historial de alojamientos
</button>
<button
  onClick={() => setTab("destinos_visitados")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "destinos_visitados"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ClipboardDocumentListIcon className="w-5 h-5" />
  Destinos más visitados
</button>

<button
  onClick={() => setTab("uso_clientes")}
  className={[
    "mt-2 w-full flex items-center gap-2 rounded-xl px-4 py-3 border transition font-semibold",
    tab === "uso_clientes"
      ? "bg-white/15 border-white/30"
      : "bg-white/5 border-white/10 hover:bg-white/10",
  ].join(" ")}
>
  <ClipboardDocumentListIcon className="w-5 h-5" />
  Uso de clientes
</button>

      

            <div className="mt-4 border-t border-white/10 pt-4 space-y-2">
              <button
                onClick={refrescar}
                disabled={isLoading || tab === "otro2"}
                className="w-full rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15 disabled:opacity-50"
              >
                <ArrowPathIcon className="w-5 h-5 inline-block mr-2" />
                Refrescar
              </button>
            </div>
          </aside>

          {/* ====== Content ====== */}
          <main className="rounded-2xl border border-white/15 bg-white/5 backdrop-blur p-6">
            {isLoading && <div className="text-sm text-gray-200">Cargando...</div>}

            {error && (
              <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
                <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
                <p className="text-red-100 text-sm">{error}</p>
              </div>
            )}

            {/* ====== Placeholder ====== */}
            {tab === "otro2" && !isLoading && !error && (
              <div className="text-gray-200">
                Selecciona un reporte del menú para ver datos. (Este es placeholder.)
              </div>
            )}
            {/* ====== Ingresos ====== */}

{tab === "ingresos_alojamiento_vuelo" && (
  <>
    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold">Ingresos cronológicos (Alojamientos / Vuelos)</h1>
     
      </div>

    
      <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
        Descargar PDF
      </button>
    </div>

    {errorCrono && (
      <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
        <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
        <p className="text-red-100 text-sm">{errorCrono}</p>
      </div>
    )}

    {loadingCrono ? (
      <div className="mt-6 text-sm text-gray-200">Cargando...</div>
    ) : (
      <>
        {/* Totales */}
          <div ref={pdfRef}>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL ALOJAMIENTOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">
              {Number(totalAlojs).toLocaleString("es-GT", { style: "currency", currency: "GTQ" })}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL VUELOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">
              {Number(totalVuelos).toLocaleString("es-GT", { style: "currency", currency: "GTQ" })}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL GENERAL</p>
            <p className="text-2xl font-extrabold text-white mt-1">
              {Number(totalGeneral2).toLocaleString("es-GT", { style: "currency", currency: "GTQ" })}
            </p>
          </div>
        </div>

        {/* Modo */}
        <div className="mt-6 flex flex-wrap gap-2">
          {(["AMBOS", "ALOJAMIENTOS", "VUELOS"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setModoCrono(m)}
              className={[
                "rounded-xl px-4 py-2 text-sm font-semibold border transition",
                modoCrono === m
                  ? "bg-teal-700/15 border-white/30"
                  : "bg-black/20 border-white/10 hover:bg-white/10",
              ].join(" ")}
            >
              {m === "AMBOS" ? "Total (Ambos)" : m === "ALOJAMIENTOS" ? "Alojamientos" : "Vuelos"}
            </button>
          ))}
        </div>

        {/* Gráfica */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-sm font-semibold text-gray-200 mb-3">
            Ingresos acumulados en el tiempo (GTQ)
          </p>

          {lineData.labels.length === 0 ? (
            <div className="text-sm text-gray-200">
              Aún no hay datos para graficar.
            </div>
          ) : (
            <div className="h-[420px] w-full overflow-hidden ">
              <Line data={lineData} options={lineOptions as any} />
            </div>
          )}
        </div>
        </div>
      </>
    )}
  </>
)}


            {/* ====== LOGS ====== */}
            {tab === "logs_registro_vetos" && !isLoading && !error && (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold">Historial: Registro / Vetos</h1>
                    <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
                    </button>
                  </div>

                  <div className="w-full sm:w-[420px]">
                    <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2">
                      <MagnifyingGlassIcon className="w-5 h-5 text-gray-300" />
                      <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        className="w-full bg-transparent outline-none text-sm text-white placeholder:text-gray-400"
                        placeholder="Buscar por email, rol, acción, detalle, id o fecha..."
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                  <select
                    value={fRol}
                    onChange={(e) => setFRol(e.target.value)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    {roles.map((r) => (
                      <option key={r} value={r} className="text-black">
                        {r}
                      </option>
                    ))}
                  </select>

                  <select
                    value={fAccion}
                    onChange={(e) => setFAccion(e.target.value)}
                    className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
                  >
                    {acciones.map((a) => (
                      <option key={a} value={a} className="text-black">
                        {a}
                      </option>
                    ))}
                  </select>
                </div>

                {logsFiltrados.length === 0 ? (
                  <div className="mt-6 text-sm text-gray-200">No hay logs con esos filtros.</div>
                ) : (
                  <div className="mt-6 space-y-4">
                    {logsFiltrados.map((l) => (
                      <div
                        key={l.id_log}
                        className="bg-white/5 rounded-2xl p-4 border border-white/10"
                      >
                        <div className="flex flex-col gap-1">
                          <p className="text-lg font-semibold">
                            {l.accion}{" "}
                            <span className="text-gray-300 font-normal">· #{l.id_log}</span>
                          </p>

                          <p className="text-sm text-gray-300">
                            Usuario: <span className="text-gray-100">{l.email}</span> · ID Usuario:{" "}
                            <span className="text-gray-100">{l.id_usuario}</span> · Rol:{" "}
                            <span className="text-gray-100">
                              {String(l.rol ?? "").toUpperCase()}
                            </span>
                          </p>

                          <p className="text-sm text-gray-100 whitespace-pre-wrap">
                            Detalle: {l.detalle || "—"}
                          </p>

                          <p className="text-xs text-gray-300/80">
                            Fecha/Hora: {fechaCorta(l.fecha_hora)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ====== CHARTS ====== */}
            {tab === "usuarios_aceptados_rechazados" && !isLoading && !error && (
              <>
                <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold">
                      Usuarios aceptados/rechazados por tipo de usuario
                    </h1>
                    <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1">
                      Total: <b>{totalGeneral}</b>
                    </span>
                    <span className="rounded-full bg-emerald-500/15 border border-emerald-400/20 px-3 py-1">
                      Aceptados: <b>{totalAceptados}</b>
                    </span>
                    <span className="rounded-full bg-rose-500/15 border border-rose-400/20 px-3 py-1">
                      Rechazados: <b>{totalRechazados}</b>
                    </span>
                  </div>
                </div>
          <div ref={pdfRef}>

                {stats.length === 0 ? (
                  <div className="mt-6 text-sm text-gray-200">No hay datos para graficar.</div>
                ) : (
                  <>
                    {/* TOP: Pie global + lista */}
                    <div className="mt-6 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4">
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <p className="text-sm text-gray-200 mb-3 font-semibold">
                          Distribución global
                        </p>
                        <div className="h-[260px] flex items-center justify-center">
                          <Pie data={pieGlobalData} options={pieOptions} />
                        </div>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                        <p className="text-sm text-gray-200 mb-3 font-semibold">
                          Resumen por rol
                        </p>

                        <div className="overflow-hidden rounded-xl border border-white/10">
                          <div className="grid grid-cols-12 bg-black/25 text-xs text-gray-300 px-3 py-2">
                            <div className="col-span-4 font-semibold">ROL</div>
                            <div className="col-span-3 font-semibold">ACEPTADOS</div>
                            <div className="col-span-3 font-semibold">RECHAZADOS</div>
                            <div className="col-span-2 font-semibold">TOTAL</div>
                          </div>

                          {stats
                            .slice()
                            .sort((a, b) => a.rol.localeCompare(b.rol))
                            .map((x) => {
                              const total = x.aceptados + x.rechazados;
                              return (
                                <div
                                  key={x.rol}
                                  className="grid grid-cols-12 px-3 py-2 text-sm border-t border-white/10"
                                >
                                  <div className="col-span-4 font-semibold text-gray-100">
                                    {x.rol}
                                  </div>
                                  <div className="col-span-3 text-emerald-200">{x.aceptados}</div>
                                  <div className="col-span-3 text-rose-200">{x.rechazados}</div>
                                  <div className="col-span-2 text-gray-100">{total}</div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    </div>

                    {/* GRID: Pies por rol */}
                    <div className="mt-6">
                      <p className="text-sm text-gray-200 mb-3 font-semibold">
                        Donut por tipo de usuario
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                        {stats
                          .slice()
                          .sort((a, b) => a.rol.localeCompare(b.rol))
                          .map((x) => {
                            const total = x.aceptados + x.rechazados;
                            const pctA = total > 0 ? Math.round((x.aceptados / total) * 100) : 0;

                            const data = {
                              labels: ["Aceptados", "Rechazados"],
                              datasets: [
                                {
                                  data: [x.aceptados, x.rechazados],
                                  backgroundColor: [
                                    "rgba(52, 211, 153, 0.85)",
                                    "rgba(251, 113, 133, 0.85)",
                                  ],
                                  borderColor: [
                                    "rgba(52, 211, 153, 1)",
                                    "rgba(251, 113, 133, 1)",
                                  ],
                                  borderWidth: 1,
                                  hoverOffset: 6,
                                },
                              ],
                            };

                            const options = {
                              responsive: true,
                              plugins: {
                                legend: { display: false },
                                tooltip: {
                                  callbacks: {
                                    label: (ctx: any) => {
                                      const val = Number(ctx?.raw ?? 0);
                                      const pct = total > 0 ? Math.round((val / total) * 100) : 0;
                                      return `${ctx.label}: ${val} (${pct}%)`;
                                    },
                                  },
                                },
                              },
                            };

                            return (
                              <div
                                key={x.rol}
                                className="rounded-2xl border border-white/10 bg-white/5 p-5"
                              >
                                <div className="flex items-start justify-between mb-2">
                                  <div>
                                    <p className="font-bold text-gray-100">{x.rol}</p>
                                    <p className="text-xs text-gray-300">
                                      Total: <b className="text-gray-100">{total}</b> · Aceptados{" "}
                                      <b className="text-emerald-200">{pctA}%</b>
                                    </p>
                                  </div>

                                  <span className="text-xs rounded-full bg-black/25 border border-white/10 px-3 py-1">
                                    {x.aceptados} / {x.rechazados}
                                  </span>
                                </div>

                                <div className="h-[180px] flex items-center justify-center">
                                  <Pie data={data} options={options as any} />
                                </div>

                                <div className="mt-3 flex items-center justify-between text-xs text-gray-300">
                                  <span className="flex items-center gap-2">
                                    <span className="inline-block w-3 h-3 rounded bg-emerald-400/80" />
                                    Aceptados: <b className="text-gray-100">{x.aceptados}</b>
                                  </span>
                                  <span className="flex items-center gap-2">
                                    <span className="inline-block w-3 h-3 rounded bg-rose-400/80" />
                                    Rechazados: <b className="text-gray-100">{x.rechazados}</b>
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </>
                )}
                </div>
              </>
            )}
            {tab === "destinos_mas_utilizados" && !isLoading && !error && (
  <>
    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold">Destinos más utilizados</h1>
        <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1">
          Destinos distintos: <b>{destinos.length}</b>
        </span>
        <span className="rounded-full bg-blue-500/15 border border-blue-400/20 px-3 py-1">
          Total usos: <b>{totalUsosDestinos}</b>
        </span>
      </div>
    </div>
          <div ref={pdfRef}>

    {destinos.length === 0 ? (
      <div className="mt-6 text-sm text-gray-200">No hay datos para graficar.</div>
    ) : (
      <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5">
        <p className="text-sm text-gray-200 mb-3 font-semibold">
          Ranking (mayor a menor)
        </p>

        {/* contenedor con scroll si son muchos */}
        <div className="w-full overflow-x-auto">
          <div className="min-w-[700px] h-[520px]">
            <Bar data={barDestinosData} options={barDestinosOptions as any} />
          </div>
        </div>

        {/* mini tabla top */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-white/10 bg-black/20 p-4">
            <p className="text-sm font-semibold text-gray-200 mb-2">Top 5</p>
            <div className="space-y-2">
              {destinos.slice(0, 5).map((x, i) => (
                <div key={x.destino} className="flex items-center justify-between text-sm">
                  <span className="text-gray-100">
                    #{i + 1} {x.destino}
                  </span>
                  <span className="text-blue-200 font-semibold">{x.total}</span>
                </div>
              ))}
            </div>
          </div>

        
        </div>
      </div>
    )}
    </div>
  </>
)}


{tab === "resumen_reportes" && !loadingResumen && !errorResumen && (
  <>
    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold">
          Resumen de reportes emitidos y estado
        </h1>
         <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
      </div>

     
    </div>
          <div ref={pdfRef}>

    {resumenReportes.length === 0 ? (
      <div className="mt-6 text-sm text-gray-200">No hay datos para mostrar.</div>
    ) : (
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-sm text-gray-200 mb-3 font-semibold">Distribución por estado</p>
          <div className="h-[280px]">
            <Pie data={pieResumenData} options={pieResumenOptions as any} />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-sm text-gray-200 mb-3 font-semibold">Detalle</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {resumenReportes.map((x) => (
              <div
                key={x.estado}
                className="rounded-2xl border border-white/10 bg-black/20 p-4"
              >
                <p className="text-xs text-gray-300">ESTADO</p>
                <p className="text-lg font-bold text-gray-100">{x.estado}</p>

                <div className="mt-2 flex items-center justify-between">
                  <span className="text-sm text-gray-300">Cantidad</span>
                  <span className="text-xl font-extrabold text-white">{x.cantidad}</span>
                </div>

                <div className="mt-2 text-xs text-gray-300">
                  {totalReportes > 0
                    ? `Participación: ${Math.round((x.cantidad / totalReportes) * 100)}%`
                    : "Participación: 0%"}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )}
    </div>
  </>
)}
{tab === "usuarios_gastaron" && (
  <>
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold">Historial: usuarios que han gastado</h1>
        <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1">
          Usuarios: <b className="text-gray-100">{totUGUsuarios}</b>
        </span>
        <span className="rounded-full bg-blue-500/15 border border-blue-400/20 px-3 py-1">
          Compras: <b className="text-gray-100">{totUGCompras}</b>
        </span>
        <span className="rounded-full bg-emerald-500/15 border border-emerald-400/20 px-3 py-1">
          Total gastado: <b className="text-gray-100">{moneyGTQ(totUGGastado)}</b>
        </span>
      </div>
    </div>

    {/* Buscador */}
    <div className="mt-4 w-full sm:w-[520px]">
      <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2">
        <MagnifyingGlassIcon className="w-5 h-5 text-gray-300" />
        <input
          value={qUG}
          onChange={(e) => setQUG(e.target.value)}
          className="w-full bg-transparent outline-none text-sm text-white placeholder:text-gray-400"
          placeholder="Buscar por nombre, email o id..."
        />
      </div>
    </div>
              <div ref={pdfRef}>


    {loadingUG && <div className="mt-4 text-sm text-gray-200">Cargando...</div>}

    {errorUG && (
      <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
        <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
        <p className="text-red-100 text-sm">{errorUG}</p>
      </div>
    )}

    {!loadingUG && !errorUG && usuariosGastaronFiltrados.length === 0 && (
      <div className="mt-6 text-sm text-gray-200">No hay usuarios con esos filtros.</div>
    )}

    {!loadingUG && !errorUG && usuariosGastaronFiltrados.length > 0 && (
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4">
        {/* Donut */}
       <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
  <div className="mb-3 flex items-center justify-between gap-3">
    <p className="text-sm text-gray-200 font-semibold">
      Distribución del gasto por usuario
    </p>

    <span className="text-xs text-gray-300">
      Total: {moneyGTQ(totUGGastado)}
    </span>
  </div>

  {usuariosGastaronFiltrados.length === 0 ? (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-gray-200">
      No hay datos para mostrar.
    </div>
  ) : usuariosGastaronFiltrados.length === 1 ? (
    (() => {
      const u = usuariosGastaronFiltrados[0];
      const total = Number(u.total_gastado ?? 0) || 0;
      const compras = Number(u.cantidad_compras ?? 0) || 0;

      return (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-100">
                {u.nombre} {u.apellido}
                <span className="text-xs text-gray-300"> (#{u.id_usuario})</span>
              </p>
              <p className="text-xs text-gray-300">{u.email}</p>
            </div>

            <div className="text-right">
              <p className="text-sm font-semibold text-gray-100">{moneyGTQ(total)}</p>
              <p className="text-xs text-gray-300">{compras} compra(s)</p>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs text-gray-300 mb-2">
              Representa el <span className="text-gray-100 font-semibold">100%</span> del gasto .
            </p>

            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div className="h-full w-full bg-white/30" />
            </div>
          </div>
        </div>
      );
    })()
  ) : (
    <div className="h-[300px]">
      <Pie data={pieUGData} options={pieUGOptions as any} />
    </div>
  )}

  {usuariosGastaronFiltrados.length > 1 && (
    <p className="mt-2 text-xs text-gray-300">
      Tip: filtrá por nombre/correo para ver menos usuarios y que la gráfica sea más legible.
    </p>
  )}
</div>


        {/* Tabla */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-sm text-gray-200 mb-3 font-semibold">Detalle</p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-gray-200/90">
                <tr className="border-b border-white/10">
                  <th className="text-left py-2 pr-3">ID</th>
                  <th className="text-left py-2 pr-3">Usuario</th>
                  <th className="text-left py-2 pr-3">Email</th>
                  <th className="text-right py-2 pl-3">Compras</th>
                  <th className="text-right py-2 pl-3">Total gastado</th>
                </tr>
              </thead>
              <tbody className="text-gray-100">
                {usuariosGastaronFiltrados.map((u) => (
                  <tr key={u.id_usuario} className="border-b border-white/5">
                    <td className="py-2 pr-3">#{u.id_usuario}</td>
                    <td className="py-2 pr-3 font-semibold">
                      {u.nombre} {u.apellido}
                    </td>
                    <td className="py-2 pr-3 text-gray-200">{u.email}</td>
                    <td className="py-2 pl-3 text-right">{u.cantidad_compras}</td>
                    <td className="py-2 pl-3 text-right font-bold text-emerald-200">
                      {moneyGTQ(u.total_gastado)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

         
        </div>
      </div>
    )}
    </div>
  </>
)}

{tab === "historial_vuelos" && (
  <>
    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold">Historial de vuelos</h1>
        <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
      </div>
    </div>
          <div ref={pdfRef}>

    {loadingHV && <div className="mt-4 text-sm text-gray-200">Cargando...</div>}

    {errorHV && (
      <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
        <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
        <p className="text-red-100 text-sm">{errorHV}</p>
      </div>
    )}

    {!loadingHV && !errorHV && (
      <>
        {/* Cards */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL VENTAS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{moneyGTQ(totVuelos.total_ventas)}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">ASIENTOS VENDIDOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{totVuelos.total_asientos_vendidos}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL VUELOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{totVuelos.total_vuelos}</p>
          </div>
        </div>

        {/* Buscador + filtros */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_220px_260px] gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2">
            <MagnifyingGlassIcon className="w-5 h-5 text-gray-300" />
            <input
              value={qHV}
              onChange={(e) => setQHV(e.target.value)}
              className="w-full bg-transparent outline-none text-sm text-white placeholder:text-gray-400"
              placeholder="Buscar por vuelo, ruta, aerolínea, estado o fecha..."
            />
          </div>

          <select
            value={fEstadoHV}
            onChange={(e) => setFEstadoHV(e.target.value)}
            className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
          >
            {estadosHV.map((x) => (
              <option key={x} value={x} className="text-black">{x}</option>
            ))}
          </select>

          <select
            value={fAerolineaHV}
            onChange={(e) => setFAerolineaHV(e.target.value)}
            className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
          >
            {aerolineasHV.map((x) => (
              <option key={x} value={x} className="text-black">{x}</option>
            ))}
          </select>
        </div>

        {histVuelosFiltrados.length === 0 ? (
          <div className="mt-6 text-sm text-gray-200">No hay vuelos con esos filtros.</div>
        ) : (
          <div className="mt-6 space-y-4">
            {histVuelosFiltrados.map((v) => (
              <div key={`${v.id_vuelo}-${v.fecha_compra}`} className="bg-white/5 rounded-2xl p-4 border border-white/10">
                <div className="flex flex-col gap-1">
                  <p className="text-lg font-semibold">
                    {v.origen} → {v.destino}{" "}
                    <span className="text-gray-300 font-normal">· Vuelo #{v.id_vuelo}</span>
                  </p>

                  <p className="text-sm text-gray-300">
                    Aerolínea: <span className="text-gray-100">{v.nombre_aerolinea}</span>{" "}
                    · Estado: <span className="text-gray-100">{String(v.estado ?? "").toUpperCase()}</span>
                  </p>

                  <p className="text-sm text-gray-300">
                    Salida: <span className="text-gray-100">{fechaCorta(v.fecha_salida)}</span>{" "}
                    · Llegada: <span className="text-gray-100">{fechaCorta(v.fecha_llegada)}</span>
                  </p>

                  <p className="text-sm text-gray-300">
                    Precio: <span className="text-gray-100">{moneyGTQ(v.precio)}</span>{" "}
                    · Vendidos: <span className="text-gray-100">{v.cantidad_vendida}</span>{" "}
                    · Total: <span className="text-blue-200 font-bold">{moneyGTQ(v.total_ventas)}</span>
                  </p>

                  <p className="text-xs text-gray-300/80">
                    Fecha compra: {fechaCorta(v.fecha_compra)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </>
    )}
    </div>
  </>
)}
{tab === "historial_alojamientos" && (
  <>
    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold">Historial de alojamientos</h1>
        <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
      </div>
    </div>
          <div ref={pdfRef}>

    {loadingHA && <div className="mt-4 text-sm text-gray-200">Cargando...</div>}

    {errorHA && (
      <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
        <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
        <p className="text-red-100 text-sm">{errorHA}</p>
      </div>
    )}

    {!loadingHA && !errorHA && (
      <>
        {/* Cards */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL VENTAS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{moneyGTQ(totAlojs.total_ventas)}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">RESERVAS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{totAlojs.total_reservas}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">NOCHES</p>
            <p className="text-2xl font-extrabold text-white mt-1">{totAlojs.total_noches}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">ALOJAMIENTOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{totAlojs.total_alojamientos}</p>
          </div>
        </div>

        {/* Buscador + filtros */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_240px_260px] gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2">
            <MagnifyingGlassIcon className="w-5 h-5 text-gray-300" />
            <input
              value={qHA}
              onChange={(e) => setQHA(e.target.value)}
              className="w-full bg-transparent outline-none text-sm text-white placeholder:text-gray-400"
              placeholder="Buscar por alojamiento, destino, socio o fecha..."
            />
          </div>

          <select
            value={fDestinoHA}
            onChange={(e) => setFDestinoHA(e.target.value)}
            className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
          >
            {destinosHA.map((x) => (
              <option key={x} value={x} className="text-black">{x}</option>
            ))}
          </select>

          <select
            value={fSocioHA}
            onChange={(e) => setFSocioHA(e.target.value)}
            className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
          >
            {sociosHA.map((x) => (
              <option key={x} value={x} className="text-black">{x}</option>
            ))}
          </select>
        </div>

        {histAlojsFiltrados.length === 0 ? (
          <div className="mt-6 text-sm text-gray-200">No hay alojamientos con esos filtros.</div>
        ) : (
          <div className="mt-6 space-y-4">
            {histAlojsFiltrados.map((a) => (
              <div key={`${a.id_alojamiento}-${a.fecha_compra}`} className="bg-white/5 rounded-2xl p-4 border border-white/10">
                <div className="flex flex-col gap-1">
                  <p className="text-lg font-semibold">
                    {a.nombre_alojamiento}{" "}
                    <span className="text-gray-300 font-normal">· #{a.id_alojamiento}</span>
                  </p>

                  <p className="text-sm text-gray-300">
                    Destino: <span className="text-gray-100">{a.destino}</span>{" "}
                    · Precio/noche: <span className="text-gray-100">{moneyGTQ(a.precio_noche)}</span>
                  </p>

                  <p className="text-sm text-gray-300">
                    Socio:{" "}
                    <span className="text-gray-100">
                      {a.nombre_socio} {a.apellido_socio} (#{a.id_socio})
                    </span>
                  </p>

                  <p className="text-sm text-gray-300">
                    Reservas: <span className="text-gray-100">{a.cantidad_reservas}</span>{" "}
                    · Noches: <span className="text-gray-100">{a.total_noches}</span>{" "}
                    · Total: <span className="text-blue-200 font-bold">{moneyGTQ(a.total_ventas)}</span>
                  </p>

                  <p className="text-xs text-gray-300/80">
                    Fecha compra: {fechaCorta(a.fecha_compra)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </>
    )}
    </div>
  </>
)}
{tab === "destinos_visitados" && (
  <>
    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold">Gráfica: destinos más visitados</h1>
        <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
      </div>
    </div>

    {loadingDV && <div className="mt-4 text-sm text-gray-200">Cargando...</div>}

    {errorDV && (
      <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
        <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
        <p className="text-red-100 text-sm">{errorDV}</p>
      </div>
    )}

    {!loadingDV && !errorDV && (
      <>
        {/* Cards */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">DESTINOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">
              {destinosVisitadosFiltrados.length}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL VISITAS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{totDV.total_visitas}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL VENTAS</p>
            <p className="text-2xl font-extrabold text-white mt-1">
              {moneyGTQ(totDV.total_ventas)}
            </p>
          </div>
        </div>

        {/* Buscador + filtro tipo */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2">
            <MagnifyingGlassIcon className="w-5 h-5 text-gray-300" />
            <input
              value={qDV}
              onChange={(e) => setQDV(e.target.value)}
              className="w-full bg-transparent outline-none text-sm text-white placeholder:text-gray-400"
              placeholder="Buscar destino o tipo de servicio..."
            />
          </div>

          <select
            value={fTipoDV}
            onChange={(e) => setFTipoDV(e.target.value)}
            className="rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-sm outline-none"
          >
            {tiposDV.map((x) => (
              <option key={x} value={x} className="text-black">{x}</option>
            ))}
          </select>
        </div>
          <div ref={pdfRef}>

        {destinosVisitadosFiltrados.length === 0 ? (
          <div className="mt-6 text-sm text-gray-200">No hay datos con esos filtros.</div>
        ) : (
          <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-sm font-semibold text-gray-200 mb-3">
              Visitas por destino
            </p>

            <div className="h-[380px] w-full">
              <Bar data={barDestinosData2} options={barDestinosOptions2 as any} />
            </div>

            <p className="mt-3 text-xs text-gray-300">
              Tip: pasa el mouse sobre una barra para ver ventas y tipo de servicio.
            </p>
          </div>
        )}
        </div>
      </>
    )}
  </>
)}
{tab === "uso_clientes" && (
  <>
    <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="text-2xl font-bold">Gráfica: uso de clientes</h1>
        <button onClick={descargarPDF} className="rounded-xl bg-white/10 border border-white/15 px-4 py-2">
                        Descargar PDF
        </button>
      </div>
    </div>
          <div ref={pdfRef}>

    {loadingUC && <div className="mt-4 text-sm text-gray-200">Cargando...</div>}

    {errorUC && (
      <div className="mt-4 flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
        <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
        <p className="text-red-100 text-sm">{errorUC}</p>
      </div>
    )}

    {!loadingUC && !errorUC && (
      <>
        {/* Cards */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">TOTAL CLIENTES</p>
            <p className="text-2xl font-extrabold text-white mt-1">{usoClientes.total_clientes}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">SOLO VUELOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{usoClientes.solo_vuelos}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">SOLO ALOJAMIENTO</p>
            <p className="text-2xl font-extrabold text-white mt-1">{usoClientes.solo_alojamiento}</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs text-gray-300">AMBOS</p>
            <p className="text-2xl font-extrabold text-white mt-1">{usoClientes.ambos}</p>
          </div>
        </div>

        {/* Chart + explicación */}
<div className="mt-6 grid grid-cols-1 gap-4">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-sm font-semibold text-gray-200 mb-3">
              Distribución de clientes por tipo de reserva
            </p>
            <div className="h-[320px] w-full">
              <Pie data={usoClientesPieData} options={usoClientesPieOptions as any} />
            </div>
          </div>

        
        </div>
      </>
    )}
    </div>
  </>
)}


          </main>
        </div>
      </div>
    </div>
  );
};

export default ReportesAdmin;
