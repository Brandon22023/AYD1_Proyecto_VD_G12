import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircleIcon } from "@heroicons/react/24/outline";

import { GlobeAltIcon } from "@heroicons/react/24/outline";
import { ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import { UserGroupIcon } from "@heroicons/react/24/outline";
import { XCircleIcon } from "@heroicons/react/24/outline";
import Input from "../components/input";
import { InformationCircleIcon } from "@heroicons/react/24/outline";



const Admin: React.FC = () => {
        const navigate = useNavigate();
        const [loading, setLoading] = useState(false);
const [msg, setMsg] = useState<string | null>(null);
const [error, setError] = useState<string | null>(null);
const [mensaje_salida, setMensajeSalida] = useState("");
const [mostrarMensajeSalida, setMostrarMensajeSalida] = useState(false);


        const [PendientesSocios, setPendientesSocios] = useState<any[]>([]);
const [socioSeleccionado, setSocioSeleccionado] = useState<number | null>(null);
const [citaSelecionada, setcitaSelecionada] = useState<number | null>(null);

  const [Modelsocios, setModelsocios] = useState(true);
    const [ModelAerolinea, setModelAerolinea] = useState(false);
    const[CitasAerolineas,setCitasAerolineas]=useState<any[]>([]);
        const [ModelCitas, setModelCitas] = useState(false);
const [aerolineaEnProceso, setAerolineaEnProceso] = useState<number | null>(null);
const [citaEnProceso, setcitaEnProceso] = useState<number | null>(null);


        const [verBotonCita, setverBotonCita] = useState(false);
        const [AgendarCita,SetAgendarCita]=useState(false);

    const [AerolineaSeleccionado, SetAerolineaSeleccionado] = useState<number | null>(null);
    const [nombreAerolinea, SetnombreAerolinea] = useState<string | null>(null);

            const [AerolineaPendiente, setAerolineaPendiente] = useState<any[]>([]);


  const [ModelAdmin, setModelAdmin] = useState(false);
    const [fecha, setFecha] =useState("");

      const [Descripcion, setDescripcion] =useState("");

  const [Email, setEmail] =useState("");
  const [Password, setPassword] =useState("");
  const [Telefono, setTelefono] =useState("");
  const [TelefonoRespaldo, setTelefonoRespaldo] =useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
 const mostrarSalida = (texto: string) => {
  setMensajeSalida(texto);
  setMostrarMensajeSalida(true);

  setTimeout(() => {
    setMostrarMensajeSalida(false);
  }, 2500);
};

const validate = () => {
  const e: Record<string, string> = {};

  if (!Email.trim()) e.Email = "Email requerido";
  if (!Telefono.trim()) e.Telefono = "Teléfono requerido";
  if (!TelefonoRespaldo.trim()) e.TelefonoRespaldo = "Teléfono de respaldo requerido";
  if (!Password.trim()) e.Password = "Contraseña requerida";

  setErrors(e);
  return Object.keys(e).length === 0;
};


const handleSubmit = async (ev?: React.FormEvent) => {
  ev?.preventDefault();
  setMsg(null);
  setError(null);

  if (!validate()) return;

  setLoading(true);

  const payload = {
    rol: "ADMIN",
    email: Email,
    password: Password,
    telefono: Telefono,
    telefono_respaldo: TelefonoRespaldo,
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
      setError(data.message || "Error al registrar administrador");
      setLoading(false);
      return;
    }

    console.log("Administrador registrado exitosamente:", data);
    setMsg("Administrador registrado exitosamente");

    // Limpiar formulario
    setEmail("");
    setPassword("");
    setTelefono("");
    setTelefonoRespaldo("");
    setErrors({});
    setLoading(false);
  } catch (err) {
    console.error("Error al registrar admin:", err);
    setError("Error de conexión con el servidor");
    setLoading(false);
  }
};

 useEffect(() => {
  const cargarUsuarios = async () => {
    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const resp = await fetch(`${apiUrl}/admin/socios/pendientes`);
      const json = await resp.json();

      if (!resp.ok) {
        console.error("Respuesta no ok:", json);
        return;
      }

      const lista = Array.isArray(json.data) ? json.data : [];
      setPendientesSocios(lista);
    } catch (error) {
      console.error("Error al cargar usuarios", error);
    }
  };

  cargarUsuarios();
}, []);


