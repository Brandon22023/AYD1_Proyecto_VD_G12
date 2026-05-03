import React, { useRef } from "react";

type Props = {
  file: File | null;
  preview?: string | null;
  onFileChange: (f?: File | null) => void;
  className?: string;
};

const Foto: React.FC<Props> = ({ file, preview, onFileChange, className = "" }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleClick = () => inputRef.current?.click();

  const handleFile = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0] ?? null;
    onFileChange(f);
  };

  return (
    <div className={`w-full flex flex-col items-center gap-2 ${className}`}>
      <div
        onClick={handleClick}
        className="w-28 h-28 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer overflow-hidden border border-slate-200"
        title="Clic para seleccionar foto"
      >
        {preview ? (
          <img src={preview} alt="preview" className="w-full h-full object-cover" />
        ) : file ? (
          <div className="text-sm p-2 text-center">{file.name}</div>
        ) : (
          <div className="text-slate-400 text-sm">Subir foto</div>
        )}
      </div>
      {/* Forzar oculto con estilo inline además de la clase Tailwind */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
        style={{ display: "none" }}
      />
    </div>
  );
};

export default Foto;