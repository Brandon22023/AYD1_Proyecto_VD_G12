import React, { useState, useRef, useEffect } from "react";
import Button from "../components/Button";
import Input from "../components/input";
import { getUserFromToken } from "../util/auth";

const API = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

type PerfilAerolinea = {
  nombre_compania: string;
  nit: string;
  email: string;
  telefono: string;
  telefono_respaldo?: string;
  foto_logo?: string | null; // data URL or URL
};

const initialPerfil: PerfilAerolinea = {
  nombre_compania: "AeroEjemplo S.A.",
  nit: "1234567-8",
  email: "contacto@aeroejemplo.com",
  telefono: "+502 5555-0000",
  telefono_respaldo: "",
  foto_logo: null,
};

const EditarAerolinea: React.FC = () => {
  const [perfil, setPerfil] = useState<PerfilAerolinea>(initialPerfil);
  const [nombre, setNombre] = useState(perfil.nombre_compania);
  const [telefono, setTelefono] = useState(perfil.telefono);
  const [telefonoRespaldo, setTelefonoRespaldo] = useState(
    perfil.telefono_respaldo || ""
  );
  const [fotoPreview, setFotoPreview] = useState<string | null>(
    perfil.foto_logo || null
  );
  const [fileError, setFileError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // cargar datos actuales de la aerolínea usando el endpoint /aerolineas/:id
    const u = getUserFromToken();
    const id = u?.id;
    if (!id) return;

    (async () => {
      setLoading(true);
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        let res = await fetch(
          `${API}/aerolineas/${encodeURIComponent(String(id))}`,
          {
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          }
        );

        // fallback: algunos despliegues usan la ruta singular
        if (res.status === 404) {
          res = await fetch(
            `${API}/aerolinea/${encodeURIComponent(String(id))}`,
            {
              headers: {
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }
          );
        }

        const txt = await res.text();
        let body: any = null;
        try {
          body = JSON.parse(txt);
        } catch {
          body = txt;
        }

        if (!res.ok) {
          console.error("GET aerolinea error ->", res.status, body);
          setMessage(
            `Error al obtener datos actuales: ${res.status} - ${
              typeof body === "string"
                ? body
                : (body && body.message) || JSON.stringify(body)
            }`
          );
          return;
        }

        const data = body?.data ?? body;
        if (!data) {
          setMessage("No se recibieron datos de la aerolínea");
          return;
        }

        // mapear campos predecibles
        const nombreVal =
          data.nombre_compania ??
          data.nombre ??
          data.company_name ??
          data.nombre_compania;
        const telefonoVal = data.telefono ?? data.phone ?? data.contacto ?? "";
        const telefonoRespVal =
          data.telefono_respaldo ?? data.phone_backup ?? "";
        const fotoVal = data.foto_logo ?? data.logo ?? data.foto ?? null;
        const emailVal = data.email ?? data.correo ?? "";
        const nitVal = data.nit ?? data.identificacion ?? "";

        setPerfil((p) => ({
          ...p,
          nombre_compania: String(nombreVal ?? p.nombre_compania),
          telefono: String(telefonoVal ?? p.telefono),
          telefono_respaldo: String(
            telefonoRespVal ?? p.telefono_respaldo ?? ""
          ),
          foto_logo: fotoVal ?? p.foto_logo,
          email: String(emailVal ?? p.email),
          nit: String(nitVal ?? p.nit),
        }));
        setNombre(String(nombreVal ?? ""));
        setTelefono(String(telefonoVal ?? ""));
        setTelefonoRespaldo(String(telefonoRespVal ?? ""));
        setFotoPreview(fotoVal ?? null);
      } catch (err) {
        console.error("Error fetching aerolinea:", err);
        setMessage("Error al obtener datos actuales");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/"))
      return setFileError("Solo se aceptan imágenes para el logo");
    const reader = new FileReader();
    reader.onload = () => {
      setFotoPreview(String(reader.result));
    };
    reader.onerror = () => setFileError("No se pudo leer el archivo");
    reader.readAsDataURL(f);
  };

  const onEnviarSolicitud = () => {
    if (!nombre.trim())
      return setMessage("El nombre de la compañía es obligatorio");
    if (!telefono.trim()) return setMessage("El teléfono es obligatorio");

    // mock: guardamos datos localmente y mostramos mensaje de envío
    setPerfil((p) => ({
      ...p,
      nombre_compania: nombre.trim(),
      telefono: telefono.trim(),
      telefono_respaldo: telefonoRespaldo.trim(),
      foto_logo: fotoPreview,
    }));

    // enviar solicitud al backend usando el endpoint para aerolinea
    const user = getUserFromToken();
    const id = user?.id;
    if (!id) {
      setMessage(
        "No se pudo obtener el id de la aerolínea. Inicia sesión nuevamente."
      );
      return;
    }

    setMessage(null);
    (async () => {
      try {
        const token =
          typeof localStorage !== "undefined"
            ? localStorage.getItem("token")
            : null;
        const payload = {
          nombre_compania: nombre.trim(),
          telefono: telefono.trim(),
          telefono_respaldo: telefonoRespaldo.trim() || undefined,
        } as any;

        const res = await fetch(
          `${API}/aerolinea/${encodeURIComponent(
            String(id)
          )}/perfil/solicitar-cambio`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify(payload),
          }
        );

        const bodyText = await res.text();
        let body: any = null;
        try {
          body = JSON.parse(bodyText);
        } catch {
          body = bodyText;
        }

        if (!res.ok) {
          const msg =
            (body && body.message) ||
            (typeof body === "string" ? body : "Error al enviar la solicitud");
          setMessage(String(msg));
          return;
        }

        setMessage(
          (body && body.message) || "Solicitud de cambio enviada correctamente."
        );
      } catch (err) {
        console.error("Error al enviar solicitud de cambio aerolinea:", err);
        setMessage("No se pudo conectar con el servidor");
      }
    })();
  };

  const onCancelar = () => {
    // reset a valores iniciales
    setNombre(initialPerfil.nombre_compania);
    setTelefono(initialPerfil.telefono);
    setTelefonoRespaldo(initialPerfil.telefono_respaldo || "");
    setFotoPreview(initialPerfil.foto_logo || null);
    setMessage(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white py-12">
      <div className="mx-auto w-full max-w-3xl px-6">
        <h1 className="text-2xl font-semibold mb-4">
          Editar perfil — Compañía aérea
        </h1>

        <div className="rounded-2xl bg-white/5 p-6 mb-6">
          <p className="text-sm text-slate-300">
            Aquí puedes solicitar cambios en el perfil de la compañía. Estos
            cambios deben ser aprobados por un administrador antes de aplicarse.
          </p>
        </div>

        <div className="rounded-2xl bg-white/5 p-6">
          <div className="grid grid-cols-1 gap-4">
            <div>
              <Input
                label="Nombre de la compañía"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Input
                  label="Teléfono"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                />
              </div>
              <div>
                <Input
                  label="Teléfono de respaldo (opcional)"
                  value={telefonoRespaldo}
                  onChange={(e) => setTelefonoRespaldo(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button onClick={onEnviarSolicitud}>
                Enviar solicitud de cambios
              </Button>
              <Button variant="ghost" onClick={onCancelar}>
                Restablecer
              </Button>
            </div>

            {message && <div className="text-sm text-amber-200">{message}</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EditarAerolinea;
