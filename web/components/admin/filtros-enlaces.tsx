import NextLink from "next/link";

/**
 * Filtro de un listado como botones a la vista (no un Select: con pocas opciones, verlas
 * todas y cuántos hay en cada una es más claro). Son links: funcionan en el servidor.
 */
export function FiltrosEnlaces({
  titulo,
  opciones,
}: {
  titulo: string;
  opciones: { id: string; nombre: string; href: string; activa: boolean; cantidad?: number }[];
}) {
  return (
    <nav aria-label={titulo} className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <NextLink
          key={o.id}
          href={o.href}
          scroll={false}
          aria-current={o.activa ? "true" : undefined}
          className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
            o.activa ? "border-transparent bg-foreground text-background" : "border-border bg-surface hover:border-muted"
          }`}
        >
          {o.nombre}
          {o.cantidad !== undefined && <span className={`tabular-nums ${o.activa ? "text-background/70" : "text-muted"}`}>{o.cantidad}</span>}
        </NextLink>
      ))}
    </nav>
  );
}
