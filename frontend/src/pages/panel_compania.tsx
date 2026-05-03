import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";


const PanelCompania: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();
  const name = (user as any)?.name ?? user?.email ?? "Compañía";

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const API_BASE = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000"; 

  const subirCSV = async () => {
    setMsg(null);
    setError(null);

    if (!file) {
      setError("Seleccioná un archivo CSV primero.");
      return;
    }

    // Validación simple
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("El archivo debe ser .csv");
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();
      // ✅ Key EXACTA: "file"
      formData.append("file", file);

      const token = (user as any)?.token; // si tu getUserFromToken trae token
     

      const res = await fetch(`${API_BASE}/vuelos_csv`, {
        method: "POST",
        body: formData,
        headers: {
          // ❌ NO pongas "Content-Type": "multipart/form-data"
          // ✅ Solo agregá auth si aplica:
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await res.json()
        : await res.text();

      if (!res.ok) {
        // backend puede devolver JSON {message: "..."} o texto
        const backendMsg =
          typeof data === "string" ? data : data?.message ?? "Error al subir CSV";
        throw new Error(backendMsg);
      }

      setMsg(
        typeof data === "string"
          ? "CSV cargado correctamente."
          : data?.message ?? "CSV cargado correctamente."
      );
      setFile(null);
    } catch (e: any) {
      setError(e?.message ?? "Ocurrió un error al subir el CSV.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-card-lg p-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          

          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center justify-center rounded-lg bg-sky-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 active:scale-[0.98] transition"
          >
            Regresar
          </button>
        </div>

        {/* ==== CARGA CSV ==== */}
        <div className="mt-6 rounded-xl border border-slate-200 p-5">
          <h2 className="text-lg font-bold mb-2">Carga masiva (CSV)</h2>
          <p className="text-sm text-slate-600 mb-4">
            Seleccioná tu archivo CSV y súbelo al endpoint <code>/vuelos_csv</code>.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm"
            />

            <button
              onClick={subirCSV}
              disabled={loading || !file}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {loading ? "Subiendo..." : "Subir CSV"}
            </button>
          </div>

          {file && (
            <p className="mt-2 text-xs text-slate-600">
              Archivo seleccionado: <span className="font-semibold">{file.name}</span>
            </p>
          )}

          {msg && (
            <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">
              {msg}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PanelCompania;
