import React, { useEffect, useMemo, useState } from "react";
import Button from "../components/Button";
import { getUserFromToken } from "../util/auth";

type Servicio = {
  id_servicio: number; // id del alojamiento o vuelo referenciado
  id_compra: number;
  tipo: string; // ALOJAMIENTO | VUELO
  nombre?: string;
  descripcion: string; // descripción breve del servicio en el listado
};

type Reporte = {
  id_reporte?: number;
  id_cliente?: number;
  id_compra?: number;
  tipo?: string;
  motivo?: string;
  evidencia_url?: string | null;
  estado?: string; // ENVIADO, EN_ESTUDIO, ACEPTADO, RECHAZADO
  fecha?: string;
};

const BACKEND_BASE = (
  (import.meta.env.VITE_API_URL as string | undefined) ??
  (import.meta.env.VITE_BACKEND_URL as string | undefined) ??
  "http://localhost:4000"
).replace(/\/$/, "");

const ReportesClientes: React.FC = () => {
  const user = getUserFromToken();
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [historial, setHistorial] = useState<Reporte[]>([]);

  const [selectedServicio, setSelectedServicio] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;

    (async () => {
      try {
        const res = await fetch(
          `${BACKEND_BASE}/clientes/${user.id}/servicios-adquiridos`
        );
        const j = await res.json().catch(() => null);
        const data = Array.isArray(j) ? j : j?.data;
        if (res.ok && Array.isArray(data)) {
          setServicios(
            data.map((s: any) => ({
              id_servicio: Number(s.id_servicio ?? s.id ?? 0),
              id_compra: Number(s.id_compra ?? s.IDCompra ?? s.id_compra ?? 0),
              tipo: (s.tipo || s.Tipo || "SERVICIO").toUpperCase(),
              nombre: s.nombre || s.nombre_servicio || "",
              descripcion:
                s.nombre ||
                s.descripcion ||
                s.detalle ||
                `${s.tipo || s.Tipo} #${s.id}`,
            }))
          );
        } else {
          setServicios([]);
        }

        // obtener historial de reportes del cliente
        const h = await fetch(`${BACKEND_BASE}/clientes/${user.id}/reportes`);
        const hj = await h.json().catch(() => null);
        const hist = Array.isArray(hj) ? hj : hj?.data;
        if (h.ok && Array.isArray(hist)) {
          setHistorial(
            hist.map((r: any) => ({
              id_reporte: r.id_reporte || r.IDReporte || r.id,
              id_compra: r.id_compra || r.IDCompra || null,
              motivo: r.motivo || r.Motivo || r.descripcion || "",
              evidencia_url: null,
              estado: r.estado || r.Estado || "ENVIADO",
              fecha: r.fecha || r.Fecha || null,
            }))
          );
        }
      } catch (e) {
        // ignore
      }
    })();
  }, [user]);

  const estadoLabel = (s?: string) => {
    switch ((s || "").toUpperCase()) {
      case "ENVIADO":
        return { text: "Enviado", cls: "bg-amber-400 text-slate-900" };
      case "EN ESTUDIO":
        return { text: "En estudio", cls: "bg-sky-300 text-slate-900" };
      case "ACEPTADO":
        return { text: "Aceptado", cls: "bg-emerald-500 text-white" };
      case "RECHAZADO":
        return { text: "Rechazado", cls: "bg-rose-500 text-white" };
      default:
        return { text: s || "Enviado", cls: "bg-amber-400 text-slate-900" };
    }
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    setArchivos(files);
  };

  const readFileAsDataURL = (f: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(f);
    });

  const submit = async () => {
    if (!user?.id) return setMessage("Debes iniciar sesión");
    if (!selectedServicio) return setMessage("Selecciona un servicio");
    if (!motivo.trim()) return setMessage("Describe el problema");

    setLoading(true);
    setMessage(null);

    try {
      const servicio = servicios.find(
        (s) => s.id_servicio === selectedServicio
      );
      const tipo = servicio?.tipo || "SERVICIO";

      const evidencias: string[] = [];
      const tipos_evidencia: string[] = [];
      if (archivos.length > 0) {
        for (const f of archivos) {
          const url = await readFileAsDataURL(f);
          evidencias.push(url);
          // map mime types to FOTO/VIDEO for DB constraint
          const mime = (f.type || "").toLowerCase();
          if (mime.startsWith("image/") || mime === "application/pdf") {
            tipos_evidencia.push("FOTO");
          } else if (mime.startsWith("video/")) {
            tipos_evidencia.push("VIDEO");
          } else {
            tipos_evidencia.push("FOTO");
          }
        }
      }

      const payload: any = {
        tipo: tipo,
        id_referenciado: selectedServicio,
        motivo: motivo,
        evidencias: evidencias,
        tipos_evidencia: tipos_evidencia,
      };

      const res = await fetch(`${BACKEND_BASE}/clientes/${user.id}/reportes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const j = await res.json().catch(() => null);
      if (res.ok) {
        setMessage("Reporte enviado correctamente");
        setHistorial((cur) => [
          {
            id_reporte: j?.id_reporte,
            id_compra: selectedServicio,
            motivo,
            evidencia_url: (j && j.evidencias && j.evidencias[0]) || null,
            estado: "ENVIADO",
            fecha: new Date().toISOString(),
          },
          ...cur,
        ]);
        setMotivo("");
        setArchivos([]);
      } else {
        setMessage((j && (j.message || j.mensaje)) || "Error enviando reporte");
      }
    } catch (e: any) {
      setMessage(e?.message || "Error de red");
    } finally {
      setLoading(false);
    }
  };

  const serviciosOptions = useMemo(() => servicios, [servicios]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white py-12">
      <div className="mx-auto w-full max-w-4xl space-y-6 px-6">
        <h1 className="text-2xl font-semibold">Reportar un problema</h1>

        <div className="rounded-2xl bg-white/5 p-6">
          <p className="text-sm text-slate-300">
            Aquí puedes crear un reporte sobre un servicio que hayas adquirido.
            Selecciona el servicio, explica lo ocurrido y sube evidencia si la
            tienes.
          </p>

          <div className="mt-4 grid gap-4">
            <div>
              <label className="text-sm text-slate-300">Servicio</label>
              <select
                className="mt-2 w-full rounded-xl bg-white/5 p-3 text-white outline-none"
                value={selectedServicio ?? ""}
                onChange={(e) => setSelectedServicio(Number(e.target.value))}
              >
                <option value="">-- Selecciona servicio --</option>
                {serviciosOptions.map((s, idx) => (
                  <option
                    key={`servicio-${s.id_servicio}-${idx}`}
                    value={s.id_servicio}
                    // asegurar color legible en la lista desplegable
                    style={{ color: "#0f172a", backgroundColor: "#ffffff" }}
                  >
                    {s.tipo} — {s.nombre || s.descripcion}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-sm text-slate-300">Motivo</label>
              <textarea
                className="mt-2 w-full rounded-xl bg-white/5 p-3 text-white outline-none"
                rows={4}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Describe lo que sucedió..."
              />
            </div>

            <div>
              <label className="text-sm text-slate-300">
                Evidencia (opcional)
              </label>
              <div className="mt-2 flex items-center gap-3">
                <label
                  htmlFor="evidencia-file"
                  className="inline-flex items-center gap-2 rounded-full bg-sky-600 px-4 py-2 text-sm font-medium hover:bg-sky-700 cursor-pointer"
                >
                  Subir evidencia
                </label>
                <input
                  id="evidencia-file"
                  type="file"
                  accept="image/*,video/*,application/pdf"
                  onChange={onFile}
                  className="hidden"
                  multiple
                />
                <div className="text-sm text-slate-300">
                  {archivos.length > 0
                    ? archivos.map((a) => a.name).join(", ")
                    : "Ningún archivo seleccionado"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button onClick={submit} disabled={loading}>
                {loading ? "Enviando..." : "Enviar reporte"}
              </Button>
              {message && (
                <div className="text-sm text-amber-200">{message}</div>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white/5 p-6">
          <h2 className="text-lg font-semibold">Historial de reportes</h2>
          <div className="mt-4 space-y-3">
            {historial.length === 0 && (
              <div className="text-sm text-slate-400">No hay reportes aún.</div>
            )}

            {historial.map((r, idx) => {
              const st = estadoLabel(r.estado);
              const uniqueKey = r.id_reporte
                ? `reporte-${r.id_reporte}`
                : `pending-${r.fecha || "unknown"}-${idx}`;
              return (
                <div
                  key={uniqueKey}
                  className="rounded-xl border border-white/10 bg-white/3 p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-slate-300">
                      Servicio:{" "}
                      <span className="font-semibold">{r.id_compra}</span>
                    </div>
                    <div
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${st.cls}`}
                    >
                      {st.text}
                    </div>
                  </div>
                  <div className="mt-2 text-sm text-slate-200">{r.motivo}</div>
                  {r.evidencia_url && (
                    <div className="mt-2">
                      <a
                        className="text-amber-300 text-sm"
                        href={r.evidencia_url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Ver evidencia
                      </a>
                    </div>
                  )}
                  <div className="mt-2 text-xs text-slate-400">
                    {r.fecha ? new Date(r.fecha).toLocaleString() : "-"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportesClientes;
