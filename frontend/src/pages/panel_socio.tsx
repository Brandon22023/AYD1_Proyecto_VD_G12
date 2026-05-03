import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";
import { StarIcon } from "@heroicons/react/20/solid";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { TrashIcon } from "@heroicons/react/24/outline";
import { PlusIcon, CalendarDaysIcon } from "@heroicons/react/24/outline";

import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";


const PanelSocio: React.FC = () => {





  const navigate = useNavigate();
  const user = getUserFromToken();
  const name = (user as any)?.name ?? user?.email ?? "Socio";
  const idSocio = (user as any)?.id_socio ?? (user as any)?.id;
type Resena = {
  id_resena: number;
  calificacion: number;
  comentario: string;
  fecha: string;
  respuesta?: string;
  fecha_respuesta?: string;
  cliente?: {
    id_cliente: number;
    nombre: string;
    apellido: string;
    nombre_completo?: string;
  };
};

const [respondiendoId, setRespondiendoId] = useState<number | null>(null);
const [textoRespuesta, setTextoRespuesta] = useState("");
const [savingRespuesta, setSavingRespuesta] = useState(false);


const [resenas, setResenas] = useState<Resena[]>([]);
const [loadingResenas, setLoadingResenas] = useState(false);
const [errorResenas, setErrorResenas] = useState<string | null>(null);


  const [Alojamientos, setAlojamientos] = useState<any[]>([]);
  const [seleccionado, setSeleccionado] = useState<any | null>(null);
  const [ModelAlojamiento, setModelAlojamiento] = useState(true);
const estaVisible = (seleccionado?.estado ?? "ACTIVO") === "ACTIVO";

useEffect(() => {
  const cargarResenas = async () => {
    const idAloj = seleccionado?.id_alojamiento;
    if (!idAloj) {
      setResenas([]);
      return;
    }

    setLoadingResenas(true);
    setErrorResenas(null);

    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/cliente/resenas/alojamiento/${idAloj}`
      );
      const json = await resp.json();

      if (!resp.ok || json?.success === false) {
        setResenas([]);
        setErrorResenas(json?.message || "No se pudieron cargar las reseñas");
        return;
      }

      setResenas(Array.isArray(json.data) ? json.data : []);
    } catch (e) {
      setResenas([]);
      setErrorResenas("Error de conexión al cargar reseñas");
    } finally {
      setLoadingResenas(false);
    }
  };

  cargarResenas();
}, [seleccionado?.id_alojamiento]);


const promedio =
  resenas.length > 0
    ? resenas.reduce((acc, r) => acc + (Number(r.calificacion) || 0), 0) / resenas.length
    : 0;

const rating = Math.round(promedio); 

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

  const eliminarAlojamiento = async (id: number) => {
  const ok = window.confirm(
    "¿Estás seguro de eliminar este alojamiento?\nEsta acción no se puede deshacer."
  );
  if (!ok) return;

  try {
    const resp = await fetch(
      `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/alojamientos/eliminar/${id}`,
      {
        method: "DELETE",
      }
    );

    const data = await resp.json().catch(() => null);

    if (!resp.ok) {
      alert(data?.message || "Error al eliminar alojamiento");
      return;
    }

    // ✅ quitar del estado local
    setAlojamientos((prev) =>
      prev.filter((a) => a.id_alojamiento !== id)
    );

    // cerrar panel
    setSeleccionado(null);
    setModelAlojamiento(true);

    alert("Alojamiento eliminado correctamente");
  } catch (error) {
    console.error(error);
    alert("No se pudo conectar con el servidor");
  }
};
const toggleVisibilidad = async (id: number, estadoActual: string) => {
  const endpoint =
    estadoActual === "ACTIVO"
      ? `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/alojamientos/ocultar/${id}`
      : `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/alojamientos/activar/${id}`;

  try {
    const resp = await fetch(endpoint, { method: "PUT" });
    const data = await resp.json().catch(() => null);

    if (!resp.ok) {
      alert(data?.message || "Error al cambiar visibilidad");
      return;
    }

    const nuevoEstado = estadoActual === "ACTIVO" ? "OCULTO" : "ACTIVO";

    // ✅ actualizar lista
    setAlojamientos((prev) =>
      prev.map((a) =>
        a.id_alojamiento === id ? { ...a, estado: nuevoEstado } : a
      )
    );

    // ✅ actualizar seleccionado
    setSeleccionado((prev: any) =>
      prev ? { ...prev, estado: nuevoEstado } : prev
    );

    alert(nuevoEstado === "ACTIVO" ? "ACTIVADO correctamente" : "OCULTADO correctamente");
  } catch (error) {
    console.error(error);
    alert("No se pudo conectar con el servidor");
  }
};

const responderResena = async (idResena: number) => {
  const texto = textoRespuesta.trim();
  if (!texto) {
    alert("Escribí una respuesta primero.");
    return;
  }

  setSavingRespuesta(true);
  try {
    const resp = await fetch(
      `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/resenas/responder/${idResena}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ respuesta: texto }),
      }
    );

    const json = await resp.json().catch(() => null);

    if (!resp.ok || json?.success === false) {
      alert(json?.message || "No se pudo guardar la respuesta.");
      return;
    }

    // ✅ actualizar en UI
    setResenas((prev) =>
      prev.map((r) =>
        r.id_resena === idResena
          ? { ...r, respuesta: texto, fecha_respuesta: new Date().toISOString() }
          : r
      )
    );

    // cerrar editor
    setRespondiendoId(null);
    setTextoRespuesta("");
  } catch (e) {
    alert("No se pudo conectar con el servidor.");
  } finally {
    setSavingRespuesta(false);
  }
};
  return (
    <div  className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
      {ModelAlojamiento && (
      <div className="mx-auto w-full max-w-5xl bg-emerald-900/25 border border-emerald-400/20 backdrop-blur-md shadow-xl p-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-emerald-50">Bienvenido, {name}</h1>
            <p className="text-sm text-emerald-200/70">
              Aquí podrás ver todos tus alojamientos
            </p>
          </div>

         <div className="flex items-center gap-3">
  <button
    onClick={() => navigate("/panel_socio/registro")}
    className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"

  >
    <PlusIcon className="h-5 w-5" />
    Nuevo alojamiento
  </button>

  <div className="relative group">
    <button
      onClick={() => navigate("/panel_socio/calendario_socio")}
    className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"

      aria-label="Ver calendario"
    >
      <CalendarDaysIcon className="h-5 w-5" />
    </button>

    {/* Tooltip */}
    <div
      className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2
                 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1
                 text-xs text-white opacity-0 shadow-lg
                 group-hover:opacity-100 transition"
    >
      Ver calendario
    </div>
  </div>
</div>

        </div>

        {Alojamientos.length === 0 ? (
          <div className="rounded-xl border border-dashed  border-emerald-400/30 bg-emerald-900/20 backdrop-blur  p-8 text-center text-emerald-100/80">
            No tienes alojamientos registrados todavía.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Alojamientos.map((a) => {
             const portada =
      a?.fotos?.[0]?.url_foto
    ? `data:image/jpeg;base64,${a.fotos[0].url_foto}`
    : "https://via.placeholder.com/600x400?text=Sin+imagen";

              return (
                <button
                  key={a?.id_alojamiento ?? a?.id ?? a?.nombre}
                  type="button"
                  onClick={() => {
                    setSeleccionado(a);
                    setModelAlojamiento(false);

                  }}
                  className="text-left rounded-2xl border-emerald-400/30 bg-emerald-800/80 overflow-hidden hover:shadow-md transition"
                >
                  <div className="h-40 w-full bg-slate-200/10 overflow-hidden">
                    <img
                      src={portada}
                      alt={a?.nombre ?? "Alojamiento"}
                      className="h-40 w-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src =
                          "https://via.placeholder.com/600x400?text=Sin+imagen";
                      }}
                    />
                  </div>

                  <div className="p-4">
                    <h3 className="font-bold text-slate-100 line-clamp-1">
                      {a?.nombre ?? "Sin nombre"}
                    </h3>
                    <p className="text-sm text-slate-100 line-clamp-1">
                      {a?.destino ?? "Sin destino"}
                    </p>

                    <div className="mt-3 flex items-center justify-between text-sm">
                      <span className="text-slate-100">
                        Capacidad: <b>{a?.capacidad ?? "-"}</b>
                      </span>
                      <span className="text-slate-300 font-semibold">
                        Q {Number(a?.precio_noche ?? 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* MODAL */}
 {seleccionado && (
<div className="mx-auto w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6 p-8">

    {/* PANEL GRANDE (DERECHA) */}
<div className="md:col-span-2 rounded-2xl p-6 space-y-6
                bg-emerald-900/25 border border-emerald-400/20
                backdrop-blur-md shadow-xl text-emerald-50">

      {/* 📸 GALERÍA DE FOTOS */}
      <div>
        <h3 className="font-bold text-lg mb-3">
          {seleccionado.nombre}
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {Array.isArray(seleccionado.fotos) &&
  seleccionado.fotos.map((foto: any, i: number) => {
    const src = foto?.url_foto
      ? `data:image/jpeg;base64,${foto.url_foto}`
      : "https://via.placeholder.com/600x400?text=Sin+imagen";

    return (
      <img
        key={i}
        src={src}
        alt={`foto-${i}`}
        className="h-40 w-full object-cover rounded-xl"
      />
    );
  })}

        </div>
      </div>

      <div>
        <h4 className="font-semibold text-sm mb-1 text-emerald-100">Descripción</h4>
<p className="text-sm text-emerald-100/80">
          {seleccionado.descripcion || "Sin descripción"}
        </p>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
       <button
  className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
  onClick={() => {
    navigate("/panel_socio/editar_alojamiento", { state: { alojamiento: seleccionado } });
  }}
>
  <PencilSquareIcon className="h-5 w-5" />

  Editar
</button>


  <button
  className="flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600"
  onClick={() =>
    toggleVisibilidad(seleccionado.id_alojamiento, seleccionado.estado)
  }
>
  {estaVisible ? (
    <EyeSlashIcon className="h-5 w-5" />
  ) : (
    <EyeIcon className="h-5 w-5" />
  )}
  {estaVisible ? "Ocultar" : "Activar"}
</button>


        <button
          className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          onClick={() => {alert("Eliminar alojamiento")

            eliminarAlojamiento(seleccionado.id_alojamiento);
          }}
        >
          <TrashIcon className="h-5 w-5" />

          Eliminar
        </button>
      </div>
    </div>

<div className="md:col-span-1 rounded-2xl p-6
                bg-emerald-900/25 border border-emerald-400/20
                backdrop-blur-md shadow-xl text-emerald-50">
  <h3 className="font-bold mb-1">Reseñas Y Comentarios</h3>

  {/* ⭐ promedio */}
  <div className="mt-4">
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <StarIcon
            key={n}
            className={`h-5 w-5 ${n <= rating ? "text-yellow-400" : "text-gray-300"}`}
          />
        ))}
      </div>

<span className="text-sm font-semibold text-emerald-50">
        {promedio.toFixed(1)}
      </span>
<span className="text-xs text-emerald-100/70">
        ({resenas.length} {resenas.length === 1 ? "reseña" : "reseñas"})
      </span>
    </div>

    {/* estados */}
    {loadingResenas && (
      <p className="mt-3 text-sm text-emerald-100/70">Cargando reseñas...</p>
    )}

    {errorResenas && (
      <p className="mt-3 text-sm text-emerald-100/70">{errorResenas}</p>
    )}

    {!loadingResenas && !errorResenas && resenas.length === 0 && (
      <p className="mt-3 text-sm text-emerald-100/70">
        Este alojamiento aún no tiene reseñas.
      </p>
    )}

    {/* lista */}
    <div className="mt-4 space-y-4 max-h-[420px] overflow-auto pr-1">
      {resenas.map((r) => (
<div key={r.id_resena} className="rounded-xl p-3
                                 bg-black/10 border border-emerald-400/15">
          <div className="flex items-start justify-between gap-2">
            <div>
<p className="text-sm font-semibold text-emerald-50">
                {r.cliente?.nombre_completo ||
                  `${r.cliente?.nombre ?? "Cliente"} ${r.cliente?.apellido ?? ""}`.trim()}
              </p>
              <p className="text-xs text-emerald-100/70">
                {new Date(r.fecha).toLocaleString()}
              </p>
            </div>

            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <StarIcon
                  key={n}
                  className={`h-4 w-4 ${
                    n <= (Number(r.calificacion) || 0) ? "text-yellow-400" : "text-gray-300"
                  }`}
                />
              ))}
            </div>
          </div>

          <p className="mt-2 text-sm text-emerald-100/80">
            {r.comentario || "Sin comentario"}
          </p>

{/* acciones */}
<div className="mt-3 flex items-center gap-2">
  <button
    type="button"
className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold
           text-emerald-50 border border-emerald-400/20
           hover:bg-white/15 transition"
    onClick={() => {
      // si ya tenía respuesta, igual permitimos editarla
      setRespondiendoId(r.id_resena);
      setTextoRespuesta(r.respuesta?.trim() ? r.respuesta : "");
    }}
  >
    {r.respuesta && r.respuesta.trim() !== "" ? "Editar respuesta" : "Responder"}
  </button>

  {respondiendoId === r.id_resena && (
    <button
      type="button"
className="rounded-lg bg-rose-500/15 px-3 py-1.5 text-xs font-semibold
           text-rose-200 border border-rose-400/20
           hover:bg-rose-500/20 transition"
      onClick={() => {
        setRespondiendoId(null);
        setTextoRespuesta("");
      }}
    >
      Cancelar
    </button>
  )}
</div>

{respondiendoId === r.id_resena && (
  <div className="mt-2">
    <textarea
      value={textoRespuesta}
      onChange={(e) => setTextoRespuesta(e.target.value)}
      rows={3}
className="w-full rounded-xl border border-emerald-400/20 bg-black/10
           p-2 text-sm text-emerald-50 outline-none
           focus:ring-2 focus:ring-emerald-300/30"
      placeholder="Escribí tu respuesta..."
    />
    <button
      type="button"
      disabled={savingRespuesta}
      onClick={() => responderResena(r.id_resena)}
      className="mt-2 w-full rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
    >
      {savingRespuesta ? "Guardando..." : "Guardar respuesta"}
    </button>
  </div>
)}

          {r.respuesta && r.respuesta.trim() !== "" && (
           <div className="mt-3 rounded-lg bg-black/10 border border-emerald-400/15 p-2">
  <p className="text-xs font-semibold text-emerald-100/80">Tu respuesta</p>
  <p className="text-sm text-emerald-100/80">{r.respuesta}</p>
</div>

          )}
        </div>
      ))}
    </div>
  </div>

  <button
    onClick={() => {
      setSeleccionado(null);
      setModelAlojamiento(true);
    }}
className="mt-6 w-full rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold
           text-emerald-50 border border-emerald-400/20
           hover:bg-white/15 transition"
  >
    Volver
  </button>
</div>


  </div>
    )}


    </div>
  );
};

export default PanelSocio;
