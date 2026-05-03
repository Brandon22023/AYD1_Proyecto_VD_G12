import React, { useState } from "react";
import Input from "../components/input";
import Button from "../components/Button";
import Modal from "../components/Modal";
import { lockScroll, unlockScroll } from "../util/modal";

type FormProps = {
  submitVariant?: "primary" | "socio" | "compania" | "ghost";
  clearVariant?: "primary" | "socio" | "compania" | "ghost";
};

const CompaniaForm: React.FC<FormProps> = ({
  submitVariant = "compania",
  clearVariant = "ghost",
}) => {
  const [empresa, setEmpresa] = useState("");
  const [telefono, setTelefono] = useState("");
  const [telefonoRespaldo, setTelefonoRespaldo] = useState("");
  const [correo, setCorreo] = useState("");
  const [nit, setNit] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showModal, setShowModal] = useState(false);

  const handleCloseModal = () => {
    try {
      unlockScroll();
    } finally {
      setShowModal(false);
    }
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!empresa.trim()) e.empresa = "Nombre de la compañía requerido";
    if (!telefono.trim()) e.telefono = "Teléfono requerido";
    if (!correo.trim()) e.correo = "Correo requerido";
    if (!nit.trim()) e.nit = "NIT requerido";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (!validate()) return;

    const payload = {
      rol: "AEROLINEA",
      nombre_compania: empresa,
      telefono,
      telefono_respaldo: telefonoRespaldo,
      email: correo,
      nit,
    };

    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const response = await fetch(`${apiUrl}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrors({ submit: data.message || "Error al registrar compañía" });
        return;
      }

      console.log("Registro compañía exitoso:", data);
      lockScroll();
      setShowModal(true);

      // Limpiar formulario
      setEmpresa("");
      setTelefono("");
      setTelefonoRespaldo("");
      setCorreo("");
      setNit("");
      setErrors({});
    } catch (error) {
      console.error("Error al registrar:", error);
      setErrors({ submit: "Error de conexión con el servidor" });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-lg font-semibold">Registro — Compañía</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          id="empresa"
          label="Nombre de la compañía"
          value={empresa}
          onChange={(e) => setEmpresa((e.target as HTMLInputElement).value)}
          required
        />
        <Input
          id="nit"
          label="NIT / Identificación fiscal"
          value={nit}
          onChange={(e) => setNit((e.target as HTMLInputElement).value)}
          required
        />
        <Input
          id="telefono"
          label="Teléfono"
          value={telefono}
          onChange={(e) =>
            setTelefono((e.target as HTMLInputElement).value.replace(/\D/g, ""))
          }
          inputMode="numeric"
          required
        />
        <Input
          id="telefonoRes"
          label="Teléfono de respaldo (opcional)"
          value={telefonoRespaldo}
          onChange={(e) =>
            setTelefonoRespaldo(
              (e.target as HTMLInputElement).value.replace(/\D/g, "")
            )
          }
          inputMode="numeric"
        />
        <div className="md:col-span-2">
          <Input
            id="correo"
            label="Correo electrónico"
            type="email"
            value={correo}
            onChange={(e) => setCorreo((e.target as HTMLInputElement).value)}
            required
          />
        </div>
      </div>

      {Object.values(errors).length > 0 && (
        <div className="text-sm text-red-600">
          {Object.values(errors).map((m, i) => (
            <div key={i}>{m}</div>
          ))}
        </div>
      )}

      <div className="flex gap-3">
        <Button type="submit" variant={submitVariant} full>
          Registrar compañía
        </Button>
        <Button
          type="button"
          variant={clearVariant}
          onClick={() => {
            setEmpresa("");
            setTelefono("");
            setTelefonoRespaldo("");
            setCorreo("");
            setNit("");
            setErrors({});
          }}
        >
          Limpiar
        </Button>
      </div>
      {showModal && (
        <Modal show={showModal} onClose={handleCloseModal}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h4 className="text-lg font-semibold text-slate-800">
                Registro Exitoso
              </h4>
              <p className="text-sm text-slate-600 mt-2">
                Por favor esperar la confirmacion de algun administrador. Gracias.
              </p>
            </div>
            <button
              onClick={handleCloseModal}
              aria-label="Cerrar"
              className="ml-2 rounded-full p-1 text-slate-600 hover:bg-white/60 hover:text-slate-800 transition"
            >
              ✕
            </button>
          </div>

          <div className="mt-6 flex justify-end">
            <Button onClick={handleCloseModal} variant="primary">
              Aceptar
            </Button>
          </div>
        </Modal>
      )}
    </form>
  );
};

export default CompaniaForm;