useEffect(() => {
  const cargarUsuarios = async () => {
    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const resp = await fetch(`${apiUrl}/ver_citas_aerolineas`);
      const json = await resp.json();

      if (!resp.ok) {
        console.error("Respuesta no ok:", json);
        return;
      }

      setCitasAerolineas(Array.isArray(json) ? json : []);
    } catch (error) {
      console.error("Error al cargar usuarios", error);
    }
  };

  cargarUsuarios();
}, []);


useEffect(() => {
  const cargarAerolinea = async () => {
    try {
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      const resp = await fetch(`${apiUrl}/aerolineas_pendientes`);
      const json = await resp.json();

      if (!resp.ok) {
        console.error("Respuesta no ok:", json);
        return;
      }

      const lista = Array.isArray(json) ? json : Array.isArray(json.data) ? json.data : [];
      setAerolineaPendiente(lista);
    } catch (error) {
      console.error("Error al cargar aerolinea", error);
    }
  };

  cargarAerolinea();
}, []);

const getImgSrc = (b64?: string) => {
  if (!b64) return "";
  return b64.startsWith("data:image") ? b64 : `data:image/png;base64,${b64}`;
};
const API_URL = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";

const Agendar_cita = async () => {
  try {
    setError(null);
    setMsg(null);

    if (!AerolineaSeleccionado || !nombreAerolinea) {
      setError("No hay aerolínea seleccionada.");
      return;
    }
    if (!fecha || !Descripcion.trim()) {
      setError("Completa la fecha y la descripción.");
      return;
    }

    setLoading(true);


    //const fecha_cita = fecha.length === 16 ? `${fecha}:00` : fecha;

    const fecha_cita = new Date(fecha).toISOString();

    const payload = {
      id_aerolinea: AerolineaSeleccionado,
      nombre_aerolinea: nombreAerolinea,
      fecha_cita,
      descripcion: Descripcion.trim(),
    };

    const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
    const res = await fetch(`${apiUrl}/crear_cita_aerolinea`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(data?.message || "No se pudo agendar la cita.");
      return;
    }


    setMsg(data?.message || "Cita agendada correctamente ");

    SetAgendarCita(false);
    setModelAerolinea(true);

  } catch (err) {
    setError("Error de red o del servidor.");
  } finally {
    setLoading(false);
  }
};

const rechazar_aerolinea = async (id_aerolinea: number, motivo: string) => {
  const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
  const resp = await fetch(`${apiUrl}/rechazar_aerolineas`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id_aerolinea, motivo }),
  });

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    console.error("Error:", json);
    return;
  }

          mostrarSalida("Aerolinea Rechazada");

  setAerolineaPendiente(prev => prev.filter(a => a.id_aerolinea !== id_aerolinea));
};


const aprobar_aerolinea = async (id_aerolinea: number, email: string) => {
  const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
  const resp = await fetch(`${apiUrl}/aceptar_aerolineas`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id_aerolinea,email }),
  });

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    console.error("Error:", json);
    return;
  }
        mostrarSalida("Empresa aprobada");

  setAerolineaPendiente(prev => prev.filter(a => a.id_aerolinea !== id_aerolinea));
};


const rechazar = async (id: number) => {
  const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
  const resp = await fetch(`${apiUrl}/admin/socios/${id}/rechazar`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
  });

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    console.error("Error backend:", resp.status, json);
    return;
  }


  setPendientesSocios(prev => prev.filter(s => s.id_socio !== id));
  setSocioSeleccionado(null);
            mostrarSalida("Socio Rechazado");



};


