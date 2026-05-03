import React, { useMemo, useState } from "react";
import Modal from "../components/Modal";
import { TrashIcon, PencilIcon, PlusIcon } from "@heroicons/react/24/outline";

type Cupon = {
  id: number;
  codigo: string;
  descuento: number; // porcentaje
  inicio?: string; // ISO date
  fin?: string; // ISO date
  activo: boolean;
};

const initialCupones: Cupon[] = [
  {
    id: 1,
    codigo: "NAVIDAD25",
    descuento: 25,
    inicio: "2025-12-15",
    fin: "2026-01-10",
    activo: true,
  },
  {
    id: 2,
    codigo: "VERANO15",
    descuento: 15,
    inicio: "2026-06-01",
    fin: "2026-08-31",
    activo: false,
  },
];

const tipos = [{ value: "VUELO", label: "Vuelo" }];

const CuponesAerolinea: React.FC = () => {
  const [cupones, setCupones] = useState<Cupon[]>(initialCupones);
  const [editing, setEditing] = useState<Cupon | null>(null);
  const [showForm, setShowForm] = useState(true);

  const [codigo, setCodigo] = useState("");
  const [descuento, setDescuento] = useState<number>(10);
  const [fin, setFin] = useState<string>("");
  const [tipo, setTipo] = useState<string>(tipos[0].value);
  const [message, setMessage] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const resetForm = () => {
    setEditing(null);
    setCodigo("");
    setDescuento(10);
    setFin("");
    setTipo(tipos[0].value);
    setShowForm(false);
  };

  const onSave = () => {
    if (!codigo.trim()) return setMessage("Código es obligatorio");
    if (descuento <= 0 || descuento > 100)
      return setMessage("Descuento inválido");

    // preparar payload para backend
    const authRaw =
      typeof localStorage !== "undefined"
        ? localStorage.getItem("authUser")
        : null;
    let idCreador = 1;
    try {
      const parsed = authRaw ? JSON.parse(authRaw) : null;
      if (parsed && parsed.id) idCreador = Number(parsed.id);
    } catch {}

    if (!fin || !fin.trim())
      return setMessage("Fecha de expiración es obligatoria");

    // normalize fecha: accept dd/mm/yyyy from manual input and convert to yyyy-mm-dd
    let fechaExp = fin;
    if (fechaExp.includes("/")) {
      const parts = fechaExp.split("/");
      if (parts.length === 3) {
        // input like DD/MM/YYYY
        fechaExp = `${parts[2]}-${parts[1].padStart(
          2,
          "0"
        )}-${parts[0].padStart(2, "0")}`;
      }
    }

    const payload = {
      codigo: codigo.trim().toUpperCase(),
      descuento: Number(descuento),
      fecha_expiracion: fechaExp,
      tipo: tipo || "ALOJAMIENTO",
      id_creador: Number(idCreador),
    };

    const API_BASE =
      (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

    (async () => {
      setLoading(true);
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("authToken")
            : null;
        console.log("Enviando payload cupon:", payload);
        const res = await fetch(`${API_BASE}/cupones`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        });

        const text = await res.text().catch(() => null);
        let data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (e) {
          console.warn("Respuesta no JSON:", text);
        }

        console.log("Respuesta /cupones ->", res.status, data ?? text);

        if (!res.ok) {
          setMessage(data?.message || `Error: ${res.status}`);
          return;
        }

        if (!data || !data.success) {
          setMessage(data?.message || "Respuesta inesperada del servidor");
          return;
        }

        // insertar resultado al listado
        const creado = {
          id: data.id_cupon || Math.max(0, ...cupones.map((c) => c.id)) + 1,
          codigo: payload.codigo,
          descuento: payload.descuento,
          inicio: undefined,
          fin: payload.fecha_expiracion,
          activo: true,
        } as Cupon;

        setCupones((cur) => [creado, ...cur]);
        setMessage("Cupón creado correctamente");
        resetForm();
        setShowSuccessModal(true);
      } catch (err) {
        console.error("Error creando cupón:", err);
        setMessage("Error al conectar con el servidor");
      } finally {
        setLoading(false);
      }
    })();
  };

  const onEdit = (c: Cupon) => {
    setEditing(c);
    setCodigo(c.codigo);
    setDescuento(c.descuento);
    setFin(c.fin ?? "");
    setShowForm(true);
  };

  const onDelete = (id: number) => {
    if (!confirm("¿Eliminar este cupón?")) return;
    setCupones((cur) => cur.filter((c) => c.id !== id));
    setMessage("Cupón eliminado (mock)");
  };

  const onSend = (c: Cupon) => {
    // comportamiento mock: abrir form con política manual por defecto
    setEditing(c);
    setShowForm(true);
    setTipo("ALOJAMIENTO");
    setMessage(`Preparado para enviar ${c.codigo} (mock)`);
  };

  const listaCupones = useMemo(() => cupones, [cupones]);

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white py-12">
        <div className="mx-auto max-w-4xl px-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-semibold">Cupones — Aerolínea</h1>
          </div>

          {message && (
            <div className="mb-4 text-sm text-amber-200">{message}</div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {showForm && (
              <div className="rounded-2xl bg-white/5 p-6">
                <h3 className="font-semibold mb-3">
                  {editing ? "Editar cupón" : "Crear cupón"}
                </h3>

                <div className="grid gap-3">
                  <div>
                    <label className="text-sm text-slate-300 block">
                      Código
                    </label>
                    <input
                      value={codigo}
                      onChange={(e) => setCodigo(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-white text-slate-900 p-2"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-slate-300 block">
                      Descuento (%)
                    </label>
                    <input
                      type="number"
                      value={descuento}
                      onChange={(e) => setDescuento(Number(e.target.value))}
                      className="mt-1 w-40 rounded-xl bg-white text-slate-900 p-2"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-slate-300 block">
                      Fecha de expiración
                    </label>
                    <input
                      type="date"
                      value={fin}
                      onChange={(e) => setFin(e.target.value)}
                      className="mt-1 rounded-xl bg-white text-slate-900 p-2"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-slate-300 block">
                      Tipo de cupón
                    </label>
                    <select
                      value={tipo}
                      onChange={(e) => setTipo(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-white text-slate-900 p-2"
                    >
                      {tipos.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Destinatarios eliminado: no es necesario enviar correos desde frontend */}

                  <div className="flex items-center gap-3">
                    <button
                      onClick={onSave}
                      className="rounded-lg bg-sky-600 px-4 py-2"
                      disabled={loading}
                    >
                      {loading ? "Guardando..." : "Guardar"}
                    </button>
                    <button
                      onClick={resetForm}
                      className="rounded-lg bg-white/10 px-4 py-2"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <Modal show={showSuccessModal} onClose={() => setShowSuccessModal(false)}>
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Cupón creado</h3>
          <p>El cupón se creó correctamente.</p>
          <div className="flex justify-end">
            <button
              onClick={() => setShowSuccessModal(false)}
              className="rounded-lg bg-sky-600 px-4 py-2 text-white"
            >
              Cerrar
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default CuponesAerolinea;
