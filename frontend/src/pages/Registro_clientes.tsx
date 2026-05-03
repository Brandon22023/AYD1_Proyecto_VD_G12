import React, { useState } from "react";
import Input from "../components/input";
import Button from "../components/Button";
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

const ClienteForm: React.FC<FormProps> = ({
  submitVariant = "primary",
  clearVariant = "ghost",
}) => {
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [telefonoRespaldo, setTelefonoRespaldo] = useState("");
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [foto, setFoto] = useState<File | null>(null);

  const [fotoBase64, setFotoBase64] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const stripDataPrefix = (v?: string | null) =>
    v ? v.replace(/^data:[^;]+;base64,/, "") : null;

  const validate = () => {
    const e: Record<string, string> = {};
    if (!nombre.trim()) e.nombre = "Nombre requerido";
    if (!apellido.trim()) e.apellido = "Apellido requerido";
    if (!telefono.trim()) e.telefono = "Teléfono requerido";
    if (!telefonoRespaldo.trim())
      e.telefonoRespaldo = "Teléfono de respaldo requerido";
    if (!correo.trim()) e.correo = "Correo requerido";
    else if (!/^\S+@\S+\.\S+$/.test(correo)) e.correo = "Correo inválido";

    // Validación de contraseña: mínimo 8 caracteres, al menos una mayúscula, una minúscula y un símbolo
    const pwd = password || "";
    const pwdRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!pwd) e.password = "Contraseña requerida";
    else if (!pwdRegex.test(pwd))
      e.password =
        "Contraseña inválida: mínimo 8 caracteres, debe incluir mayúsculas, minúsculas y símbolos";

    if (password !== passwordConfirm)
      e.passwordConfirm = "Las contraseñas no coinciden";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (!validate()) return;
    setSubmitting(true);

    if (foto && !fotoBase64) {
      const b = await fileToBase64(foto);
      setFotoBase64(stripDataPrefix(b));
    }

    const payload = {
      rol: "CLIENTE",
      nombre,
      apellido,
      telefono,
      telefono_respaldo: telefonoRespaldo,
      email: correo,
      password,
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
        setErrors({ submit: data.message || "Error al registrar cliente" });
        setSubmitting(false);
        return;
      }

      console.log("Registro cliente exitoso:", data);
      // show confirmation modal and block background scroll
      lockScroll();
      setShowModal(true);

      // Limpiar formulario
      setNombre("");
      setApellido("");
      setTelefono("");
      setTelefonoRespaldo("");
      setCorreo("");
      setPassword("");
      setPasswordConfirm("");
      setFoto(null);
      setFotoBase64(null);
      setErrors({});
      setSubmitting(false);
    } catch (error) {
      console.error("Error al registrar:", error);
      setErrors({ submit: "Error de conexión con el servidor" });
      setSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    try {
      unlockScroll();
    } finally {
      setShowModal(false);
    }
  };

  // Devuelto con la misma estructura simple que usan tus otros formularios
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h3 className="text-lg font-semibold">Registro — Cliente</h3>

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
          id="telefonoRespaldo"
          label="Teléfono de respaldo"
          value={telefonoRespaldo}
          onChange={(e) =>
            setTelefonoRespaldo(
              (e.target as HTMLInputElement).value.replace(/\D/g, "")
            )
          }
          inputMode="numeric"
          required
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
        <Input
          id="password"
          label="Contraseña"
          type="password"
          value={password}
          onChange={(e) => setPassword((e.target as HTMLInputElement).value)}
          required
        />
        <Input
          id="passwordConfirm"
          label="Confirmar contraseña"
          type="password"
          value={passwordConfirm}
          onChange={(e) =>
            setPasswordConfirm((e.target as HTMLInputElement).value)
          }
          required
        />
      </div>

      {Object.values(errors).length > 0 && (
        <div className="text-sm text-red-600">
          {Object.values(errors).map((m, i) => (
            <div key={i}>{m}</div>
          ))}
        </div>
      )}

      <div className="flex gap-3">
        <Button
          type="submit"
          variant={submitVariant}
          full
          disabled={submitting}
        >
          {submitting ? "Registrando..." : "Registrar cliente"}
        </Button>
        <Button
          type="button"
          variant={clearVariant}
          onClick={() => {
            setNombre("");
            setApellido("");
            setTelefono("");
            setTelefonoRespaldo("");
            setCorreo("");
            setPassword("");
            setPasswordConfirm("");
            setFoto(null);
            setFotoBase64(null);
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
                Estimado Cliente
              </h4>
              <p className="text-sm text-slate-600 mt-2">
                Su registro fue completado exitosamente.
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

export default ClienteForm;
