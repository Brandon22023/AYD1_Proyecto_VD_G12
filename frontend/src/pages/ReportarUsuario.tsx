import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftIcon,
  InformationCircleIcon,
  ExclamationTriangleIcon,
  PaperAirplaneIcon,
  XMarkIcon,

} from "@heroicons/react/24/outline";
import { PhotoIcon,FilmIcon  } from "@heroicons/react/16/solid";
import { LinkIcon } from "@heroicons/react/20/solid";
import { getUserFromToken } from "../util/auth";

type ClienteAlojadoApi = {
  id_cliente?: number;
  id_usuario?: number; // a veces backend usa id_usuario como cliente
  nombre?: string;
  apellido?: string;
  email?: string;
  telefono?: string;

  id_alojamiento?: number;
  alojamiento?: string;

  fecha_inicio?: string;
  fecha_fin?: string;
  estado?: string;
};

type ClienteAlojado = {
  idCliente: number;
  nombreCompleto: string;
  email?: string;
  telefono?: string;

  idAlojamiento?: number;
  alojamiento?: string;

  inicio?: string;
  fin?: string;
  estado?: string;
};

const ReportarUsuario: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();

  const [evidenciaFoto, setEvidenciaFoto] = useState<File | null>(null);
const [evidenciaVideoFile, setEvidenciaVideoFile] = useState<File | null>(null);

  const [evi,setevi] = useState(false);
