import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { StarIcon } from "@heroicons/react/20/solid";

const Editar_Alojamiento: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const alojamiento = (location.state as any)?.alojamiento;

  useEffect(() => {
    if (!alojamiento) navigate("/panel_socio");
  }, [alojamiento, navigate]);

  const [Nombre, setNombre] = useState(alojamiento?.nombre ?? "");
    const [Destino, setDestino] = useState(alojamiento?.destino ?? "");
  const [capacidad, setCapacidad] = useState(alojamiento?.capacidad ?? "1");
  const [Precio, setPrecio] = useState(alojamiento?.precio_noche ?? "0");
  const [Descripcion, setDescripcion] = useState(alojamiento?.descripcion ?? "");
  const [Fotografias, setFotografias] = useState<any[]>(alojamiento?.fotos ?? []); 

  const rating = 4;

  const handleImagenes = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const nuevas: any[] = [];
    let loaded = 0;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string; 
        const base64Puro = dataUrl.split(",")[1];
        nuevas.push({ id_foto: 0, url_foto: base64Puro, nuevo: true });
        loaded++;

        if (loaded === files.length) {
        
          setFotografias(nuevas);

        }
      };
      reader.readAsDataURL(file);
    });
  };

  const quitarFoto = (index: number) => {
    setFotografias((prev) => prev.filter((_, i) => i !== index));
  };

  const guardarCambios = async () => {
    try {
      const resp = await fetch(
        `${(import.meta as any).env?.VITE_API_URL || "http://localhost:4000"}/socio/alojamientos/actualizar/${alojamiento.id_alojamiento}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: Nombre,
            destino:Destino,
            capacidad:Number(capacidad),
            precio_noche:Number(Precio),
            descripcion: Descripcion,


          }),
        }
      );

      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        console.error("Error:", data);
        alert(data?.message ?? "Error al guardar");
        return;
      }

      alert("Cambios guardados");
      navigate("/panel_socio");
    } catch (e) {
      console.error(e);
      alert("No se pudo conectar al servidor");
    }
  };

  if (!alojamiento) return null;

  return (
    <div className="min-h-screen p-6 bg-slate-50">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6 p-8">

        <div className="md:col-span-2 bg-white rounded-2xl shadow-card-lg p-6 space-y-6">

          <h3 className="font-bold text-lg">Editar alojamiento</h3>

          <div className="grid gap-3">
            <label className="text-sm font-semibold">Nombre</label>
            <input
              className="rounded-lg px-4 py-2 bg-gray-100"
              value={Nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
            <label className="text-sm font-semibold">Destino</label>
            <input
              className="rounded-lg px-4 py-2 bg-gray-100"
              value={Destino}
              onChange={(e) => setDestino(e.target.value)}
            />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
  <div>
    <label className="text-sm font-semibold">Capacidad</label>
    <input
      className="w-full rounded-lg px-4 py-2 bg-gray-100"
      value={capacidad}
      onChange={(e) => setCapacidad(e.target.value)}
    />
  </div>

  <div>
    <label className="text-sm font-semibold">Precio por noche</label>
    <input
      className="w-full rounded-lg px-4 py-2 bg-gray-100"
      value={Precio}
      onChange={(e) => setPrecio(e.target.value)}
    />
  </div>
</div>


            <label className="text-sm font-semibold">Descripción</label>
            <textarea
              className="rounded-lg px-4 py-2 bg-gray-100 min-h-[110px]"
              value={Descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm font-semibold">Fotos (reemplazar)</label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleImagenes}
              className="mt-2 rounded-lg px-4 py-2 bg-gray-100 w-full"
            />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Fotografias.map((foto: any, i: number) => {
              const src = foto?.url_foto
                ? (foto.url_foto.startsWith("data:image")
                    ? foto.url_foto
                    : `data:image/jpeg;base64,${foto.url_foto}`)
                : "https://via.placeholder.com/600x400?text=Sin+imagen";

              return (
                <div key={i} className="relative">
                  <img
                    src={src}
                    alt={`foto-${i}`}
                    className="h-40 w-full object-cover rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => quitarFoto(i)}
                    className="absolute top-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded"
                  >
                    Quitar
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              onClick={guardarCambios}
            >
              Guardar
            </button>

            <button
              className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-300"
              onClick={() => navigate("/panel_socio")}
            >
              Cancelar
            </button>
          </div>
        </div>

        <div className="md:col-span-1 bg-white rounded-2xl shadow-card-lg p-6">
          <h3 className="font-bold mb-2">Reseñas</h3>

          <div className="mt-4 flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <StarIcon
                key={n}
                className={`h-5 w-5 ${n <= rating ? "text-yellow-400" : "text-gray-300"}`}
              />
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Editar_Alojamiento;
