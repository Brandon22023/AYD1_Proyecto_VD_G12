import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserCircleIcon, ArrowLeftIcon } from "@heroicons/react/24/outline";
import { getUserFromToken } from "../util/auth";

const PerfilSocios: React.FC = () => {
  const navigate = useNavigate();
  const [socio, setSocio] = useState<any | null>(null);

  const user = getUserFromToken();
  const idSocio = (user as any)?.id_socio ?? (user as any)?.id;

  useEffect(() => {
    const cargarSocio = async () => {
      try {
        const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
        const resp = await fetch(`${apiUrl}/socios/${idSocio}`);
        const json = await resp.json().catch(() => ({}));
        if (!resp.ok) return;
        setSocio(json.data);
      } catch (error) {
        console.error("Error al cargar datos de socio", error);
      }
    };

    if (idSocio) cargarSocio();
  }, [idSocio]);

  const labelClass = "text-xs uppercase tracking-widest text-white/70";
  const cardClass =
    "rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-6 shadow-[0_20px_60px_rgba(0,0,0,0.25)]";

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
      <div className="mx-auto w-full max-w-5xl px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 border border-white/10 backdrop-blur p-2">
              <UserCircleIcon className="h-7 w-7 text-white/90" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold">Perfil Socio</h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/panel_socio")}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 transition"
            >
              <ArrowLeftIcon className="h-5 w-5" />
              Volver
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={`lg:col-span-2 ${cardClass}`}>
            <h2 className="text-lg font-bold mb-4">Información del socio</h2>

            {socio ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                <div className="flex justify-center md:justify-start">
                  {socio.foto_perfil ? (
                    <img
                      src={`data:image/*;base64,${socio.foto_perfil}`}
                      alt="Foto de perfil"
                      className="h-36 w-36 rounded-full object-cover border border-white/20 shadow"
                    />
                  ) : (
                    <UserCircleIcon className="h-36 w-36 text-white/30" />
                  )}
                </div>

                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    <span className="inline-flex px-2 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-200">
                      {socio.estado_socio}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-white/60">Cargando...</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerfilSocios;
