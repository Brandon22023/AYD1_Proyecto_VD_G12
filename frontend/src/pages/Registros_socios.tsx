import React, { useState } from "react";
import Input from "../components/input";
import Button from "../components/Button";
import Foto from "../components/foto";
import SimpleRadioGroup from "../components/Simpleradiogroup";
import Modal from "../components/Modal";
import { lockScroll, unlockScroll } from "../util/modal";

type FormProps = {
  submitVariant?: "primary" | "socio" | "compania" | "ghost";
  clearVariant?: "primary" | "socio" | "compania" | "ghost";
};

const fileToBase64 = (f?: File | null) =>
  new Promise<string | null>((res) => {
    if (!f) return res(null);
    const r = new FileReader();
    r.onload = () => res((r.result as string) || null);
    r.readAsDataURL(f);
  });

const SocioForm: React.FC<FormProps> = ({
  submitVariant = "socio",
  clearVariant = "ghost",
}) => {
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [cui, setCui] = useState("");
  const [telefono, setTelefono] = useState("");
  const [telefonoRespaldo, setTelefonoRespaldo] = useState("");
  const [correo, setCorreo] = useState("");
  const [genero, setGenero] = useState("masculino");
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [fotoBase64, setFotoBase64] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showModal, setShowModal] = useState(false);

  const handleCloseModal = () => {
    try {
      unlockScroll();
    } finally {
      setShowModal(false);
    }
  };

  const stripDataPrefix = (v?: string | null) =>
    v ? v.replace(/^data:[^;]+;base64,/, "") : null;

  const onFileChange = (f?: File | null) => {
    if (!f) {
      setFoto(null);
      setFotoPreview(null);
      setFotoBase64(null);
      return;
    }
    setFoto(f);
    const url = URL.createObjectURL(f);
    setFotoPreview(url);
    const r = new FileReader();
    r.onload = () => setFotoBase64(stripDataPrefix(r.result as string));
    r.readAsDataURL(f);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!nombre.trim()) e.nombre = "Nombre requerido";
    if (!apellido.trim()) e.apellido = "Apellido requerido";
    if (!cui.trim()) e.cui = "CUI requerido";
    if (!telefono.trim()) e.telefono = "Teléfono requerido";
    if (!correo.trim()) e.correo = "Correo requerido";
    if (!foto) e.foto = "Fotografía requerida";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (!validate()) return;

    const payload = {
      rol: "SOCIO",
      nombre,
      apellido,
      cui,
      telefono,
      telefono_respaldo: telefonoRespaldo,
      email: correo,
      genero,
      foto_perfil: fotoBase64,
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
        setErrors({ submit: data.message || "Error al registrar socio" });
        return;
      }

      console.log("Registro socio exitoso:", data);
      lockScroll();
      setShowModal(true);

      // Limpiar formulario
      setNombre("");
      setApellido("");
      setCui("");
      setTelefono("");
      setTelefonoRespaldo("");
      setCorreo("");
      setFoto(null);
      setFotoPreview(null);
      setFotoBase64(null);
      setErrors({});
    } catch (error) {
      console.error("Error al registrar:", error);
      setErrors({ submit: "Error de conexión con el servidor" });
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        <h3 className="text-lg font-semibold">Registro — Socio</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            id="nombre"
            label="Nombre"
            value={nombre}
            onChange={(e) => setNombre((e.target as HTMLInputElement).value)}
            required
          />
          <Input
            id="apellido"
            label="Apellido"
            value={apellido}
            onChange={(e) => setApellido((e.target as HTMLInputElement).value)}
            required
          />
          
          <div className="md:col-span-2">
            <Input
            id="cui"
            label="CUI"
            value={cui}
            onChange={(e) => setCui((e.target as HTMLInputElement).value)}
            required
            />
          </div>
          <Input
            id="telefono"
            label="Teléfono"
            value={telefono}
            onChange={(e) =>
              setTelefono(
                (e.target as HTMLInputElement).value.replace(/\D/g, "")
              )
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

        <div className="flex items-center gap-6">
          <Foto file={foto} preview={fotoPreview} onFileChange={onFileChange} />
          <div className="flex-1">
            <SimpleRadioGroup
              name="genero"
              label="Género"
              value={genero}
              onChange={setGenero}
              options={[
                { value: "masculino", label: "Masculino" },
                { value: "femenino", label: "Femenino" },
              ]}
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
            Registrar socio
          </Button>
          <Button
            type="button"
            variant={clearVariant}
            onClick={() => {
              setNombre("");
              setApellido("");
              setCui("");
              setTelefono("");
              setTelefonoRespaldo("");
              setCorreo("");
              setFoto(null);
              setFotoPreview(null);
              setFotoBase64(null);
              setErrors({});
            }}
          >
            Limpiar
          </Button>
        </div>
      </form>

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
    </>
  );
};

export default SocioForm;
