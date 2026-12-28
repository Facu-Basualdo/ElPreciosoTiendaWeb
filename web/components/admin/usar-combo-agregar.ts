"use client";

import { useState } from "react";

type Clave = string | number;

/**
 * Props para un `ComboBox` que agrega a una lista (lo elegido va a chips o filas, no al campo).
 * Con `selectedKey={null}` fijo el menú no se cierra nunca: React Aria lo cierra sólo cuando la
 * clave elegida cambia. Acá la clave vale un instante, hasta que el menú se cierra.
 * `agregar` tiene que vaciar el texto en el momento: si cambia después, el menú se reabre.
 */
export function useComboAgregar(agregar: (clave: string) => void) {
  const [recien, setRecien] = useState<Clave | null>(null);
  return {
    selectedKey: recien,
    onSelectionChange: (clave: Clave | null) => {
      if (clave === null) return;
      setRecien(clave);
      agregar(String(clave));
    },
    onOpenChange: (abierto: boolean) => {
      if (!abierto) setRecien(null);
    },
  };
}
