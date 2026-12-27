"use client";

import { Box, ChartColumn, CircleQuestion, Gear, House, LayoutHeaderCells, Percent, Receipt, Tag } from "@gravity-ui/icons";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SITIO } from "@/lib/sitio";

type SeccionPanel = {
  href: string;
  titulo: string;
  /** Para la barra de abajo del celular, donde entran cinco. */
  corto?: string;
  icono: typeof House;
  /** Rutas que cuelgan de esta sección y también la marcan como actual. */
  tambien?: string[];
  /** Sólo en la computadora: en el celular se llega desde Ajustes. */
  soloLateral?: boolean;
};

// Menú corto para la dueña: lo de todos los días, y el resto en Ajustes. En el celular es
// una barra fija abajo, siempre a la vista: un menú escondido detrás de un ícono hay que
// saber que existe. Ver claude/web/dashboard.md#secciones
const SECCIONES: SeccionPanel[] = [
  { href: "/admin", titulo: "Inicio", icono: House },
  { href: "/admin/productos", titulo: "Productos", icono: Box },
  { href: "/admin/pedidos", titulo: "Pedidos", icono: Receipt },
  { href: "/admin/finanzas", titulo: "Ventas y gastos", corto: "Ventas", icono: ChartColumn },
  ...(SITIO.ventasAvanzadas
    ? [
        { href: "/admin/promociones", titulo: "Promociones", icono: Percent, soloLateral: true },
        { href: "/admin/combos", titulo: "Combos", icono: LayoutHeaderCells, soloLateral: true },
        { href: "/admin/cupones", titulo: "Cupones", icono: Tag, soloLateral: true },
      ]
    : []),
  {
    href: "/admin/ajustes",
    titulo: "Ajustes",
    icono: Gear,
    tambien: ["/admin/categorias", "/admin/etiquetas", "/admin/banners", "/admin/usuarios"],
  },
  { href: "/admin/ayuda", titulo: "Ayuda", icono: CircleQuestion, soloLateral: true },
];

const esActual = ({ href, tambien }: SeccionPanel, ruta: string) =>
  href === "/admin" ? ruta === "/admin" : [href, ...(tambien ?? [])].some((r) => ruta.startsWith(r));

/** `avisoPedidos`: el contador de pedidos por atender (server component con su Suspense). */
export function NavegacionLateral({ avisoPedidos }: { avisoPedidos: React.ReactNode }) {
  // usePathname es dato de la URL: en rutas dinámicas (/admin/productos/[id]) tiene que
  // estar dentro de un Suspense o el build falla. Fallback: la misma lista sin marcar.
  return (
    <aside className="hidden w-60 shrink-0 lg:block">
      <div className="sticky top-20 rounded-tarjeta border border-border bg-surface p-3">
        <Suspense fallback={<ListaLateral ruta="" avisoPedidos={avisoPedidos} />}>
          <LateralConRuta avisoPedidos={avisoPedidos} />
        </Suspense>
      </div>
    </aside>
  );
}

function LateralConRuta(props: { avisoPedidos: React.ReactNode }) {
  return <ListaLateral ruta={usePathname()} {...props} />;
}

function ListaLateral({ ruta, avisoPedidos }: { ruta: string; avisoPedidos: React.ReactNode }) {
  return (
    <nav aria-label="Secciones del panel" className="flex flex-col gap-1">
      {SECCIONES.map((s) => {
        const actual = esActual(s, ruta);
        return (
          <NextLink
            key={s.href}
            href={s.href}
            aria-current={actual ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 transition-colors ${
              actual ? "bg-foreground font-medium text-background" : "hover:bg-surface-secondary"
            }`}
          >
            <s.icono className="size-5 shrink-0" aria-hidden />
            {s.titulo}
            {s.href === "/admin/pedidos" && <span className="ml-auto flex">{avisoPedidos}</span>}
          </NextLink>
        );
      })}
    </nav>
  );
}

export function BarraInferior({ avisoPedidos }: { avisoPedidos: React.ReactNode }) {
  return (
    <Suspense fallback={<Barra ruta="" avisoPedidos={avisoPedidos} />}>
      <BarraConRuta avisoPedidos={avisoPedidos} />
    </Suspense>
  );
}

function BarraConRuta(props: { avisoPedidos: React.ReactNode }) {
  const ruta = usePathname();
  // Editando un producto, ese lugar es de "Guardar cambios" (y arriba está "← Productos").
  if (/^\/admin\/productos\/(?!listo$)./.test(ruta)) return null;
  return <Barra ruta={ruta} {...props} />;
}

function Barra({ ruta, avisoPedidos }: { ruta: string; avisoPedidos: React.ReactNode }) {
  return (
    <nav
      aria-label="Secciones del panel"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl auto-cols-fr grid-flow-col">
        {SECCIONES.filter((s) => !s.soloLateral).map((s) => {
          const actual = esActual(s, ruta);
          return (
            <li key={s.href}>
              <NextLink
                href={s.href}
                aria-current={actual ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-xs ${actual ? "font-semibold" : "text-muted"}`}
              >
                <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${actual ? "bg-foreground text-background" : ""}`}>
                  <s.icono className="size-5" aria-hidden />
                  {s.href === "/admin/pedidos" && <span className="absolute -right-1 -top-1.5 flex">{avisoPedidos}</span>}
                </span>
                {s.corto ?? s.titulo}
              </NextLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
