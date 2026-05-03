import React, { useEffect, useState } from "react";

type Props = {
  images: string[];
  index?: number;
  onIndexChange?: (i: number) => void;
  className?: string;
  thumbClassName?: string;
};

const Carousel: React.FC<Props> = ({
  images,
  index = 0,
  onIndexChange,
  className = "",
  thumbClassName = "",
}) => {
  const [i, setI] = useState<number>(index);

  useEffect(() => {
    setI(index);
  }, [index]);

  useEffect(() => {
    if (onIndexChange) onIndexChange(i);
  }, [i, onIndexChange]);

  if (!images || images.length === 0) {
    return null;
  }

  const prev = () => setI((v) => (v - 1 + images.length) % images.length);
  const next = () => setI((v) => (v + 1) % images.length);

  return (
    <div className={`w-full ${className}`.trim()}>
      <div className="relative">
        <img
          src={images[i]}
          alt={`imagen-${i}`}
          className="h-72 w-full rounded-2xl object-cover"
        />

        {images.length > 1 && (
          <>
            <button
              onClick={prev}
              aria-label="Anterior"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white"
              type="button"
            >
              ‹
            </button>
            <button
              onClick={next}
              aria-label="Siguiente"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white"
              type="button"
            >
              ›
            </button>
          </>
        )}
      </div>

      {images.length > 0 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {images.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              onClick={() => setI(idx)}
              type="button"
              className={`rounded-lg overflow-hidden border-2 ${
                idx === i ? "border-amber-400" : "border-white/10"
              } ${thumbClassName}`}
              aria-label={`Mostrar imagen ${idx + 1}`}
            >
              <img
                src={img}
                alt={`thumb-${idx}`}
                className="h-16 w-28 object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default Carousel;
