import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PencilSquareIcon } from "@heroicons/react/20/solid";
import {
  InformationCircleIcon,
  ArrowPathIcon,
  XMarkIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";
import { HandThumbDownIcon } from "@heroicons/react/16/solid";
import { getUserFromToken } from "../util/auth";
import AdminSidebar from "../components/AdminSidebar";


const GestionUsuarios: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();

  // id del admin logueado (para filtrarlo)
  const idAdminRaw =
    (user as any)?.id ?? (user as any)?.id_admin ?? (user as any)?.id_usuario;
  const idAdmin = idAdminRaw != null ? Number(idAdminRaw) : null;

  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
// ====== MODAL EDITAR ======
const [modalEditarOpen, setModalEditarOpen] = useState(false);
const [usuarioEditar, setUsuarioEditar] = useState<any | null>(null);
const [editLoading, setEditLoading] = useState(false);
const [editMsg, setEditMsg] = useState<string | null>(null);

type RolEdit = "CLIENTE" | "SOCIO" | "AEROLINEA";

const normRol = (r: any): RolEdit => {
  const rr = String(r ?? "").trim().toUpperCase();
  if (rr.includes("SOCIO")) return "SOCIO";
  if (rr.includes("AEROLINEA") || rr.includes("AEROLÍNEA")) return "AEROLINEA";
  return "CLIENTE";
};

const [formEdit, setFormEdit] = useState({
  telefono: "",
  telefono_respaldo: "",
  nombre: "",
  apellido: "",
  foto_perfil: "",
  nombre_compania: "",
});
const stripDataUrlPrefix = (value: string) => {
  const s = (value ?? "").trim();
  if (!s) return "";

  // si viene tipo: data:image/png;base64,AAAA...
  const marker = "base64,";
  const idx = s.indexOf(marker);
  if (idx !== -1) return s.slice(idx + marker.length);

  // si no trae prefijo, ya está “pelado”
  return s;
};


const abrirModalEditar = (u: any) => {
  if (!u?.id_usuario) return;

  const rol = normRol(u?.rol);

  setUsuarioEditar({ ...u, rol_norm: rol });
  setEditMsg(null);

  setFormEdit({
    telefono: String(u?.telefono ?? ""),
    telefono_respaldo: String(u?.telefono_respaldo ?? ""),
    nombre: String(u?.nombre ?? ""),
    apellido: String(u?.apellido ?? ""),
    foto_perfil: String(u?.foto_perfil ?? u?.foto ?? ""),
    nombre_compania: String(u?.nombre_compania ?? u?.compania ?? u?.nombre ?? ""),
  });

  setModalEditarOpen(true);
};

const cerrarModalEditar = () => {
  setModalEditarOpen(false);
  setUsuarioEditar(null);
  setEditLoading(false);
  setEditMsg(null);
};

const onPickFoto = (file: File) => {
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || ""); // data:image/...;base64,...
    const base64 = stripDataUrlPrefix(dataUrl);  // ✅ pelado
    setFormEdit((p) => ({ ...p, foto_perfil: base64 }));
  };
  reader.readAsDataURL(file);
};
const toDataUrl = (base64: string, mime = "image/png") => {
  const b = (base64 ?? "").trim();
  if (!b) return "";
  // si por error ya trae prefijo, lo dejamos
  if (b.startsWith("data:image/")) return b;
  return `data:${mime};base64,${b}`;
};


const buildPayloadEditar = (rol: RolEdit) => {
  const tel = formEdit.telefono.trim();
  const tel2 = formEdit.telefono_respaldo.trim();

  if (!tel || !tel2) throw new Error("Teléfono y teléfono de respaldo son obligatorios.");

  if (rol === "AEROLINEA") {
    const nc = formEdit.nombre_compania.trim();
    if (!nc) throw new Error("El nombre de compañía es obligatorio para Aerolínea.");

    return {
      telefono: tel,
      telefono_respaldo: tel2,
      nombre_compania: nc,
    };
  }

  // Cliente / Socio
  const nom = formEdit.nombre.trim();
  const ape = formEdit.apellido.trim();
  if (!nom || !ape) throw new Error("Nombre y apellido son obligatorios.");
if (rol === "SOCIO") {
  const foto = stripDataUrlPrefix(formEdit.foto_perfil).trim();

  return {
    telefono: tel,
    telefono_respaldo: tel2,
    nombre: nom,
    apellido: ape,
    ...(foto ? { foto_perfil: foto } : {}), 
  };
}


  // CLIENTE
  return {
    telefono: tel,
    telefono_respaldo: tel2,
    nombre: nom,
    apellido: ape,
  };
};

