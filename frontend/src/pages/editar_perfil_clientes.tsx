import React, { useState } from "react";
import {useNavigate } from "react-router-dom";
import Input from "../components/input";
import Button from "../components/Button";
import Modal from "../components/Modal";
import { getUserFromToken, setAuthenticatedUser } from "../util/auth";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";

type FormState = {
  nombre: string;
  apellido: string;
  telefono: string;
  telefono_respaldo: string;
  email: string;
  contrasena: string;
  confirmar_contrasena: string;
};

const EditarPerfilClientes: React.FC = () => {
  const navigate = useNavigate();
  const logged = getUserFromToken();
  const userId = Number(logged?.id );
  const token =
    typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;

  const [form, setForm] = useState<FormState>({
    nombre: logged?.name ?? "",
    apellido: (logged as any)?.lastname ?? "",
    telefono: (logged as any)?.phone ?? "",
    telefono_respaldo: "",
    email: logged?.email ?? "",
    contrasena: "",
    confirmar_contrasena: "",
  });

  // foto
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileChange = (f?: File | null) => {
    if (preview) {
      try {
        URL.revokeObjectURL(preview);
      } catch {}
    }
    const nf = f ?? null;
    setFile(nf);
    setPreview(nf ? URL.createObjectURL(nf) : null);
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverOutput, setServerOutput] = useState<string | null>(null);

  const API = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

  const handleChange =
    (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((s) => ({ ...s, [k]: e.target.value }));

  // mostrar/ocultar contraseñas
  const [showPwd, setShowPwd] = useState(false);
  const [showPwdConfirm, setShowPwdConfirm] = useState(false);

  // validación: mínimo 8, al menos 1 mayúscula, 1 minúscula y 1 símbolo
  const passwordIsValid = (p: string) => {
    if (!p) return true; // vacío = no cambio
    const re = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\W).{8,}$/;
    return re.test(p);
  };

  const submitProfile = async () => {
    setError(null);
    setSuccess(null);
    setServerOutput(null);

    if (form.contrasena && form.contrasena !== form.confirmar_contrasena) {
      return setError("Las contraseñas no coinciden.");
    }

    if (!passwordIsValid(form.contrasena)) {
      return setError(
        "La contraseña debe tener mínimo 8 caracteres, al menos una mayúscula, una minúscula y un símbolo."
      );
    }

    if (!userId) return setError("Usuario no identificado");

    const payload: Record<string, any> = {};
    if (form.nombre && form.nombre !== (logged as any)?.name)
      payload.nombre = form.nombre;
    if (form.apellido && form.apellido !== (logged as any)?.lastname)
      payload.apellido = form.apellido;
    if (form.telefono && form.telefono !== (logged as any)?.phone)
      payload.telefono = form.telefono;
    if (form.telefono_respaldo)
      payload.telefono_respaldo = form.telefono_respaldo;
    if (form.contrasena) payload.password = form.contrasena;

    if (Object.keys(payload).length === 0) {
      return setError("No hay cambios para enviar.");
    }

    setLoading(true);
    try {
      const url = `${API}/clientes/${userId}/perfil`;
      let res: Response;

      if (file) {
        // enviar como multipart/form-data
        const fd = new FormData();
        fd.append("photo", file);
        // añadir campos no vacíos
        Object.entries(payload).forEach(([k, v]) => fd.append(k, String(v)));
        console.debug(
          "[EDITAR PERFIL] PUT (FormData) ->",
          url,
          "payload keys:",
          Object.keys(payload),
          "photo:",
          file.name
        );
        res = await fetch(url, {
          method: "PUT",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: fd,
        });
      } else {
        console.debug(
          "[EDITAR PERFIL] PUT (JSON) ->",
          url,
          "payload:",
          payload
        );
        res = await fetch(url, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        });
      }

      // leer respuesta (json o texto)
      const text = await res.text();
      let body: any = null;
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }

      if (!res.ok) {
        const msg =
          (body && body.message) ||
          (typeof body === "string" ? body : "Error al actualizar");
        throw new Error(msg);
      }

      setSuccess((body && body.message) || "Perfil actualizado correctamente.");
      setServerOutput(JSON.stringify(body, null, 2));
      try {
        const getUrl = `${API}/clientes/${userId}/perfil`;
        console.debug("[EDITAR PERFIL] GET ->", getUrl);
        const r = await fetch(getUrl, {
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        });
        const data = await r.json().catch(() => null);
        if (r.ok && data && data.data) {
          // actualizar formulario con datos del servidor
          setForm((s) => ({
            ...s,
            nombre: data.data.nombre ?? s.nombre,
            apellido: data.data.apellido ?? s.apellido,
            telefono: data.data.telefono ?? s.telefono,
            telefono_respaldo:
              data.data.telefono_respaldo ?? s.telefono_respaldo,
            email: data.data.email ?? s.email,
          }));
          // actualizar authUser guardado (si quieres que la app use los nuevos datos)
          setAuthenticatedUser(token, {
            id: userId,
            email: data.data.email ?? (logged as any)?.email,
            role: (logged as any)?.role ?? "usuario",
            name: (data.data.nombre ?? (logged as any)?.name) as string,
          });
        }
      } catch (e) {
        /* no bloquear flujo si falla la recarga */
      }
      setTimeout(() => navigate("/", { replace: false }), 900);
    } catch (err: any) {
      // motivo común del 404: URL apuntando al dev server Vite (puedes configurar VITE_API_URL o proxy en vite.config)
      setError(err?.message ?? "Error desconocido");
    } finally {
      setLoading(false);
      setShowConfirm(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6">
      <header className="mb-6">
        <h1 className="text-3xl md:text-4xl font-extrabold text-gradient">
          Editar perfil — Cliente
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Actualiza tus datos. El correo no se puede cambiar desde aquí.
        </p>
      </header>

      <div className="relative">
        <div className="pointer-events-none absolute -left-10 -top-10 w-44 h-44 rounded-full bg-gradient-to-tr from-brand-100 to-sky-100 opacity-70 blur-3xl transform rotate-12"></div>
        <div className="pointer-events-none absolute -right-10 -bottom-10 w-56 h-56 rounded-full bg-gradient-to-br from-emerald-100 via-brand-50 to-white opacity-60 blur-3xl"></div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setShowConfirm(true);
          }}
          className="relative bg-gradient-to-br from-white via-brand-50/60 to-white/95 backdrop-blur-md rounded-3xl shadow-card-lg p-8 grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          <Input
            id="nombre"
            label="Nombre"
            value={form.nombre}
            onChange={handleChange("nombre")}
            className="bg-white shadow-card-sm"
          />
          <Input
            id="apellido"
            label="Apellido"
            value={form.apellido}
            onChange={handleChange("apellido")}
            className="bg-white shadow-card-sm"
          />

          <Input
            id="telefono"
            label="Teléfono"
            value={form.telefono}
            onChange={handleChange("telefono")}
            className="bg-white shadow-card-sm"
          />
          <Input
            id="telefono_respaldo"
            label="Teléfono de respaldo"
            value={form.telefono_respaldo}
            onChange={handleChange("telefono_respaldo")}
            className="bg-white shadow-card-sm"
          />

          <div className="md:col-span-2">
            <Input
              id="email"
              label="Correo electrónico"
              value={form.email}
              onChange={handleChange("email")}
              disabled
              hint="El correo no se puede cambiar."
              className="bg-slate-50 cursor-not-allowed shadow-inner"
            />
          </div>

          {/* contraseña con ojo */}
          <div className="relative">
            <Input
              id="contrasena"
              label="Contraseña"
              type={showPwd ? "text" : "password"}
              value={form.contrasena}
              onChange={handleChange("contrasena")}
              className="bg-white shadow-card-sm pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPwd((s) => !s)}
              className="absolute right-3 top-9 text-slate-500 hover:text-slate-700"
              aria-label={showPwd ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPwd ? (
                <EyeSlashIcon className="h-5 w-5" />
              ) : (
                <EyeIcon className="h-5 w-5" />
              )}
            </button>
          </div>

          <div className="relative">
            <Input
              id="confirmar_contrasena"
              label="Confirmar contraseña"
              type={showPwdConfirm ? "text" : "password"}
              value={form.confirmar_contrasena}
              onChange={handleChange("confirmar_contrasena")}
              className="bg-white shadow-card-sm pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPwdConfirm((s) => !s)}
              className="absolute right-3 top-9 text-slate-500 hover:text-slate-700"
              aria-label={
                showPwdConfirm ? "Ocultar confirmación" : "Mostrar confirmación"
              }
            >
              {showPwdConfirm ? (
                <EyeSlashIcon className="h-5 w-5" />
              ) : (
                <EyeIcon className="h-5 w-5" />
              )}
            </button>
          </div>

          <div className="md:col-span-2 flex items-center justify-end gap-3 mt-2">
            <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="socio"
              disabled={loading}
              onClick={() => setShowConfirm(true)}
              className="transform-gpu"
            >
              {loading ? "Guardando..." : "Guardar cambios"}
            </Button>
          </div>

          {error && (
            <div className="md:col-span-2 text-rose-600 text-sm">{error}</div>
          )}
          {success && (
            <div className="md:col-span-2 text-emerald-600 text-sm">
              {success}
            </div>
          )}

          {serverOutput && (
            <pre className="md:col-span-2 bg-slate-900/5 border border-slate-100 p-4 rounded-md text-sm whitespace-pre-wrap">
              {serverOutput}
            </pre>
          )}
        </form>
      </div>

      <Modal show={showConfirm} onClose={() => setShowConfirm(false)}>
        <div className="p-4 rounded-xl bg-white">
          <h2 className="text-lg font-semibold text-slate-800">
            Confirmar cambios
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Los cambios que realices se guardarán de forma permanente. ¿Deseas
            continuar?
          </p>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="ghost" onClick={() => setShowConfirm(false)}>
              Cancelar
            </Button>
            <Button
              variant="socio"
              onClick={async () => {
                await submitProfile();
              }}
              disabled={loading}
              className="bg-gradient-to-r from-rose-600 to-rose-400 text-white hover:brightness-95"
            >
              {loading ? "Procesando..." : "Sí, enviar"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default EditarPerfilClientes;
