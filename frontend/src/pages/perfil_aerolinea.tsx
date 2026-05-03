import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";

const API_BASE =
  (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

const labelMap: Record<string, string> = {
  nombre_compania: "Nombre compañía",
  nit: "NIT",
  email: "Correo electrónico",
  telefono: "Teléfono",
  telefono_respaldo: "Teléfono (respaldo)",
};

const prettyLabel = (k: string) => labelMap[k] ?? k.replace(/_/g, " ");

const PerfilAerolinea: React.FC = () => {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const u = getUserFromToken();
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
    fetch(`${API_BASE}/aerolineas/${encodeURIComponent(String(id))}`, {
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
        console.error("Error fetching perfil aerolinea:", err);
        setError("No se pudo conectar con el servidor");
      })
      .finally(() => setLoading(false));
  }, []);

  const initials = (() => {
    const n = (data?.nombre_compania || "") as string;
    if (n) return `${(n[0] || "").toUpperCase()}`;
    const e = (data?.email || "") as string;
    return (e[0] || "").toUpperCase();
  })();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 py-12 text-white">
      <div className="max-w-4xl mx-auto px-4">
        <div className="rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 shadow-2xl p-8">
          <div className="flex items-center gap-6">
            <div className="w-28 h-28 rounded-full bg-gradient-to-br from-purple-600 to-pink-500 flex items-center justify-center text-white text-3xl font-bold shadow-lg">
              {initials}
            </div>

            <div className="flex-1">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-semibold">
                    Perfil de la aerolínea
                  </h2>
                  <p className="text-sm text-slate-300 mt-1">
                    Información de la aerolínea autenticada
                  </p>
                </div>

                <button
                  onClick={() => navigate("/editar_aerolinea")}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-sm font-medium transition shadow-md"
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
              {Object.keys(data)
                .filter(
                  (k) =>
                    ![
                      "aprobado",
                      "foto_logo",
                      "id_aerolinea",
                      "idAerolinea",
                      "id",
                    ].includes(k)
                )
                .map((k) => (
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

export default PerfilAerolinea;
