"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useState } from "react";

// Cuánto esperar antes de cada reintento.
const ESPERAS_MS = [1500, 5000];

/**
 * `next/image` que vuelve a pedir la foto si falla. El optimizador corta a los 7 s si
 * Supabase tarda (504, no configurable) y el navegador no reintenta: una foto recién subida
 * quedaba rota hasta recargar. Mientras espera, o si no hay caso, se ve el fondo de la
 * tarjeta y no el ícono roto. Ver claude/web/imagenes.md
 */
export function FotoConReintento({ className, alt, ...props }: Omit<ImageProps, "onError">) {
  const [intento, setIntento] = useState(0);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    if (!fallo || intento >= ESPERAS_MS.length) return;
    const espera = setTimeout(() => {
      setFallo(false);
      setIntento(intento + 1);
    }, ESPERAS_MS[intento]);
    return () => clearTimeout(espera);
  }, [fallo, intento]);

  return (
    // La key nueva monta otro <img>: es lo que hace que el navegador la pida de nuevo.
    <Image
      key={intento}
      {...props}
      alt={alt}
      onError={() => setFallo(true)}
      className={`${className ?? ""} ${fallo ? "invisible" : ""}`}
    />
  );
}
