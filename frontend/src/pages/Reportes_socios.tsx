import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";
import {
  ArrowLeftIcon,
  ChatBubbleLeftRightIcon,
  ChartBarIcon,
  ArrowDownTrayIcon,
  ChevronDownIcon,
} from "@heroicons/react/24/outline";

type Alojamiento = {
  id_alojamiento: number;
  nombre: string;
};

type AlojamientoCompleto = {
  id_alojamiento: number;
  nombre: string;
  destino: string;
  precio_noche: number;
  id_socio: number;
  capacidad: number;
  descripcion: string;
  estado: string;
  fotos: string[];
};

type ReporteUsuario = {
  id_reporte: number;
  motivo: string;
  estado: string;
  fecha: string;
  cliente: {
    id_usuario: number;
    nombre: string;
    apellido: string;
  };
  evidencias?: Array<{
    tipo: string;
    base64: string;
  }>;
};

type ComentarioRow = {
  fecha?: string;
  cliente: string;
  calificacion?: number;
  comentario?: string;
  respuesta?: string;
  fecha_respuesta?: string;
};

type UsoRow = {
  cliente: string;
  inicio: string;
  fin: string;
  noches: number;
  calificacion?: number;
  comentario?: string;
  respuesta?: string;
};

type UsoApi = {
  usuario: {
    id_usuario: number;
    nombre: string;
    apellido: string;
  };
  estadia: {
    fecha_inicio: string;
    fecha_fin: string;
    duracion_dias: number;
  };
  resena?: {
    calificacion: number;
    comentario: string;
    fecha: string;
    respuesta_socio?: {
      comentario: string;
      fecha: string;
    };
  };
};
type ComentarioApi = {
  usuario: {
    id_usuario: number;
    nombre: string;
    apellido: string;
  };
  comentario: string;
  fecha: string;
  calificacion: number;
  respuesta?: {
    comentario: string;
    fecha: string;
  };
};

const API = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000"; // <-- AJUSTA