const [evidenciaVideo, setEvidenciaVideo] = useState(false);

  const idSocioRaw = (user as any)?.id ?? (user as any)?.id_socio ?? (user as any)?.id_usuario;
  const idSocio = idSocioRaw != null ? Number(idSocioRaw) : null;

  const [clientes, setClientes] = useState<ClienteAlojado[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // modal reporte
  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<ClienteAlojado | null>(null);
  const [motivo, setMotivo] = useState("");
  const [sending, setSending] = useState(false);
  const [mensajeSalida, setMensajeSalida] = useState<string | null>(null);

  const cerrarMensaje = () => setMensajeSalida(null);

  const cargarClientes = async () => {
    if (!idSocio) {
      setError("No se encontró el id del socio (sesión).");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/${idSocio}/clientes-alojados`,
        { headers: { Accept: "application/json" } }
      );

     const text = await resp.text();

let json: any = null;
try {
  json = text ? JSON.parse(text) : null;
} catch {
  // si no es JSON, lo tratamos como texto de error
  json = null;
}

if (!resp.ok) {
  // si el servidor mandó texto plano tipo "Error al..."
  throw new Error((json?.message) || text || `Error HTTP ${resp.status}`);
}

if (json?.success === false) {
  throw new Error(json?.message || "No se pudo enviar el reporte.");
}


      if (!resp.ok || json?.success === false) {
        throw new Error(json?.message || `Error del servidor (${resp.status})`);
      }

      const apiList: ClienteAlojadoApi[] = Array.isArray(json?.data) ? json.data : [];

      const mapped: ClienteAlojado[] = apiList.map((r, idx) => {
        const idCliente = Number(r.id_cliente ?? r.id_usuario ?? idx + 1);

        const nombreCompleto = `${r.nombre ?? ""} ${r.apellido ?? ""}`.trim() || "Cliente";
        return {
          idCliente,
          nombreCompleto,
          email: r.email,
          telefono: r.telefono,
          idAlojamiento: r.id_alojamiento,
          alojamiento: r.alojamiento,
          inicio: r.fecha_inicio,
          fin: r.fecha_fin,
          estado: r.estado,
        };
      });

      setClientes(mapped);
    } catch (e: any) {
      setClientes([]);
      setError(e?.message || "No se pudieron cargar los clientes alojados.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarClientes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idSocio]);

  const total = useMemo(() => clientes.length, [clientes]);

  const abrirReporte = (c: ClienteAlojado) => {
    setSelected(c);
    setMotivo("");
setEvidenciaVideoFile(null);

    setEvidenciaVideo(false);
    setEvidenciaFoto(null);
    setSending(false);
    setMensajeSalida(null);
    setModalOpen(true);
  };

  const cerrarReporte = () => {
    setModalOpen(false);
    setSelected(null);
    setevi(false);
    setEvidenciaVideo(false);
    setMotivo("");
    setSending(false);
  };
  const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const toRawBase64 = (dataUrl: string) => dataUrl.split(",")[1] ?? dataUrl;

const enviarReporte = async () => {
  if (!idSocio || !selected) return;

  const m = motivo.trim();
  if (m.length < 5) {
    setMensajeSalida("Escribe un motivo más claro (mínimo 5 caracteres).");
    return;
  }

  // si elegiste FOTO, obligatoria
  if (evi && !evidenciaFoto) {
    setMensajeSalida("Debes adjuntar una foto.");
    return;
  }

  // si elegiste VIDEO, obligatorio
  if (evidenciaVideo && !evidenciaVideoFile) {
    setMensajeSalida("Debes adjuntar un video.");
    return;
  }

  setSending(true);
  setMensajeSalida(null);

  try {
    const evidencias: any[] = [];

    // FOTO
    if (evidenciaFoto) {
      const dataUrlFoto = await fileToBase64(evidenciaFoto);
      evidencias.push({
        tipo: "FOTO",
        base64: toRawBase64(dataUrlFoto),
        mime: evidenciaFoto.type,       // opcional pero recomendado
        nombre: evidenciaFoto.name,     // opcional
      });
    }

    // VIDEO (también base64)
    if (evidenciaVideoFile) {
      const dataUrlVideo = await fileToBase64(evidenciaVideoFile);
      evidencias.push({
        tipo: "VIDEO",
        base64: toRawBase64(dataUrlVideo),
        mime: evidenciaVideoFile.type,  // recomendado
        nombre: evidenciaVideoFile.name // opcional
      });
    }

    const payload = {
      id_emisor: idSocio,
      id_usuario_reportado: selected.idCliente,
      motivo: m,
      evidencias,
    };

    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const resp = await fetch(`${apiUrl}/socio_reportar_usuario`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const text = await resp.text();
    console.log("STATUS:", resp.status);
    console.log("TEXT:", text);

    let json: any = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }

    if (!resp.ok) throw new Error(json?.message || text || `Error HTTP ${resp.status}`);
    if (json?.success === false) throw new Error(json?.message || "No se pudo enviar el reporte.");

    setMensajeSalida(json?.message || "Reporte enviado ✅");
    await cargarClientes();
    setTimeout(() => cerrarReporte(), 900);
  } catch (e: any) {
    setMensajeSalida(e?.message || "Error al enviar el reporte.");
  } finally {
    setSending(false);
  }
};


  return (
    <>
      {/* Mensaje general */}
      {mensajeSalida && !modalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50 px-4">
          <div className="bg-gradient-to-br from-white to-emerald-300 p-8 rounded-2xl shadow-2xl text-center max-w-md w-full">
            <InformationCircleIcon className="w-16 h-16 text-emerald-950 mx-auto mb-4" />
            <p className="text-lg font-medium font-mono text-black">{mensajeSalida}</p>
            <button
              onClick={cerrarMensaje}
              className="mt-5 rounded-lg bg-emerald-950 text-white px-4 py-2 font-semibold hover:opacity-90"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Modal reporte */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white">Reportar usuario</h2>
                <p className="text-sm text-gray-300 mt-1">
                  {selected?.nombreCompleto ?? "—"} · ID #{selected?.idCliente ?? "—"}
                </p>
              </div>

              <button
                onClick={cerrarReporte}
                className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/15 transition border border-white/15"
                title="Cerrar"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Detalles */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-black/10 p-4 overflow-hidden">
                <p className="text-sm font-semibold text-gray-200 mb-2">Cliente</p>
                <p className="text-sm text-gray-100">Nombre: {selected?.nombreCompleto ?? "—"}</p>
                <p className="text-sm text-gray-100 break-word">Email: {selected?.email ?? "—"}</p>
                <p className="text-sm text-gray-100">Teléfono: {selected?.telefono ?? "—"}</p>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/10 p-4">
                <p className="text-sm font-semibold text-gray-200 mb-2">Reserva</p>
                <p className="text-sm text-gray-100">Alojamiento: {selected?.alojamiento ?? "—"}</p>
                <p className="text-sm text-gray-100">Inicio: {selected?.inicio ? selected?.inicio.split("T")[0] : "—"}</p>
                <p className="text-sm text-gray-100">Fin: {selected?.fin ? selected?.fin.split("T")[0] : "—"}</p>
                <p className="text-sm text-gray-100">Estado:  <span
                        className={[
                          "text-[11px] font-bold px-2 py-1 rounded-full border whitespace-nowrap",
                          selected?.estado === "CONFIRMADA"
                            ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
                            : selected?.estado === "PENDIENTE"
                            ? "bg-amber-400/15 text-amber-200 border-amber-300/20"
                            : "bg-rose-400/15 text-rose-200 border-rose-300/20",
                        ].join(" ")}
                      >
                        {selected?.estado ?? "—"}
                      </span> 
                       </p>
              </div>
            </div>

            {/* Motivo */}
            <div className="mt-4">
              <label className="text-sm font-semibold text-gray-200">Motivo</label>
              <textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                rows={4}
                className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
                placeholder="Describe lo sucedido con detalles..."
              />
            </div >
            <div className="flex flex-wrap gap-2 sm:justify-end">

               <button
                onClick={() => {setevi(true); setEvidenciaVideo(false);}}
                className="rounded-lg bg-blue-500/90 hover:bg-indigo-800 text-black px-4 py-2 font-semibold transition flex items-center gap-2 self-start sm:self-auto"
                title="foto"
              >
                <PhotoIcon className="w-5 h-5" />
                Ajuntar foto
              </button>
                 <button
                onClick={() => {setevi(false); setEvidenciaVideo(true);}}
                className="rounded-lg bg-blue-500/90 hover:bg-indigo-800 text-black px-4 py-2 font-semibold transition flex items-center gap-2 self-start sm:self-auto"
                title="video"
              >
                <LinkIcon className="w-5 h-5" />
                adjuntar link
              </button>

            </div>
            {/* Evidencia uuu */}
          
<div className="mt-4 space-y-4">
  {/* FOTO */}
  {evi && !evidenciaVideo &&(
  <div>
    <label className="text-sm font-semibold text-gray-200 flex items-center gap-2">
      <PhotoIcon className="w-5 h-5" />
      Evidencia (foto obligatoria)
    </label>

    <input
      type="file"
      accept="image/*"
      required
      onChange={(e) => setEvidenciaFoto(e.target.files?.[0] ?? null)}
      className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
    />

    {evidenciaFoto && (
      <p className="mt-2 text-xs text-gray-300">
        Foto seleccionada: <span className="font-semibold">{evidenciaFoto.name}</span>
      </p>
    )}
  </div>

)}

{evidenciaVideo && !evi && (
  <div>
    <label className="text-sm font-semibold text-gray-200 flex items-center gap-2">
      <FilmIcon className="w-5 h-5" />
      Evidencia (video en archivo)
    </label>

    <input
      type="file"
      accept="video/*"
      onChange={(e) => setEvidenciaVideoFile(e.target.files?.[0] ?? null)}
      className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
    />

    {evidenciaVideoFile && (
      <p className="mt-2 text-xs text-gray-300">
        Video seleccionado: <span className="font-semibold">{evidenciaVideoFile.name}</span>
      </p>
    )}
  </div>
)}

</div>

            {/* Mensaje dentro del modal */}
            {mensajeSalida && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/15 bg-white/5 p-3">
                <ExclamationTriangleIcon className="w-5 h-5 text-gray-200 mt-0.5" />
                <p className="text-sm text-gray-100">{mensajeSalida}</p>
              </div>
            )}

            {/* Acciones */}
            <div className="mt-6 flex flex-col sm:flex-row gap-2 sm:justify-end">
              <button
                type="button"
                onClick={cerrarReporte}
                disabled={sending}
                className="rounded-lg bg-white/10 px-4 py-2 font-semibold hover:bg-white/15 transition border border-white/15 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={enviarReporte}
                disabled={sending || !selected}
                className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold hover:bg-emerald-700 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <PaperAirplaneIcon className="w-5 h-5" />
                {sending ? "Enviando..." : "Enviar reporte"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Página */}
      <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
        <div className="mx-auto w-full max-w-5xl px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/15 transition border border-white/15"
                title="Volver"
              >
                <ArrowLeftIcon className="w-5 h-5" />
              </button>

              <div>
                <h1 className="text-3xl font-bold">Reportar Usuarios</h1>
                <p className="text-sm text-gray-300">
                  Clientes alojados: {total}
                </p>
              </div>
            </div>

            <button
              onClick={cargarClientes}
              className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15"
            >
              Refrescar
            </button>
          </div>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 shadow-xl border border-white/20">
            {loading && <div className="text-sm text-gray-200">Cargando...</div>}

            {error && (
              <div className="flex items-start gap-2 bg-red-500/10 border border-red-400/30 rounded-xl p-4">
                <InformationCircleIcon className="w-6 h-6 text-red-200 mt-0.5" />
                <p className="text-red-100 text-sm">{error}</p>
              </div>
            )}

            {!loading && !error && clientes.length === 0 && (
              <div className="text-sm text-gray-200">No hay clientes alojados actualmente.</div>
            )}

            <div className="space-y-4 mt-4">
              {clientes.map((c, idx) => (
                <div
                  key={`${c.idCliente}-${c.idAlojamiento ?? idx}`}
                  className="bg-white/5 rounded-xl p-4 border border-white/10"
                >
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                    <div>
                      <p className="font-semibold">
                        {c.nombreCompleto}{" "}
                        <span className="text-gray-300 font-normal">
                          · ID #{c.idCliente}
                        </span>
                      </p>

                      <p className="text-sm text-gray-300">
                        Alojamiento: {c.alojamiento ?? "—"} · Estado:{" "}
                        <span className="font-semibold">{c.estado ?? "—"}</span>
                      </p>

                      <p className="text-xs text-gray-300/80 mt-1">
                        Email: {c.email ?? "—"} {" · "} Tel: {c.telefono ?? "—"}
                      </p>

                      <p className="text-xs text-gray-300/80 mt-1">
                        {c.inicio ? c.inicio.split("T")[0] : "—"} {" → "} {c.fin ? c.fin.split("T")[0] : "—"}
                      </p>
                    </div>

                    <button
                      onClick={() => abrirReporte(c)}
                      className="rounded-lg bg-amber-500/90 hover:bg-amber-600 text-black px-4 py-2 font-semibold transition flex items-center gap-2 self-start sm:self-auto"
                      title="Reportar usuario"
                    >
                      <ExclamationTriangleIcon className="w-5 h-5" />
                      Reportar
                    </button>
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </div>
    </>
  );
};

export default ReportarUsuario;
