/** Nombre con el que nace un producto (crearBorrador). */
export const NOMBRE_BORRADOR = "Producto nuevo";

/**
 * El precio que ve la gente: el más bajo de las bases que se ofrecen (vacío = el del
 * producto). Un producto en 0 con bases con precio NO está "sin precio".
 */
export function precioEfectivo(base: number, variantes: { precio: number | null; activa: boolean }[]): number {
  const activas = variantes.filter((v) => v.activa);
  return activas.length ? Math.min(...activas.map((v) => Number(v.precio ?? base))) : base;
}

/** Lo que le falta a un producto para verse bien en la tienda, en palabras de la dueña. */
export function queLeFalta(p: { nombre: string; precio: number; fotos: number }): string[] {
  return [p.fotos === 0 && "la foto", p.nombre === NOMBRE_BORRADOR && "el nombre", !p.precio && "el precio"].filter(
    (x): x is string => !!x,
  );
}

/** ["la foto", "el nombre", "el precio"] → "la foto, el nombre y el precio". */
export const enLista = (cosas: string[]) => (cosas.length > 1 ? `${cosas.slice(0, -1).join(", ")} y ${cosas.at(-1)}` : (cosas[0] ?? ""));
