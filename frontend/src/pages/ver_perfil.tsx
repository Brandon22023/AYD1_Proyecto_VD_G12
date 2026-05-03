import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";
import PerfilAerolinea from "./perfil_aerolinea";

const API_BASE =
  (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

const labelMap: Record<string, string> = {
  nombre: "Nombre",
  apellido: "Apellido",
  email: "Correo electrónico",
  telefono: "Teléfono",
  telefono_respaldo: "Teléfono (respaldo)",
};

const prettyLabel = (k: string) => labelMap[k] ?? k.replace(/_/g, " ");

const VerPerfil: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const u = getUserFromToken();
  const role = u?.role;

  useEffect(() => {
    // if user is aerolinea, the dedicated component will handle fetching
    if (role === "aerolinea") return;

    const id = u?.id;
    if (!id) {
      setError("ID de usuario no disponible en el token");
      return;
    }

    setLoading(true);
    const token =
      typeof localStorage !== "undefined"
        ? localStorage.getItem("token")
        : null;
    fetch(`${API_BASE}/clientes/${encodeURIComponent(String(id))}/perfil`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (!json || !json.success) {
          setError(json?.message || "Respuesta inválida del servidor");
        } else {
          setData(json.data || null);
        }
      })
      .catch((err) => {
        console.error("Error fetching perfil:", err);
        setError("No se pudo conectar con el servidor");
      })
      .finally(() => setLoading(false));
  }, [role]);

  // si es aerolinea, delegar al componente específico
  if (role === "aerolinea") return <PerfilAerolinea />;

  // si es socio podríamos mostrar un layout distinto; hoy mostramos el perfil cliente por defecto

  const initials = (() => {
    const n = (data?.nombre || "") as string;
    const a = (data?.apellido || "") as string;
    if (n || a)
      return `${(n[0] || "").toUpperCase()}${(a[0] || "").toUpperCase()}`;
    const e = (data?.email || "") as string;
    return (e[0] || "").toUpperCase();
  })();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 py-12 text-white">
      <div className="max-w-4xl mx-auto px-4">
        <div className="rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl p-8">
          <div className="flex items-center gap-6">
            <div className="w-28 h-28 rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white text-3xl font-bold shadow-lg">
              {initials}
            </div>

            <div className="flex-1">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-semibold">Perfil del cliente</h2>
                  <p className="text-sm text-slate-300 mt-1">
                    Información del usuario autenticado
                  </p>
                </div>

                <button
                  onClick={() => navigate("/editar_perfil")}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-sm font-medium transition shadow-md"
                >
                  Editar perfil
                </button>
              </div>
            </div>
          </div>

          {loading && (
            <div className="mt-8 text-sm text-slate-300">
              Cargando información…
            </div>
          )}

          {error && <div className="mt-8 text-sm text-rose-400">{error}</div>}

          {!loading && !error && data && (
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-6">
              {Object.keys(data).map((k) => (
                <div key={k} className="space-y-1">
                  <div className="text-xs uppercase tracking-wide text-slate-400">
                    {prettyLabel(k)}
                  </div>
                  <div className="text-base font-medium text-slate-100">
                    {String(data[k] ?? "-")}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && !error && !data && (
            <div className="mt-8 text-slate-400">
              No hay información para mostrar.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerPerfil;
