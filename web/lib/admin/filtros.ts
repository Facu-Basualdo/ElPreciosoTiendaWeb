// Filtros de los listados del panel. Van acá y no en el componente que los dibuja: un
// valor exportado desde un archivo "use client" llega al servidor como una referencia
// opaca, `estado in FILTROS` daba siempre false y el listado no filtraba nada.
// Ver claude/web/dashboard.md#errores-que-ya-pasaron-acá

export const FILTROS_PRODUCTO = {
  todos: "Todos",
  visibles: "En la tienda",
  ocultos: "Ocultos",
} as const;
export type FiltroProducto = keyof typeof FILTROS_PRODUCTO;

export const FILTROS_PEDIDO = {
  activos: "Para atender",
  entregado: "Entregados",
  cancelado: "Cancelados",
  todos: "Todos",
} as const;
export type FiltroPedido = keyof typeof FILTROS_PEDIDO;

/** El filtro que viene en la URL, o el de por defecto si no es uno de la lista. */
export function filtroElegido<T extends string>(valor: string | string[] | undefined, filtros: Record<T, string>, porDefecto: T): T {
  return typeof valor === "string" && Object.hasOwn(filtros, valor) ? (valor as T) : porDefecto;
}