const confirmarEdicion = async () => {
  if (!usuarioEditar?.id_usuario) return;

  setEditLoading(true);
  setEditMsg(null);

  try {
    const rol: RolEdit = usuarioEditar.rol_norm ?? normRol(usuarioEditar?.rol);
    const payload = buildPayloadEditar(rol);

    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const res = await fetch(`${apiUrl}/admin/editar_usuarios/${usuarioEditar.id_usuario}`, {
      method: "PUT", // <-- si tu backend usa POST, cambiá aquí
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });

    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }

    if (!res.ok || data?.success === false) {
      throw new Error(data?.message || `Error del servidor (${res.status})`);
    }

    setEditMsg("Cambios guardados ");
    await cargarUsuarios();

    setTimeout(() => cerrarModalEditar(), 900);
  } catch (e: any) {
    setEditMsg(e?.message || "No se pudo guardar la edición.");
  } finally {
    setEditLoading(false);
  }
};

  /* =======================
     MODAL VETO
  ======================= */
  const [modalVetoOpen, setModalVetoOpen] = useState(false);
  const [usuarioVeto, setUsuarioVeto] = useState<{
    id_usuario: number;
    email?: string;
  } | null>(null);

  const [tipoVeto, setTipoVeto] = useState<"temporal" | "permanente">(
    "temporal"
  );
  const [dias, setDias] = useState<number>(7);
  const [razon, setRazon] = useState<string>("");
  const [accionLoading, setAccionLoading] = useState(false);
  const [mensajeSalida, setMensajeSalida] = useState<string | null>(null);

  const abrirModalVeto = (u: any) => {
    if (!u?.id_usuario) return;

    setUsuarioVeto({ id_usuario: Number(u.id_usuario), email: u?.email });
    setTipoVeto("temporal");
    setDias(7);
    setRazon("");
    setMensajeSalida(null);
    setModalVetoOpen(true);
  };

  const cerrarModalVeto = () => {
    setModalVetoOpen(false);
    setUsuarioVeto(null);
    setAccionLoading(false);
    setMensajeSalida(null);
  };

  const cargarUsuarios = async () => {
    setLoading(true);
    setError(null);

    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiUrl}/ver/usuarios`, {
        headers: { Accept: "application/json" },
      });

      const text = await res.text();
      let data: any = null;

      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        setUsuarios([]);
        setError(data?.message || `Error del servidor (${res.status})`);
        return;
      }

      const arr = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data)
        ? data
        : [];
      setUsuarios(arr);
    } catch (e) {
      console.error(e);
      setUsuarios([]);
      setError("No se pudieron cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const usuariosFiltrados = useMemo(() => {
    if (!Array.isArray(usuarios)) return [];
    if (idAdmin == null) return usuarios;

    return usuarios.filter((u) => {
      const idU = Number(u?.id_usuario ?? u?.id ?? u?.id_admin);
      return Number.isFinite(idU) ? idU !== idAdmin : true;
    });
  }, [usuarios, idAdmin]);

  const vetarTemporal = async (id_usuario: number, razon: string, dias: number) => {
    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const resp = await fetch(`${apiUrl}/admin/veto-temporal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_usuario, razon, dias }),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || json?.success === false) {
      throw new Error(json?.message || "No se pudo aplicar veto temporal.");
    }
    return json;
  };

  const vetarPermanente = async (id_usuario: number, razon: string) => {
    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const resp = await fetch(`${apiUrl}/admin/vetar-usuario`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_usuario, razon }),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || json?.success === false) {
      throw new Error(json?.message || "No se pudo aplicar veto permanente.");
    }
    return json;
  };

  const confirmarVeto = async () => {
    if (!usuarioVeto?.id_usuario) return;

    const r = razon.trim();
    if (r.length < 3) {
      setMensajeSalida("Escribe una razón (mínimo 3 caracteres).");
      return;
    }
    if (tipoVeto === "temporal" && (!dias || dias < 1 || dias > 365)) {
      setMensajeSalida("Los días deben estar entre 1 y 365.");
      return;
    }

    setAccionLoading(true);
    setMensajeSalida(null);

    try {
      if (tipoVeto === "temporal") {
        await vetarTemporal(usuarioVeto.id_usuario, r, dias);
        setMensajeSalida("Veto temporal aplicado ");
      } else {
        await vetarPermanente(usuarioVeto.id_usuario, r);
        setMensajeSalida("Veto permanente aplicado ");
      }

      // refrescar lista
      await cargarUsuarios();

      // cerrar modal después de 1s
      setTimeout(() => cerrarModalVeto(), 900);
    } catch (e: any) {
      setMensajeSalida(e?.message || "Ocurrió un error al vetar.");
    } finally {
      setAccionLoading(false);
    }
  };

  return (
    <>
      {/* ================= MODAL VETO ================= */}
      {modalVetoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-white">Vetar usuario</h2>
                <p className="text-sm text-gray-300 mt-1">
                  {usuarioVeto?.email ?? "—"} 
                </p>
              </div>

              <button
                onClick={cerrarModalVeto}
                className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/15 transition border border-white/15"
                title="Cerrar"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Tipo de veto */}
            <div className="mt-5">
              <p className="text-sm font-semibold text-gray-200 mb-2">Tipo de veto</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTipoVeto("temporal")}
                  className={`px-4 py-2 rounded-lg border transition text-sm font-semibold ${
                    tipoVeto === "temporal"
                      ? "bg-white/15 border-white/30"
                      : "bg-white/5 border-white/10 hover:bg-white/10"
                  }`}
                >
                  Temporal
                </button>
                <button
                  type="button"
                  onClick={() => setTipoVeto("permanente")}
                  className={`px-4 py-2 rounded-lg border transition text-sm font-semibold ${
                    tipoVeto === "permanente"
                      ? "bg-white/15 border-white/30"
                      : "bg-white/5 border-white/10 hover:bg-white/10"
                  }`}
                >
                  Permanente
                </button>
              </div>
            </div>

            {/* Días (solo temporal) */}
            {tipoVeto === "temporal" && (
              <div className="mt-4">
                <label className="text-sm font-semibold text-gray-200">
                  Duración (días)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={dias}
                  onChange={(e) => setDias(Number(e.target.value))}
                  className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
                />
                <p className="text-xs text-gray-300 mt-1">Rango recomendado: 1 a 365.</p>
              </div>
            )}

            {/* Razón */}
            <div className="mt-4">
              <label className="text-sm font-semibold text-gray-200">
                Razón del veto
              </label>
              <textarea
                value={razon}
                onChange={(e) => setRazon(e.target.value)}
                rows={3}
                className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
                placeholder="Ej: Incumplió normas / reportes / etc."
              />
            </div>

            {/* Mensaje */}
            {mensajeSalida && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/15 bg-white/5 p-3">
                <InformationCircleIcon className="w-5 h-5 text-gray-200 mt-0.5" />
                <p className="text-sm text-gray-100">{mensajeSalida}</p>
              </div>
            )}

            <div className="mt-6 flex flex-col sm:flex-row gap-2 sm:justify-end">
              <button
                type="button"
                onClick={cerrarModalVeto}
                disabled={accionLoading}
                className="rounded-lg bg-white/10 px-4 py-2 font-semibold hover:bg-white/15 transition border border-white/15 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={confirmarVeto}
                disabled={accionLoading || !usuarioVeto?.id_usuario}
                className="rounded-lg bg-pink-600 px-4 py-2 font-semibold hover:bg-pink-900 transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <CheckCircleIcon className="w-5 h-5" />
                {accionLoading
                  ? "Aplicando..."
                  : tipoVeto === "temporal"
                  ? "Aplicar veto temporal"
                  : "Aplicar veto permanente"}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalEditarOpen && usuarioEditar && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
    <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 p-6 shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Editar usuario</h2>
          <p className="text-sm text-gray-300 mt-1">
            {usuarioEditar?.email ?? "—"} · Rol: {String(usuarioEditar?.rol ?? "—")}
          </p>
        </div>

        <button
          onClick={cerrarModalEditar}
          className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/15 transition border border-white/15"
          title="Cerrar"
        >
          <XMarkIcon className="w-5 h-5" />
        </button>
      </div>

      {/* FORM */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Teléfono */}
        <div>
          <label className="text-sm font-semibold text-gray-200">Teléfono</label>
          <input
            value={formEdit.telefono}
            onChange={(e) => setFormEdit((p) => ({ ...p, telefono: e.target.value }))}
            className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
            placeholder="Ej: 55551234"
          />
        </div>

        {/* Teléfono respaldo */}
        <div>
          <label className="text-sm font-semibold text-gray-200">Teléfono respaldo</label>
          <input
            value={formEdit.telefono_respaldo}
            onChange={(e) => setFormEdit((p) => ({ ...p, telefono_respaldo: e.target.value }))}
            className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
            placeholder="Ej: 55559999"
          />
        </div>

        {/* CLIENTE / SOCIO */}
        {usuarioEditar.rol_norm !== "AEROLINEA" && (
          <>
            <div>
              <label className="text-sm font-semibold text-gray-200">Nombre</label>
              <input
                value={formEdit.nombre}
                onChange={(e) => setFormEdit((p) => ({ ...p, nombre: e.target.value }))}
                className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
                placeholder="Ej: Alexander"
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-200">Apellido</label>
              <input
                value={formEdit.apellido}
                onChange={(e) => setFormEdit((p) => ({ ...p, apellido: e.target.value }))}
                className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
                placeholder="Ej: Subuyuj"
              />
            </div>
          </>
        )}

       {/* SOCIO */}
{usuarioEditar.rol_norm === "SOCIO" && (
  <div className="sm:col-span-2">
    <label className="text-sm font-semibold text-gray-200">Foto de perfil</label>

    <div className="mt-2 flex items-center gap-3">
      <input
        type="file"
        accept="image/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPickFoto(f); // ✅ convierte a base64 pelado
        }}
        className="w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
      />

      {/* Preview */}
      {formEdit.foto_perfil?.trim() ? (
        <img
          src={toDataUrl(formEdit.foto_perfil, "image/png")}
          className="h-14 w-14 rounded-xl object-cover border border-white/15"
          alt="preview"
        />
      ) : (
        <div className="h-14 w-14 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-xs text-gray-300">
          —
        </div>
      )}
    </div>

    <p className="text-xs text-gray-300 mt-2">
      Se enviará como base64 <b>sin prefijo</b> (sin <code>data:image/...;base64,</code>).
    </p>
  </div>
)}

        {/* AEROLINEA */}
        {usuarioEditar.rol_norm === "AEROLINEA" && (
          <div className="sm:col-span-2">
            <label className="text-sm font-semibold text-gray-200">Nombre compañía</label>
            <input
              value={formEdit.nombre_compania}
              onChange={(e) => setFormEdit((p) => ({ ...p, nombre_compania: e.target.value }))}
              className="mt-2 w-full rounded-xl bg-black/20 border border-white/15 px-4 py-2 text-white outline-none focus:border-white/30"
              placeholder="Ej: Aerolínea Guatemala"
            />
          </div>
        )}
      </div>

      {/* Mensaje */}
      {editMsg && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/15 bg-white/5 p-3">
          <InformationCircleIcon className="w-5 h-5 text-gray-200 mt-0.5" />
          <p className="text-sm text-gray-100">{editMsg}</p>
        </div>
      )}

      {/* Botones */}
      <div className="mt-6 flex flex-col sm:flex-row gap-2 sm:justify-end">
        <button
          type="button"
          onClick={cerrarModalEditar}
          disabled={editLoading}
          className="rounded-lg bg-white/10 px-4 py-2 font-semibold hover:bg-white/15 transition border border-white/15 disabled:opacity-50"
        >
          Cancelar
        </button>

        <button
          type="button"
          onClick={confirmarEdicion}
          disabled={editLoading}
          className="rounded-lg bg-emerald-600 px-4 py-2 font-semibold hover:bg-emerald-800 transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <CheckCircleIcon className="w-5 h-5" />
          {editLoading ? "Guardando..." : "Guardar cambios"}
        </button>
      </div>
    </div>
  </div>
)}


      {/* =================== LISTA =================== */}
 <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-12">
  <div className="mx-auto w-full max-w-7xl px-6">
    <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">

      {/* SIDEBAR */}
      <AdminSidebar />

      {/* CONTENIDO */}
      <div className="w-full">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
          <h1 className="text-3xl font-bold">Listado de Usuarios</h1>

            <button
              onClick={cargarUsuarios}
              className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition border border-white/15"
            >
              <ArrowPathIcon className="w-5 h-5 mr-2 inline-block" />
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

            {!loading && !error && usuariosFiltrados.length === 0 && (
              <div className="text-sm text-gray-200">No hay usuarios para mostrar.</div>
            )}

            <div className="space-y-4 mt-4">
              {usuariosFiltrados.map((u, idx) => {
                const idUsuario = u?.id_usuario ?? u?.id ?? u?.id_admin ?? idx;

                const fecha = u?.fecha_registro ?? u?.fecha ?? u?.created_at ?? null;
                const fechaCorta =
                  typeof fecha === "string" && fecha.includes("T")
                    ? fecha.split("T")[0]
                    : fecha ?? "-";

                const estado = u?.estado ?? u?.status ?? u?.activo ?? null;
                const estadoTexto =
                  typeof estado === "boolean"
                    ? estado
                      ? "Activo"
                      : "Inactivo"
                    : estado ?? "—";

                return (
                  <div key={idUsuario} className="bg-white/5 rounded-xl p-4 border border-white/10">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                      <div>
                        <p className="font-medium">{u?.email ?? "correo no registrado"}</p>

                        <p className="text-sm text-gray-300">
                          ID Usuario: {u?.id_usuario ?? "—"} · Rol: {u?.rol ?? "—"}
                        </p>

                        <p className="text-sm text-gray-300">
                          Estado:  <span
                        className={[
                          "text-[11px] font-bold px-2 py-1 rounded-full border whitespace-nowrap",
                          estadoTexto === "ACTIVO"
                            ? "bg-emerald-400/15 text-emerald-200 border-emerald-300/20"
                            : estadoTexto === "PENDIENTE"
                            ? "bg-amber-400/15 text-amber-200 border-amber-300/20"
                            : "bg-rose-400/15 text-rose-200 border-rose-300/20",
                        ].join(" ")}
                      >
                        {estadoTexto}
                      </span> · Fecha Registro: {fechaCorta}
                        </p>
                       

                        <p className="text-xs text-gray-300/80 mt-1">
                          Tel: {u?.telefono ?? "—"} {" · "} Respaldo: {u?.telefono_respaldo ?? "—"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 sm:justify-end">
                     <button
  onClick={() => abrirModalEditar(u)}
  className="rounded-lg bg-emerald-600 px-4 py-2 text-white font-semibold hover:bg-emerald-800 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
  disabled={!u?.id_usuario}
>
  <PencilSquareIcon className="w-5 h-5" />
  Editar
</button>


                        <button
                          onClick={() => abrirModalVeto(u)}
                          className="rounded-lg bg-pink-500 px-4 py-2 text-white font-semibold hover:bg-pink-900 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          disabled={!u?.id_usuario}
                          title={!u?.id_usuario ? "Este usuario no tiene id_usuario" : "Vetar usuario"}
                        >
                          <HandThumbDownIcon className="w-5 h-5" />
                          Vetar
                        </button>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
            </div>    
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default GestionUsuarios;