const ReportesSocios: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();
  const idSocio = (user as any)?.id_socio ?? (user as any)?.id;

  type Socio = {
    id_socio?: string | number;
    nombre?: string;
    apellido?: string;
    email?: string;
    telefono?: string;
    estado_usuario?: string;
    estado_socio?: string;
    cui?: string;
    genero?: string;
    foto_perfil?: string;
  };

  const [socioData, setSocioData] = useState<Socio | null>(null);

  const [alojamientosDisponibles, setAlojamientosDisponibles] = useState<
    AlojamientoCompleto[]
  >([]);
  const [idAlojamientoReportes, setIdAlojamientoReportes] = useState<
    number | ""
  >("");
  const [reportesUsuarios, setReportesUsuarios] = useState<ReporteUsuario[]>(
    []
  );
  const [loadingReportes, setLoadingReportes] = useState(false);
  const [errorReportes, setErrorReportes] = useState<string>("");

  const cardClass =
    "rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-6 shadow-[0_20px_60px_rgba(0,0,0,0.25)]";

  const inputClass =
    "w-full rounded-xl bg-white/10 border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/50 outline-none focus:ring-2 focus:ring-emerald-300/30";

  const [alojamientos, setAlojamientos] = useState<Alojamiento[]>([]);
  const [idAlojamiento, setIdAlojamiento] = useState<number | "">("");

  const [tab, setTab] = useState<"comentarios" | "usos">("comentarios");

  const [comentarios, setComentarios] = useState<ComentarioRow[]>([]);
  console.log(comentarios);
  const [usos, setUsos] = useState<UsoRow[]>([]);

  const [loadingAlo, setLoadingAlo] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState<string>("");

  const [loadingGanancias, setLoadingGanancias] = useState(false);
  const [gananciasData, setGananciasData] = useState<any>(null);
  const [errorGanancias, setErrorGanancias] = useState<string>("");

  useEffect(() => {
    const cargarAlojamientos = async () => {
      try {
        const resp = await fetch(
          `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/ver/alojamientos/${idSocio}`
        );
        const json = await resp.json();

        if (!resp.ok) {
          console.error("Respuesta no ok:", json);
          return;
        }

        const lista = Array.isArray(json.data) ? json.data : [];
        setAlojamientos(lista);
      } catch (error) {
        console.error("Error al cargar alojamientos", error);
      }
    };

    cargarAlojamientos();
  }, [idSocio]);

  useEffect(() => {
    const run = async () => {
      if (!idAlojamiento) return;

      try {
        setLoadingData(true);
        setError("");

        const [resComentarios, resUsos] = await Promise.all([
          fetch(`${API}/alojamientos_reporte_comentarios/${idAlojamiento}`),
          fetch(`${API}/alojamientos_usos/${idAlojamiento}`),
        ]);

        const jUso = await resUsos.json();
        const jComentarios = await resComentarios.json();

        if (!resComentarios.ok) {
          throw new Error("Error cargando comentarios");
        }

        const comentariosApi = (jComentarios?.resenas ?? []) as ComentarioApi[];

        const mappedComentarios: ComentarioRow[] = comentariosApi.map((c) => ({
          fecha: c.fecha,
          cliente: `${c.usuario.nombre} ${c.usuario.apellido}`,
          calificacion: c.calificacion,
          comentario: c.comentario,
          respuesta: c.respuesta?.comentario,
          fecha_respuesta: c.respuesta?.fecha,
        }));

        setComentarios(mappedComentarios);

        if (!resUsos.ok) {
          throw new Error("Error cargando usos");
        }

        const usosApi: UsoApi[] = jUso?.usos ?? [];

        const mappedUsos: UsoRow[] = usosApi.map((u) => ({
          cliente: `${u.usuario.nombre} ${u.usuario.apellido}`,
          inicio: u.estadia.fecha_inicio,
          fin: u.estadia.fecha_fin,
          noches: u.estadia.duracion_dias,
          calificacion: u.resena?.calificacion,
          comentario: u.resena?.comentario,
          respuesta: u.resena?.respuesta_socio?.comentario,
        }));

        setUsos(mappedUsos);
      } catch (e: any) {
        setError(e?.message || "Error cargando reportes");
      } finally {
        setLoadingData(false);
      }
    };

    run();
  }, [idAlojamiento]);

  const alojamientoSeleccionado = useMemo(() => {
    if (!idAlojamiento) return null;
    return alojamientos.find((a) => a.id_alojamiento === idAlojamiento) ?? null;
  }, [alojamientos, idAlojamiento]);

  const cargarGanancias = async () => {
    try {
      setLoadingGanancias(true);
      setErrorGanancias("");
      const resp = await fetch(
        `${API}/ganancias_alojamiento?id_socio=${idSocio}`
      );
      const json = await resp.json();

      if (!resp.ok) {
        setErrorGanancias("Error al cargar ganancias");
        return;
      }

      setGananciasData(json);
    } catch (e: any) {
      setErrorGanancias("Error al conectar con el servidor");
    } finally {
      setLoadingGanancias(false);
    }
  };

  // Cargar datos del socio desde backend para usar en el PDF
  useEffect(() => {
    const cargarSocio = async () => {
      if (!idSocio) return;
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        const headers: any = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;

        const resp = await fetch(
          `${API}/socios/${encodeURIComponent(String(idSocio))}`,
          {
            headers,
          }
        );
        const json = await resp.json();
        if (resp.ok && json?.data) {
          setSocioData(json.data as Socio);
        } else {
          console.warn("No se pudo cargar datos del socio:", json);
        }
      } catch (err) {
        console.error("Error cargando socio:", err);
      }
    };

    cargarSocio();
  }, [idSocio]);

  // Cargar alojamientos disponibles para el socio
  useEffect(() => {
    const cargarAlojamientosDisponibles = async () => {
      if (!idSocio) return;
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        const headers: any = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;

        const resp = await fetch(`${API}/socio/alojamientos/verTodos`, {
          headers,
        });
        const json = await resp.json();

        if (resp.ok && Array.isArray(json.data)) {
          // Filtrar solo alojamientos del socio logueado
          const filtered = json.data.filter(
            (alo: any) => alo.id_socio === Number(idSocio)
          );
          setAlojamientosDisponibles(filtered as AlojamientoCompleto[]);
        }
      } catch (err) {
        console.error("Error cargando alojamientos:", err);
      }
    };

    cargarAlojamientosDisponibles();
  }, [idSocio]);

  // Cargar reportes del alojamiento seleccionado
  useEffect(() => {
    const cargarReportesAlojamiento = async () => {
      if (!idAlojamientoReportes) {
        setReportesUsuarios([]);
        return;
      }

      try {
        setLoadingReportes(true);
        setErrorReportes("");

        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        const headers: any = { "Content-Type": "application/json" };
        if (token) headers.Authorization = `Bearer ${token}`;

        const resp = await fetch(
          `${API}/reportes_de_usuarios_a_alojamiento/${encodeURIComponent(
            String(idAlojamientoReportes)
          )}`,
          { headers }
        );
        const json = await resp.json();

        if (resp.ok && Array.isArray(json.reportes)) {
          setReportesUsuarios(json.reportes as ReporteUsuario[]);
        } else {
          setReportesUsuarios([]);
        }
      } catch (err) {
        console.error("Error cargando reportes:", err);
        setErrorReportes("Error cargando reportes");
      } finally {
        setLoadingReportes(false);
      }
    };

    cargarReportesAlojamiento();
  }, [idAlojamientoReportes]);

  const generarPDF = async () => {
    if (!gananciasData) return;

    const { jsPDF } = await import("jspdf");
    const html2canvas = (await import("html2canvas")).default;

    // Crear un contenedor temporal invisible con estilo profesional
    const tempDiv = document.createElement("div");
    tempDiv.style.position = "absolute";
    tempDiv.style.left = "-9999px";
    tempDiv.style.width = "210mm";
    tempDiv.style.backgroundColor = "#ffffff";
    tempDiv.style.padding = "30px";
    tempDiv.style.fontFamily = "Arial, sans-serif";
    tempDiv.style.color = "#333333";

    // Header profesional
    const header = document.createElement("div");
    header.style.borderBottom = "3px solid #059669";
    header.style.paddingBottom = "20px";
    header.style.marginBottom = "30px";
    header.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
        <h1 style="margin: 0; font-size: 28px; color: #059669; font-weight: bold;">BKNG-HUB</h1>
        <div style="text-align: right; font-size: 12px; color: #666;">
          <p style="margin: 0;"><strong>Fecha:</strong> ${new Date().toLocaleDateString(
            "es-ES"
          )}</p>
        </div>
      </div>
      <h2 style="margin: 10px 0 0 0; font-size: 18px; color: #333;">Reporte de Ganancias por Alojamiento</h2>
    `;
    tempDiv.appendChild(header);

    // Información del socio
    const infoDiv = document.createElement("div");
    infoDiv.style.marginBottom = "30px";
    infoDiv.style.padding = "15px";
    infoDiv.style.backgroundColor = "#f0fdf4";
    infoDiv.style.borderRadius = "8px";
    infoDiv.style.borderLeft = "4px solid #059669";
    const displayName = socioData?.nombre ?? user?.name ?? "N/A";
    const displayEmail = socioData?.email ?? (user as any)?.email ?? "N/A";
    infoDiv.innerHTML = `
      <p style="margin: 0 0 5px 0; font-size: 13px;"><strong>Socio:</strong> ${displayName}</p>
      <p style="margin: 0; font-size: 13px;"><strong>Email:</strong> ${displayEmail}</p>
    `;
    tempDiv.appendChild(infoDiv);

    // Cards de resumen
    const cardsDiv = document.createElement("div");
    cardsDiv.style.display = "grid";
    cardsDiv.style.gridTemplateColumns = "1fr 1fr 1fr";
    cardsDiv.style.gap = "15px";
    cardsDiv.style.marginBottom = "30px";

    const createCard = (
      titulo: string,
      monto: number | string,
      color: string
    ): HTMLDivElement => {
      const card = document.createElement("div");
      card.style.border = `2px solid ${color}`;
      card.style.borderRadius = "8px";
      card.style.padding = "15px";
      card.style.textAlign = "center";
      const value = Number(monto || 0).toFixed(2);
      card.innerHTML = `
        <p style="margin: 0 0 8px 0; font-size: 12px; color: #666; text-transform: uppercase; letter-spacing: 0.5px;"><strong>${titulo}</strong></p>
        <p style="margin: 0; font-size: 22px; color: ${color}; font-weight: bold;">Q ${value}</p>
      `;
      return card;
    };

    cardsDiv.appendChild(
      createCard(
        "Total General",
        gananciasData.ganancia_total_general || 0,
        "#059669"
      )
    );
    cardsDiv.appendChild(
      createCard(
        "Tu Ganancia (80%)",
        gananciasData.ganancia_socio_80 || 0,
        "#0891b2"
      )
    );
    cardsDiv.appendChild(
      createCard(
        "BKNG-HUB (20%)",
        gananciasData.ganancia_BKNGHUB_20 || 0,
        "#f59e0b"
      )
    );
    tempDiv.appendChild(cardsDiv);

    // Tabla de alojamientos
    const tableDiv = document.createElement("div");
    tableDiv.style.marginBottom = "30px";

    const table = document.createElement("table");
    table.style.width = "100%";
    table.style.borderCollapse = "collapse";
    table.style.fontSize = "12px";

    // Header de tabla
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    headerRow.style.backgroundColor = "#059669";
    headerRow.style.color = "#ffffff";

    const headers = [
      "Alojamiento",
      "Cantidad de Ventas",
      "Ganancia Total",
      "Tu 80%",
      "BKNG-HUB 20%",
    ];
    headers.forEach((header) => {
      const th = document.createElement("th");
      th.textContent = header;
      th.style.padding = "12px";
      th.style.textAlign = "left";
      th.style.fontWeight = "bold";
      th.style.borderBottom = "2px solid #059669";
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    // Body de tabla
    const tbody = document.createElement("tbody");
    gananciasData.alojamientos.forEach((alo: any, idx: number) => {
      const row = document.createElement("tr");
      row.style.backgroundColor = idx % 2 === 0 ? "#ffffff" : "#f9fafb";
      row.style.borderBottom = "1px solid #e5e7eb";

      const total = Number(alo.ganancia_total || 0);
      const tu80 = Number(total * 0.8 || 0);
      const bkng20 = Number(total * 0.2 || 0);

      const cells = [
        alo.nombre,
        alo.cantidad_ventas,
        `Q ${total.toFixed(2)}`,
        `Q ${tu80.toFixed(2)}`,
        `Q ${bkng20.toFixed(2)}`,
      ];

      cells.forEach((cell, cellIdx) => {
        const td = document.createElement("td");
        td.textContent = cell;
        td.style.padding = "10px 12px";
        td.style.textAlign = cellIdx === 0 ? "left" : "right";
        td.style.fontWeight = cellIdx > 0 ? "500" : "normal";
        row.appendChild(td);
      });

      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    tableDiv.appendChild(table);
    tempDiv.appendChild(tableDiv);

    // Footer
    const footer = document.createElement("div");
    footer.style.borderTop = "1px solid #e5e7eb";
    footer.style.paddingTop = "20px";
    footer.style.marginTop = "20px";
    footer.style.fontSize = "11px";
    footer.style.color = "#666";
    footer.style.textAlign = "center";
    footer.innerHTML = `
      <p style="margin: 5px 0;">
        <strong>BKNG-HUB - Plataforma de Ganancias</strong><br>
        Este reporte fue generado automáticamente el ${new Date().toLocaleString(
          "es-ES"
        )}
      </p>
      <p style="margin: 5px 0; font-size: 10px; color: #999;">
        Distribución: 80% Socio / 20% BKNG-HUB
      </p>
    `;
    tempDiv.appendChild(footer);

    document.body.appendChild(tempDiv);

    // Capturar y convertir a PDF
    const canvas = await html2canvas(tempDiv, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
    });

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const imgWidth = 210;
    const pageHeight = 297;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let heightLeft = imgHeight;
    let position = 0;

    const imgData = canvas.toDataURL("image/png");
    pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(`reporte_ganancias_${new Date().toISOString().split("T")[0]}.pdf`);

    // Limpiar
    document.body.removeChild(tempDiv);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
      <div className="mx-auto w-full max-w-6xl px-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-extrabold">
              Reportes de alojamientos
            </h1>
            <p className="text-sm text-white/70">
              Historial por alojamiento (comentarios y usos)
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/panel_socio")}
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
          >
            <ArrowLeftIcon className="h-5 w-5" />
            Volver
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={cardClass}>
            <h2 className="text-lg font-bold mb-3">Seleccionar alojamiento</h2>

            {loadingAlo ? (
              <p className="text-sm text-white/70">Cargando alojamientos...</p>
            ) : (
              <>
                <div className="relative">
                  <select
                    className="appearance-none w-full rounded-xl bg-emerald-800/30 border border-emerald-600/30 px-4 py-2.5 pr-10 text-sm text-white outline-none focus:ring-2 focus:ring-emerald-400/30"
                    value={idAlojamiento}
                    onChange={(e) =>
                      setIdAlojamiento(
                        e.target.value ? Number(e.target.value) : ""
                      )
                    }
                  >
                    <option value="">-- Seleccionar --</option>
                    {alojamientos.map((a) => (
                      <option
                        key={a.id_alojamiento}
                        value={a.id_alojamiento}
                        className="text-slate-900"
                      >
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon className="h-5 w-5 text-emerald-200 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {error && (
                  <div className="mt-4 rounded-xl bg-red-500/10 border border-red-300/20 p-3">
                    <p className="text-sm text-red-200">{error}</p>
                  </div>
                )}
              </>
            )}
          </div>

          <div className={`lg:col-span-2 ${cardClass}`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold">Historial</h2>

              <div className="inline-flex rounded-xl bg-white/10 border border-white/10 p-1">
                <button
                  onClick={() => setTab("comentarios")}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition ${
                    tab === "comentarios"
                      ? "bg-emerald-500/30"
                      : "hover:bg-white/10"
                  }`}
                >
                  <ChatBubbleLeftRightIcon className="h-5 w-5" />
                  Comentarios
                </button>
                <button
                  onClick={() => setTab("usos")}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition ${
                    tab === "usos" ? "bg-emerald-500/30" : "hover:bg-white/10"
                  }`}
                >
                  <ChartBarIcon className="h-5 w-5" />
                  Usos
                </button>
              </div>
            </div>

            {loadingData ? (
              <p className="text-sm text-white/70">Cargando datos...</p>
            ) : tab === "comentarios" ? (
              <div className="overflow-auto rounded-xl border border-white/10">
                <table className="min-w-full text-sm">
                  <thead className="bg-white/5">
                    <tr className="text-left">
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Cliente</th>
                      <th className="px-4 py-3">Calificación</th>
                      <th className="px-4 py-3">Comentario</th>
                      <th className="px-4 py-3">Respuesta</th>
                      <th className="px-4 py-3">Fecha Respuesta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comentarios.length === 0 ? (
                      <tr>
                        <td className="px-4 py-4 text-white/70" colSpan={4}>
                          No hay comentarios para este alojamiento.
                        </td>
                      </tr>
                    ) : (
                      comentarios.map((row, idx) => (
                        <tr key={idx} className="border-t border-white/10">
                          <td className="px-4 py-3 whitespace-nowrap">
                            {row.fecha ? row.fecha.split("T")[0] : "—"}
                          </td>
                          <td className="px-4 py-3">{row.cliente ?? "—"}</td>
                          <td className="px-4 py-3">
                            {row.calificacion ?? "—"}
                          </td>
                          <td className="px-4 py-3">{row.comentario ?? "—"}</td>
                          <td className="px-4 py-3">{row.respuesta ?? "—"}</td>
                          <td className="px-4 py-3">
                            {row.fecha_respuesta
                              ? row.fecha_respuesta.split("T")[0]
                              : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-auto rounded-xl border border-white/10">
                <table className="min-w-full text-sm">
                  <thead className="bg-white/5">
                    <tr className="text-left">
                      <th className="px-4 py-3">Cliente</th>

                      <th className="px-4 py-3">Fecha inicio</th>
                      <th className="px-4 py-3">Fecha fin</th>

                      <th className="px-4 py-3">Noches</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usos.length === 0 ? (
                      <tr>
                        <td className="px-4 py-4 text-white/70" colSpan={4}>
                          No hay datos de uso para este alojamiento.
                        </td>
                      </tr>
                    ) : (
                      usos.map((row, idx) => (
                        <tr key={idx} className="border-t border-white/10">
                          <td className="px-4 py-3 whitespace-nowrap">
                            {row.cliente ?? "—"}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {row.inicio ? row.inicio.split("T")[0] : "—"}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {row.fin ? row.fin.split("T")[0] : "—"}
                          </td>
                          <td className="px-4 py-3">{row.noches ?? 0}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* SECCIÓN DE REPORTES DE USUARIOS */}
        <div className="mt-8">
          <div className={cardClass}>
            <h2 className="text-lg font-bold mb-4">
              Reportes de Usuarios a Alojamientos
            </h2>

            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">
                Seleccionar Alojamiento
              </label>
              <div className="relative">
                <select
                  value={idAlojamientoReportes}
                  onChange={(e) =>
                    setIdAlojamientoReportes(
                      e.target.value ? Number(e.target.value) : ""
                    )
                  }
                  className="appearance-none w-full rounded-xl bg-emerald-800/30 border border-emerald-600/30 px-4 py-2.5 pr-10 text-sm text-white outline-none focus:ring-2 focus:ring-emerald-400/30"
                >
                  <option value="">-- Seleccionar --</option>
                  {alojamientosDisponibles.map((alo) => (
                    <option
                      key={alo.id_alojamiento}
                      value={alo.id_alojamiento}
                      className="text-slate-900"
                    >
                      {alo.nombre} - {alo.destino} - Q
                      {alo.precio_noche.toFixed(2)}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="h-5 w-5 text-emerald-200 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {errorReportes && (
              <div className="mb-4 rounded-xl bg-red-500/10 border border-red-300/20 p-3">
                <p className="text-sm text-red-200">{errorReportes}</p>
              </div>
            )}

            {loadingReportes ? (
              <p className="text-sm text-white/70">Cargando reportes...</p>
            ) : reportesUsuarios.length === 0 ? (
              <p className="text-sm text-white/70">
                {idAlojamientoReportes
                  ? "No hay reportes para este alojamiento."
                  : "Selecciona un alojamiento para ver los reportes."}
              </p>
            ) : (
              <div className="space-y-4">
                {reportesUsuarios.map((reporte) => (
                  <div
                    key={reporte.id_reporte}
                    className="rounded-xl bg-white/5 border border-white/10 p-4"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold text-white">
                          {reporte.cliente.nombre} {reporte.cliente.apellido}
                        </p>
                        <p className="text-xs text-white/50">
                          ID: {reporte.cliente.id_usuario}
                        </p>
                      </div>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          reporte.estado === "ENVIADO"
                            ? "bg-yellow-500/20 text-yellow-200"
                            : reporte.estado === "EN_REVISIÓN"
                            ? "bg-blue-500/20 text-blue-200"
                            : "bg-green-500/20 text-green-200"
                        }`}
                      >
                        {reporte.estado}
                      </span>
                    </div>

                    <p className="text-sm text-white/80 mb-2">
                      <strong>Motivo:</strong> {reporte.motivo}
                    </p>
                    <p className="text-xs text-white/60 mb-3">
                      Reportado el:{" "}
                      {new Date(reporte.fecha).toLocaleDateString("es-ES")}
                    </p>

                    {reporte.evidencias && reporte.evidencias.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/10">
                        <p className="text-xs font-semibold text-white/80 mb-2">
                          Evidencias:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {reporte.evidencias.map((ev, idx) => {
                            // El tipo contiene "FOTO" o el MIME type
                            const isImage =
                              ev.tipo.toLowerCase().includes("image") ||
                              ev.tipo.toLowerCase().includes("jpeg") ||
                              ev.tipo.toLowerCase().includes("png") ||
                              ev.tipo.toLowerCase().includes("jpg") ||
                              ev.tipo.toLowerCase().includes("foto");

                            // Construir el data URI con el tipo correcto
                            let mimeType = "image/jpeg"; // default
                            if (ev.tipo.toLowerCase().includes("png")) {
                              mimeType = "image/png";
                            } else if (ev.tipo.toLowerCase().includes("jpg")) {
                              mimeType = "image/jpg";
                            } else if (ev.tipo.toLowerCase().includes("jpeg")) {
                              mimeType = "image/jpeg";
                            }

                            const dataUri = `data:${mimeType};base64,${ev.base64}`;

                            return (
                              <div
                                key={idx}
                                className="rounded-lg overflow-hidden bg-white/5 border border-white/10"
                              >
                                {isImage ? (
                                  <img
                                    src={dataUri}
                                    alt={`Evidencia ${idx + 1}`}
                                    className="w-full h-40 object-cover cursor-pointer hover:opacity-80 transition"
                                    onClick={() => {
                                      const link = document.createElement("a");
                                      link.href = dataUri;
                                      // Extraer extensión según el tipo
                                      const ext = ev.tipo
                                        .toLowerCase()
                                        .includes("png")
                                        ? "png"
                                        : ev.tipo.toLowerCase().includes("jpg")
                                        ? "jpg"
                                        : "jpeg";
                                      link.download = `evidencia_${reporte.id_reporte}_${idx}.${ext}`;
                                      link.click();
                                    }}
                                  />
                                ) : (
                                  <div className="w-full h-40 flex items-center justify-center bg-white/5 text-white/50">
                                    <span className="text-xs">
                                      {ev.tipo.toUpperCase()}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* SECCIÓN DE GANANCIAS */}
        <div className="mt-8">
          <div className={cardClass}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold">Ganancias por Alojamiento</h2>
              <button
                onClick={cargarGanancias}
                disabled={loadingGanancias}
                className="rounded-xl bg-emerald-500/80 border border-emerald-300/30 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 transition disabled:opacity-50"
              >
                {loadingGanancias ? "Cargando..." : "Cargar Ganancias"}
              </button>
            </div>

            {errorGanancias && (
              <div className="mb-4 rounded-xl bg-red-500/10 border border-red-300/20 p-3">
                <p className="text-sm text-red-200">{errorGanancias}</p>
              </div>
            )}

            {gananciasData && (
              <div id="ganancias-table" className="space-y-6">
                {/* RESUMEN GENERAL */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                    <p className="text-xs text-white/70 mb-1">Total General</p>
                    <p className="text-2xl font-bold text-emerald-300">
                      Q
                      {gananciasData.ganancia_total_general?.toFixed(2) ||
                        "0.00"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                    <p className="text-xs text-white/70 mb-1">
                      Tu Ganancia (80%)
                    </p>
                    <p className="text-2xl font-bold text-blue-300">
                      Q{gananciasData.ganancia_socio_80?.toFixed(2) || "0.00"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                    <p className="text-xs text-white/70 mb-1">BKNG-HUB (20%)</p>
                    <p className="text-2xl font-bold text-amber-300">
                      Q{gananciasData.ganancia_BKNGHUB_20?.toFixed(2) || "0.00"}
                    </p>
                  </div>
                </div>

                {/* TABLA POR ALOJAMIENTO */}
                <div className="overflow-auto rounded-xl border border-white/10">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-white/5 border-b border-white/10">
                        <th className="px-4 py-3 text-left font-semibold text-white/90">
                          Alojamiento
                        </th>
                        <th className="px-4 py-3 text-center font-semibold text-white/90">
                          Ventas
                        </th>
                        <th className="px-4 py-3 text-right font-semibold text-white/90">
                          Ganancia Total
                        </th>
                        <th className="px-4 py-3 text-right font-semibold text-white/90">
                          Tu 80%
                        </th>
                        <th className="px-4 py-3 text-right font-semibold text-white/90">
                          BKNG-HUB 20%
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {gananciasData.alojamientos?.map(
                        (alo: any, idx: number) => (
                          <tr
                            key={idx}
                            className="border-b border-white/5 hover:bg-white/5 transition"
                          >
                            <td className="px-4 py-3 text-white/90">
                              {alo.nombre}
                            </td>
                            <td className="px-4 py-3 text-center text-white/90">
                              {alo.cantidad_ventas}
                            </td>
                            <td className="px-4 py-3 text-right text-white/90">
                              Q{alo.ganancia_total?.toFixed(2) || "0.00"}
                            </td>
                            <td className="px-4 py-3 text-right text-blue-300 font-semibold">
                              Q
                              {(alo.ganancia_total * 0.8)?.toFixed(2) || "0.00"}
                            </td>
                            <td className="px-4 py-3 text-right text-amber-300 font-semibold">
                              Q
                              {(alo.ganancia_total * 0.2)?.toFixed(2) || "0.00"}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {gananciasData && (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={generarPDF}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-500/80 border border-blue-300/30 px-4 py-2 text-sm font-semibold hover:bg-blue-500 transition"
                >
                  <ArrowDownTrayIcon className="h-5 w-5" />
                  Descargar PDF
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportesSocios;
