import React, { useMemo, useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  UserCircleIcon,
  PaperAirplaneIcon,
  ArrowLeftIcon,
} from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";
import Modal from "../components/Modal";

const Editar_Socio: React.FC = () => {
  const navigate = useNavigate();

  const API = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono_respaldo, setTelefonoRespaldo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccion, setDireccion] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [Modelvista, setModelvista] = useState(true);
  const [Modeleditar, setModeleditar] = useState(false);
  const [detalleCambios, setDetalleCambios] = useState(""); // textarea
  const [showConfirm, setShowConfirm] = useState(false);
  const [mensajeSalida, setMensajeSalida] = useState<string | null>(null); // alerts

  const [socio, setSocio] = useState<any | null>(null);

  const user = getUserFromToken();
  const name = (user as any)?.name ?? user?.email ?? "Socio";
  const idSocio = (user as any)?.id_socio ?? (user as any)?.id;
  const location = useLocation();

  const cardClass =
    "rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-6 shadow-[0_20px_60px_rgba(0,0,0,0.25)]";

  const inputClass =
    "w-full rounded-xl bg-white/10 border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/50 outline-none focus:ring-2 focus:ring-emerald-300/30";

  const labelClass = "text-xs uppercase tracking-widest text-white/70";
  useEffect(() => {
    // si se navegó con state desde el Navbar para solicitar cambios,
    // abrir directamente el modo de edición / solicitud
    try {
      const st = (location.state as any) ?? {};
      if (st?.mode === "solicitar_cambios") {
        setModeleditar(true);
        setModelvista(false);
      }
    } catch (e) {
      // ignore
    }

    const cargarSocio = async () => {
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        const resp = await fetch(
          `${API}/socios/${encodeURIComponent(String(idSocio))}`,
          {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          }
        );

        const text = await resp.text();
        let json: any = null;
        try {
          json = JSON.parse(text);
        } catch {
          json = text;
        }

        if (!resp.ok) {
          console.error("Respuesta no ok:", resp.status, json);
          return;
        }

        setSocio(json.data ?? json);
      } catch (error) {
        console.error("Error al cargar datos de socio", error);
      }
    };

    cargarSocio();
  }, [idSocio]);

  useEffect(() => {
    if (!socio) return;

    setNombre(socio.nombre ?? "");
    setApellido(socio.apellido ?? "");
    setTelefono(socio.telefono ?? "");
    setTelefonoRespaldo(socio.telefono_respaldo ?? "");
  }, [socio]);

  const Enviar = async () => {
    // deprecated: use confirm modal flow
    setShowConfirm(true);
  };

  const buildPayload = () => {
    const payload: any = {};
    if (!socio) return payload;
    if ((socio.nombre ?? "") !== (nombre ?? "")) payload.nombre = nombre;
    if ((socio.apellido ?? "") !== (apellido ?? ""))
      payload.apellido = apellido;
    if ((socio.telefono ?? "") !== (telefono ?? ""))
      payload.telefono = telefono;
    if ((socio.telefono_respaldo ?? "") !== (telefono_respaldo ?? ""))
      payload.telefono_respaldo = telefono_respaldo;
    if (detalleCambios && detalleCambios.trim() !== "")
      payload.comentario = detalleCambios.trim();
    return payload;
  };

  const confirmarYEnviar = async () => {
    setShowConfirm(false);
    try {
      const payload = buildPayload();
      if (Object.keys(payload).length === 0) {
        setMensajeSalida("No hay cambios para enviar");
        return;
      }

      const token =
        typeof localStorage !== "undefined"
          ? localStorage.getItem("token")
          : null;
      const resp = await fetch(
        `${API}/socio/${encodeURIComponent(
          String(idSocio)
        )}/perfil/solicitar-cambio`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        }
      );

      const text = await resp.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = text;
      }

      if (!resp.ok) {
        const msg =
          (json && json.message) ||
          (typeof json === "string" ? json : "Error enviando solicitud");
        setMensajeSalida(String(msg));
        return;
      }

      setMensajeSalida((json && json.message) || "Solicitud enviada ✅");
      setModeleditar(false);
      setModelvista(true);
      setDetalleCambios("");
    } catch (e) {
      setMensajeSalida("No se pudo conectar con el servidor");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
      <div className="mx-auto w-full max-w-5xl px-6">
        {/* HEADER */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-2">
              <UserCircleIcon className="h-7 w-7 text-white/90" />
            </div>
            <div>
              {showConfirm && (
                <Modal
                  show={showConfirm}
                  onClose={() => setShowConfirm(false)}
                  title="Confirmar cambios"
                >
                  <div className="space-y-4">
                    <p className="text-sm text-slate-300">
                      Revise los cambios antes de enviarlos:
                    </p>
                    <div className="bg-slate-800/60 p-3 rounded">
                      {(() => {
                        const p = buildPayload();
                        const entries = Object.entries(p);
                        if (entries.length === 0)
                          return (
                            <div className="text-sm text-amber-200">
                              No hay cambios seleccionados.
                            </div>
                          );
                        return (
                          <ul className="list-disc pl-5 text-sm">
                            {entries.map(([k, v]) => (
                              <li key={k} className="text-white/90">
                                <strong>{k}:</strong> {String(v)}
                              </li>
                            ))}
                          </ul>
                        );
                      })()}
                    </div>

                    <div className="flex justify-end gap-3">
                      <button
                        onClick={() => setShowConfirm(false)}
                        className="rounded-xl bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={() => confirmarYEnviar()}
                        className="rounded-xl bg-emerald-500/80 border border-emerald-300/30 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 transition"
                      >
                        Confirmar y enviar
                      </button>
                    </div>
                  </div>
                </Modal>
              )}
              <h1 className="text-2xl font-extrabold">Editar Socio</h1>
            </div>
          </div>

          {/* BOTONES */}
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
        {Modelvista && !Modeleditar && (
          <div className="flex flex-col items-center py-6">
            <div className={`${cardClass} w-full max-w-4xl mx-auto`}>
              <h2 className="text-2xl font-bold mb-6">Información del socio</h2>

              {socio && (
                <div className="flex flex-col md:flex-row gap-6 items-start">
                  <div className="flex-shrink-0 flex justify-center md:justify-start">
                    {socio.foto_perfil ? (
                      <img
                        src={`data:image/*;base64,${socio.foto_perfil}`}
                        alt="Foto de perfil"
                        className="h-40 w-40 rounded-full object-cover border border-white/20 shadow"
                      />
                    ) : (
                      <UserCircleIcon className="h-40 w-40 text-white/30" />
                    )}
                  </div>

                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className={labelClass}>Nombre</p>
                      <p className="text-white/90">
                        {socio.apellido ?? "—"}, {socio.nombre ?? ""}
                      </p>
                    </div>

                    <div>
                      <p className={labelClass}>Teléfono</p>
                      <p className="text-white/90">{socio.telefono ?? "—"}</p>
                    </div>

                    <div>
                      <p className={labelClass}>Email</p>
                      <p className="text-white/90">{socio.email ?? "—"}</p>
                    </div>

                    <div>
                      <p className={labelClass}>CUI</p>
                      <p className="text-white/90">{socio.cui ?? "—"}</p>
                    </div>

                    <div>
                      <p className={labelClass}>Género</p>
                      <p className="text-white/90">{socio.genero ?? "—"}</p>
                    </div>

                    <div>
                      <p className={labelClass}>Estado</p>
                      <span className="inline-flex px-2 py-1 rounded-full text-sm font-semibold bg-emerald-500/20 text-emerald-200">
                        {socio.estado_socio}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {Modeleditar && !Modelvista && (
          <div className="flex flex-col items-center py-6 gap-6">
            <div className={`${cardClass} w-full max-w-4xl mx-auto`}>
              <h2 className="text-2xl font-bold mb-6">Información del socio</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <p className={labelClass}>Email</p>
                  <input
                    className={`${inputClass} bg-slate-800/30`}
                    value={socio?.email ?? ""}
                    disabled
                  />
                </div>

                <div>
                  <p className={labelClass}>Nombre</p>
                  <input
                    className={inputClass}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Nombre"
                  />
                </div>

                <div>
                  <p className={labelClass}>Apellido</p>
                  <input
                    className={inputClass}
                    value={apellido}
                    onChange={(e) => setApellido(e.target.value)}
                    placeholder="Apellido"
                  />
                </div>

                <div>
                  <p className={labelClass}>Teléfono</p>
                  <input
                    className={inputClass}
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="Ej: +502 1234-5678"
                  />
                </div>

                <div>
                  <p className={labelClass}>Teléfono de Respaldo</p>
                  <input
                    className={inputClass}
                    value={telefono_respaldo}
                    onChange={(e) => setTelefonoRespaldo(e.target.value)}
                    placeholder="Ej: +502 1234-5678"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/panel_socio")}
                  className="rounded-xl bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => Enviar()}
                  className="rounded-xl bg-emerald-500/80 border border-emerald-300/30 px-4 py-2 text-sm font-semibold hover:bg-emerald-500 transition"
                >
                  Enviar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Editar_Socio;
