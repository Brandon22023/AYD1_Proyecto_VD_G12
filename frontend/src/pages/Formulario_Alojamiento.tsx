import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getUserFromToken } from "../util/auth";

const Alojamiento_Registro: React.FC = () => {
  const navigate = useNavigate();
  const user = getUserFromToken();
const AEROPUERTOS = [
  "Guatemala",
  "Madrid",
  "New York",
  "Los Angeles",
  "Dubai",
  "Paris",
  "Tokyo",
  "Toronto",
  "Bogota",
  "Mexico",
  "Miami",
  "Chicago",
  "Houston",
  "San Francisco",
  "Seattle",
  "Vancouver",
  "Montreal",
  "Sao Paulo",
  "Rio de Janeiro",
  "Buenos Aires",
  "Santiago",
  "Lima",
  "Quito",
  "Caracas",
  "Panama",
  "San Jose",
  "San Salvador",
  "Tegucigalpa",
  "Managua",
  "Havana",
  "Santo Domingo",
  "San Juan",
  "London",
  "Berlin",
  "Rome",
  "Amsterdam",
  "Brussels",
  "Zurich",
  "Vienna",
  "Prague",
  "Budapest",
  "Warsaw",
  "Stockholm",
  "Oslo",
  "Copenhagen",
  "Helsinki",
  "Istanbul",
  "Doha",
];

  const [Nombre, setNombre] = useState("");
  const [Descripcion, setDescripcion] = useState("");
  const [Destino, setDestino] = useState("");
  const [Cantidad, setCantidad] = useState<number>(0);
  const [Precio, setPrecio] = useState("");
  const [Fotografias, setFotografias] = useState<string[]>([]);

  const name = (user as any)?.name ?? user?.email ?? "Socio";

  // 🔹 Convertir imágenes a Base64
  const handleImagenes = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const base64Images: string[] = [];
    let loaded = 0;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        base64Images.push(reader.result as string);
        loaded++;

        if (loaded === files.length) {
          setFotografias(base64Images);
        }
      };
      reader.readAsDataURL(file);
    });
  };
const fotosLimpias = Fotografias.map(f => f.split(",")[1]); // solo base64 puro

const registrar = async () => {
      try {
          if (Fotografias.length < 5) {
      alert("Debes subir mínimo 5 fotos.");
      return;
    }
const userId = (user as any)?.id;
console.log("ID:::::::::::::::::::::::");
console.log(userId);
    const resp = await fetch(
      `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/alojamientos/crear`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            id_socio:Number(userId),
            nombre:Nombre ,
            destino:Destino,
            capacidad:Cantidad,
            precio_noche:Number(Precio),
            descripcion:Descripcion,
            fotos:fotosLimpias }),
      }
    );

    if (!resp.ok) {
      const error = await resp.text();
      console.error("Error backend:", error);
      return;
    }

    const data = await resp.json().catch(() => null);
    console.log("OK:", data);
    alert("Alojamiento registrado");
     setNombre("");
  setDescripcion("");
  setDestino("");
  setCantidad(0);
  setPrecio("");
  setFotografias([]);

  } catch (error) {
    console.error("Error al aprobar:", error);
  }

}
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-950 text-white py-12">
      <div className="mx-auto w-full max-w-5xl px-6">

        <h1 className="text-2xl font-extrabold mb-2">
          Formulario de Alojamiento
        </h1>
        <p className="text-sm text-slate-300 mb-6">
          Por favor llene el siguiente formulario para registrar su alojamiento
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <label>Nombre:</label>
          <input
            type="text"
            value={Nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="rounded-lg px-4 py-2 bg-gray-800"
          />

          <label>Descripción:</label>
          <input
            type="text"
            value={Descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            className="rounded-lg px-4 py-2 bg-gray-800"
          />

         <label className="block mb-1 text-sm font-semibold">Destino:</label>

        <select
          value={Destino}
          onChange={(e) => setDestino(e.target.value)}
          className="rounded-lg px-4 py-2 bg-gray-800 text-white w-full"
        >
          <option value="">Seleccione un destino</option>

          {AEROPUERTOS.map((ciudad) => (
            <option key={ciudad} value={ciudad}>
              {ciudad}
            </option>
          ))}
        </select>


          <label>Capacidad de personas:</label>
          <input
            type="number"
            value={Cantidad}
            onChange={(e) => setCantidad(Number(e.target.value))}
            className="rounded-lg px-4 py-2 bg-gray-800"
          />

          <label>Precio por noche:</label>
          <input
            type="text"
            value={Precio}
            onChange={(e) => setPrecio(e.target.value)}
            className="rounded-lg px-4 py-2 bg-gray-800"
          />

          <label>Fotografías del lugar (mínimo 5):</label>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleImagenes}
            className="rounded-lg px-4 py-2 bg-gray-800"
          />
        </div>

        {Fotografias.length > 0 && (
          <div className="mt-6 grid grid-cols-3 gap-3">
            {Fotografias.map((img, i) => (
              <img
                key={i}
                src={img}
                alt={`foto-${i}`}
                className="rounded-lg object-cover h-32 w-full"
              />
            ))}
          </div>
        )}
      <div className="flex gap-4 mt-4">
  <button
    onClick={registrar}
    className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-600 active:scale-[0.98] transition"
  >
    Registrar
  </button>

  <button
    onClick={() => navigate(-1)}
    className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-600 active:scale-[0.98] transition"
  >
    Regresar
  </button>
</div>

      </div>
      
    </div>
  );
};

export default Alojamiento_Registro;