const aprobar = async (id: number) => {
  try {
    const resp = await fetch(
      const apiUrl = (import.meta as any).env?.VITE_API_URL || "http://localhost:4000";
      `${apiUrl}/admin/socios/${id}/aprobar`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
      }
    );

    if (!resp.ok) {
      const error = await resp.text();
      console.error("Error backend:", error);
      return;
    }

    setPendientesSocios((prev) =>
      prev.filter((s) => s.id_socio !== id)
    );


              mostrarSalida("Socio Aprobado");


  } catch (error) {
    console.error("Error al aprobar:", error);
  }
};



  return (
    <>
       {mostrarMensajeSalida && (
      <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-50">
        <div className="bg-gradient-to-br from-white  to-cyan-400 p-8 rounded-2xl shadow-2xl text-center max-w-md w-full animate-scale-in">
                <InformationCircleIcon className="w-20 h-20 text-blue-950 mx-auto mb-8" />
    
          <p className="text-xl font-medium font-mono text-black">{mensaje_salida}</p>
        </div>
      </div>
    )}

     <div className="min-h-screen bg-gradient-to-br from-cyan-950 via-cyan-900 to-cyan-950 text-white py-12">
  <div className="mx-auto w-full max-w-7xl px-6">

        <div className="grid grid-cols-[260px_1fr] gap-10 items-start">
       <aside className="relative">
  <div className="relative rounded-3xl border border-white/10 bg-white/5 backdrop-blur-md p-4 shadow-xl">
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <h3 className="text-sm font-semibold text-gray-100">Menú</h3>

      <ul className="mt-3 space-y-2 text-sm text-gray-200">
        <li>
          <button
            onClick={() => {
              setModelAdmin(false);
              setModelCitas(false);
              setModelsocios(true);
              setModelAerolinea(false);
            }}
            className="flex items-center gap-3 w-full rounded-xl px-3 py-2 bg-white/5 hover:bg-white/10 transition border border-white/10"
          >
            <UserGroupIcon className="h-6 w-6 text-violet-300" />
            Solicitudes de registro de socios
          </button>
        </li>

        <li>
          <button
            onClick={() => {
              setModelAdmin(false);
              setModelsocios(false);
              setModelCitas(false);
              setModelAerolinea(true);
            }}
            className="flex items-center gap-3 w-full rounded-xl px-3 py-2 bg-white/5 hover:bg-white/10 transition border border-white/10"
          >
            <GlobeAltIcon className="h-6 w-6 text-sky-300" />
            Solicitudes de compañías aéreas
          </button>
        </li>

        <li>
          <button
            onClick={() => {
              setModelAdmin(true);
              setModelsocios(false);
              setModelCitas(false);
              setModelAerolinea(false);
            }}
            className="flex items-center gap-3 w-full rounded-xl px-3 py-2 bg-white/5 hover:bg-white/10 transition border border-white/10"
          >
            <ClipboardDocumentListIcon className="h-6 w-6 text-emerald-300" />
            Registrar otros administradores
          </button>
        </li>

        <li>
          <button
            onClick={() => {
              setModelAdmin(false);
              setModelsocios(false);
              setModelAerolinea(false);
              setModelCitas(true);
            }}
            className="flex items-center gap-3 w-full rounded-xl px-3 py-2 bg-white/5 hover:bg-white/10 transition border border-white/10"
          >
            <GlobeAltIcon className="h-6 w-6 text-cyan-300" />
            Ver citas
          </button>
        </li>
      </ul>
    </div>
  </div>
</aside>


<main className="relative">
  <div className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-md p-6 shadow-xl">

    <div className="relative pt-8">
              <div className="max-w-2xl mx-auto">

  {ModelAerolinea && !ModelAdmin && !Modelsocios && !ModelCitas &&(

                       <div className="rounded-3xl bg-white/70 backdrop-blur-md border border-white/60 p-8 shadow">
                  <h1 className="text-xl font-bold text-black mb-6">
                    Solicitudes de Registro de Companias Aereas
                  </h1>
                <div className="mt-8">
  <div className="flex items-center justify-between">
    <h2 className="text-sm font-semibold text-black">
      Solicitudes recientes
    </h2>

    <button className="text-sm text-violet-700 hover:underline">
      Ver todo
    </button>
  </div>

  <div className="mt-3 overflow-x-auto rounded-2xl border border-white/60 bg-white/60 backdrop-blur-md">
    <table className="min-w-full text-sm">
      <thead className="text-slate-600">
        <tr className="border-b border-gray-200">
          <th className="px-4 py-3 text-left font-semibold">Nombre Compania</th>
                    <th className="px-4 py-3 text-left font-semibold">Correo Electronico</th>
          <th className="px-4 py-3 text-left font-semibold">Nit</th>
          <th className="px-4 py-3 text-left font-semibold">Logo</th>
          <th className="px-4 py-3 text-right font-semibold"></th>
          <th className="px-4 py-3 text-right font-semibold"></th>
                    <th className="px-4 py-3 text-right font-semibold"></th>


        </tr>
      </thead>

      <tbody className="text-slate-700">
       {AerolineaPendiente.map((socios) => (
          <tr key={socios.id_aerolinea}    onClick={() => {SetAerolineaSeleccionado(socios.id_aerolinea); SetnombreAerolinea(socios.nombre_compania);}}
  className={
    "border-b border-white/40 last:border-b-0 cursor-pointer " +
    (AerolineaSeleccionado === socios.id_aerolinea
      ? "bg-white/60 ring-2 ring-sky-300"
      : "hover:bg-white/40")
  } >
            <td className="px-4 py-3 whitespace-nowrap">{socios.nombre_compania}</td>
            <td className="px-4 py-3 whitespace-nowrap">{socios.correo}</td>

            <td className="px-4 py-3 whitespace-nowrap">{socios.nit}</td>
<td className="px-4 py-3 whitespace-nowrap">
  {socios.foto_logo ? (
    <img
      src={getImgSrc(socios.foto_logo)}
      alt={`Logo ${socios.nombre_compania}`}
      className="h-10 w-10 rounded-lg object-cover border border-white/60"
    />
  ) : (
    <span className="text-xs text-slate-500">Sin logo</span>
  )}
</td>

           

        <td className="px-4 py-3 text-right whitespace-nowrap">
<button
  type="button"
  disabled={aerolineaEnProceso === socios.id_aerolinea}
  className={`inline-flex items-center justify-center rounded-lg p-1 transition
    ${aerolineaEnProceso === socios.id_aerolinea
      ? "opacity-50 cursor-not-allowed"
      : "hover:bg-white/70"}`}
  onClick={(e) => {
    e.stopPropagation(); 

  }}
  aria-label="Rechazar"
  title="Rechazar"
>
  <XCircleIcon className="w-6 h-6 text-rose-600 hover:text-rose-700" />
</button>

</td>

<td className="px-4 py-3 text-right whitespace-nowrap">
<button
  type="button"

  disabled={aerolineaEnProceso === socios.id_aerolinea}
  className={`inline-flex items-center justify-center rounded-lg p-1 transition
    ${aerolineaEnProceso === socios.id_aerolinea
      ? "opacity-50 cursor-not-allowed"
      : "hover:bg-white/70"}`}
  onClick={(e) => {
    e.stopPropagation();
    setverBotonCita(true);
  }}
  aria-label="Aprobar"
  title="Aprobar"
>
  <CheckCircleIcon className="w-6 h-6 text-emerald-600 hover:text-emerald-700" />
</button>

</td>
{verBotonCita && (
  <td className="px-4 py-3 text-right whitespace-nowrap">
    <button
      type="button"
      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed"
      onClick={(e) => {
        e.stopPropagation();
         SetAerolineaSeleccionado(socios.id_aerolinea);
    SetnombreAerolinea(socios.nombre_compania);
        SetAgendarCita(true);
        setModelAerolinea(false);

      }}
      aria-label="Agendar cita"
      title="Agendar cita"
    >
      Agendar cita
    </button>
  </td>
)}





            
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</div>

               
                </div>
                )}
{AgendarCita && !ModelAerolinea && !ModelAdmin && !Modelsocios && !ModelCitas && (
  <div className="rounded-3xl bg-white/70 backdrop-blur-md border border-white/60 p-8 shadow">
    <div className="flex items-start justify-between gap-4">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Agendar cita</h1>
        <p className="mt-1 text-sm text-slate-600">
          Completa la fecha y descripción para la reunión con la aerolínea.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          SetAgendarCita(false);
          setverBotonCita(false);
          setModelAerolinea(true);
        }}
        className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
      >
        Regresar
      </button>
    </div>

    <div className="mt-6 rounded-2xl border border-white/60 bg-white/60 backdrop-blur-md p-6">
      <div className="mb-4 rounded-xl bg-white/70 border border-white/60 p-4">
        <p className="text-sm text-slate-700">
          <span className="font-semibold">Aerolínea:</span>{" "}
          {nombreAerolinea || "—"}
        </p>
        <p className="text-sm text-slate-700">
          <span className="font-semibold">ID:</span> {AerolineaSeleccionado ?? "—"}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAerolineaEnProceso(AerolineaSeleccionado);
          Agendar_cita();
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Si tu <Input/> no soporta type/onChange, usa un input normal */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Fecha y hora
            </label>
            <input
              type="datetime-local"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Descripción
            </label>
            <input
              value={Descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              required
              placeholder="Ej: Reunión para coordinar promociones"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setFecha("");
              setDescripcion("");
            }}
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Limpiar
          </button>

          <button
            type="submit"
            disabled={loading}
            
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Agendando..." : "Agendar cita"}
          </button>
        </div>

        {error && (
          <p className="text-sm font-semibold text-red-600">{error}</p>
        )}
        {msg && (
          <p className="text-sm font-semibold text-emerald-700">{msg}</p>
        )}
      </form>
    </div>
  </div>
)}

{Modelsocios && !ModelAdmin && !ModelAerolinea && !ModelCitas && (
                <div className="rounded-3xl bg-white/70 backdrop-blur-md border border-white/60 p-8 shadow">
                  <h1 className="text-xl font-bold text-slate-800">
                    Solicitudes de Registro de socios
                  </h1>
                <div className="mt-8">
  <div className="flex items-center justify-between">
    <h2 className="text-sm font-semibold text-slate-800">
      Solicitudes recientes
    </h2>

    <button className="text-sm text-violet-700 hover:underline">
      Ver todo
    </button>
  </div>

  <div className="mt-3 overflow-x-auto rounded-2xl border border-white/60 bg-white/60 backdrop-blur-md">
    <table className="min-w-full text-sm">
      <thead className="text-slate-600">
        <tr className="border-b border-white/60">
          <th className="px-4 py-3 text-left font-semibold">Correo</th>
          <th className="px-4 py-3 text-left font-semibold">Nombre</th>
          <th className="px-4 py-3 text-left font-semibold">Genero</th>
          <th className="px-4 py-3 text-left font-semibold">Estado</th>
          <th className="px-4 py-3 text-right font-semibold"></th>
          <th className="px-4 py-3 text-right font-semibold"></th>

        </tr>
      </thead>

      <tbody className="text-slate-700">
       {PendientesSocios.map((socios) => (
          <tr key={socios.id_socio}    onClick={() => setSocioSeleccionado(socios.id_socio)}
  className={
    "border-b border-white/40 last:border-b-0 cursor-pointer " +
    (socioSeleccionado === socios.id_socio
      ? "bg-white/60 ring-2 ring-sky-300"
      : "hover:bg-white/40")
  } >
            <td className="px-4 py-3 whitespace-nowrap">{socios.email}</td>
            <td className="px-4 py-3 whitespace-nowrap">{socios.nombre}</td>
            <td className="px-4 py-3 whitespace-nowrap">{socios.genero}</td>

            <td className="px-4 py-3 whitespace-nowrap">
            <span
  className={
    "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold border " +
    (socios.estado === "ACEPTADO"
      ? "bg-emerald-400/15 text-emerald-700 border-emerald-300"
      : socios.estado === "RECHAZADO"
      ? "bg-rose-400/15 text-rose-700 border-rose-300"
      : "bg-amber-400/15 text-amber-700 border-amber-300")
  }
>
  {socios.estado}
</span>

            </td>

        <td className="px-4 py-3 text-right whitespace-nowrap">
<button
  type="button"
  className="inline-flex items-center justify-center rounded-lg p-1 hover:bg-white/70 transition"
  onClick={(e) => {
    e.stopPropagation(); // para que no cambie selección
    rechazar(socios.id_socio);
  }}
  aria-label="Rechazar"
  title="Rechazar"
>
  <XCircleIcon className="w-6 h-6 text-rose-600 hover:text-rose-700" />
</button>

</td>

<td className="px-4 py-3 text-right whitespace-nowrap">
<button
  type="button"
  className="inline-flex items-center justify-center rounded-lg p-1 hover:bg-white/70 transition"
  onClick={(e) => {
    e.stopPropagation();
    aprobar(socios.id_socio);
  }}
  aria-label="Aprobar"
  title="Aprobar"
>
  <CheckCircleIcon className="w-6 h-6 text-emerald-600 hover:text-emerald-700" />
</button>

</td>


            
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</div>

               
                </div>
)}

{ModelCitas &&!Modelsocios && !ModelAdmin && !ModelAerolinea && (
                <div className="rounded-3xl bg-white/70 backdrop-blur-md border border-white/60 p-8 shadow">
                  <h1 className="text-xl font-bold text-slate-800">
                    Citas Agendadas
                  </h1>
                <div className="mt-8">
  <div className="flex items-center justify-between">
    <h2 className="text-sm font-semibold text-slate-800">
      Solicitudes recientes
    </h2>

    <button className="text-sm text-violet-700 hover:underline">
      Ver todo
    </button>
  </div>

  <div className="mt-3 overflow-x-auto rounded-2xl border border-white/60 bg-white/60 backdrop-blur-md">
    <table className="min-w-full text-sm">
      <thead className="text-slate-600">
        <tr className="border-b border-white/60">
          <th className="px-4 py-3 text-left font-semibold">Nombre Aerolinea</th>
          <th className="px-4 py-3 text-left font-semibold">Fecha de Cita</th>
          <th className="px-4 py-3 text-left font-semibold">Descripcion</th>
          <th className="px-4 py-3 text-right font-semibold"></th>
          <th className="px-4 py-3 text-right font-semibold"></th>

        </tr>
      </thead>

      <tbody className="text-slate-700">
       {CitasAerolineas.map((socios) => (
          <tr key={socios.id_cita}    onClick={() => setcitaSelecionada(socios.id_cita)}
  className={
    "border-b border-white/40 last:border-b-0 cursor-pointer " +
    (citaSelecionada === socios.id_cita
      ? "bg-white/60 ring-2 ring-sky-300"
      : "hover:bg-white/40")
  } >
            <td className="px-4 py-3 whitespace-nowrap">{socios.nombre_aerolinea}</td>
            <td className="px-4 py-3 whitespace-nowrap">{socios.fecha_cita}</td>
            <td className="px-4 py-3 whitespace-nowrap">{socios.descripcion}</td>

       

        <td className="px-4 py-3 text-right whitespace-nowrap">
<button
  type="button"
  disabled={citaEnProceso === socios.id_cita}
  className={`inline-flex items-center justify-center rounded-lg p-1 transition
    ${citaEnProceso === socios.id_cita ? "opacity-50 cursor-not-allowed" : "hover:bg-white/70"}`}
  onClick={async (e) => {
    e.stopPropagation();
    setcitaEnProceso(socios.id_cita);

    try {
      await rechazar_aerolinea(socios.id_aerolinea, "Reunion Inconclusa");
    } finally {
      setcitaEnProceso(socios.id_cita); 
    }
  }}
>
  <XCircleIcon className="w-6 h-6 text-rose-600" />
</button>


</td>

<td className="px-4 py-3 text-right whitespace-nowrap">
<button
  type="button"
  disabled={citaEnProceso === socios.id_cita}
  className={`inline-flex items-center justify-center rounded-lg p-1 transition
    ${citaEnProceso === socios.id_cita ? "opacity-50 cursor-not-allowed" : "hover:bg-white/70"}`}
  onClick={async (e) => {
    e.stopPropagation();
    setcitaEnProceso(socios.id_cita);

    try {
      await aprobar_aerolinea(socios.id_aerolinea, socios.correo);
    } finally {
      setcitaEnProceso(socios.id_cita);
    }
  }}
>
  <CheckCircleIcon className="w-6 h-6 text-emerald-600" />
</button>


</td>


            
          </tr>
        ))}
      </tbody>
    </table>
  </div>
</div>

               
                </div>
)}


{ModelAdmin && !Modelsocios && !ModelAerolinea && !ModelCitas && (

   <div className="rounded-3xl bg-white/70 backdrop-blur-md border border-white/60 p-8 shadow">
                  <h1 className="text-xl font-bold text-slate-800">
                    Registro de Administradores
                  </h1>
                <div className="mt-8">
    <form onSubmit={handleSubmit} className="space-y-4">

 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          id="Email"
          label="Email"
          value={Email}
          error={errors.Email}

          onChange={(e) => setEmail((e.target as HTMLInputElement).value)}
          required
        />
        <Input
          id="Telefono"
          label="Telefono"
          value={Telefono}
          error={errors.Telefono}
           onChange={(e) =>
            setTelefono(
              (e.target as HTMLInputElement).value.replace(/\D/g, "")
            )
          }

          inputMode="numeric"

          required
        />
        <Input
          id="Telefono_Respeldo"
          label="Telefono Respaldo"
          value={TelefonoRespaldo}
          error={errors.TelefonoRespaldo}

          onChange={(e) =>
            setTelefonoRespaldo((e.target as HTMLInputElement).value.replace(/\D/g, ""))
          }
          inputMode="numeric"
          required
        />
        <Input
          id="Password"
          label="Password"
          type="password"
          value={Password}
          error={errors.Password}
          onChange={(e) => setPassword((e.target as HTMLInputElement).value)}
          required
        />


</div>
<div className="pt-2 flex items-center gap-3">
  <button
    type="submit"
    disabled={loading}
    className={
      "inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold " +
      (loading
        ? "bg-slate-300 text-slate-600 cursor-not-allowed"
        : "bg-sky-600 text-white hover:bg-sky-700")
    }
  >
    {loading ? "Enviando..." : "Registrar administrador"}
  </button>

  <button
    type="button"
    onClick={() => {
      setEmail("");
      setPassword("");
      setTelefono("");
      setTelefonoRespaldo("");
      setErrors({});
      setMsg(null);
      setError(null);
    }}
    className="rounded-xl px-4 py-2 text-sm font-semibold bg-white/70 border border-white/60 hover:bg-white transition"
  >
    Limpiar
  </button>
</div>

{msg && (
  <div className="mt-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
    {msg}
  </div>
)}

{error && (
  <div className="mt-3 text-sm text-rose-700 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
    {error}
  </div>
)}

</form>
</div>

               
                </div>





)}
              </div>


          
            </div>
            </div>
          </main>
        </div>
      </div>
    </div>
    </>
  );
};

export default Admin;
