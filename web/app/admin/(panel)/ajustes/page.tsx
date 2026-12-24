import { ArrowRightFromSquare, ChevronRight, CircleQuestion, Folder, Key, LayoutHeaderCells, Percent, Persons, Picture, Tag, Tags } from "@gravity-ui/icons";
import { Button, Form } from "@heroui/react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { cerrarSesion } from "@/app/admin/acciones";
import { BotonRefrescar } from "@/components/admin/boton-refrescar";
import { EncabezadoPagina } from "@/components/admin/encabezado-pagina";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = { title: "Ajustes" };

type Opcion = { href: string; titulo: string; texto: string; icono: typeof Folder };

// Lo que se toca poco, fuera del menú principal. La guardia de admin la pone el layout.
const TIENDA: Opcion[] = [
  { href: "/admin/categorias", titulo: "Categorías", texto: "Escarapelas, Prendedores… y en qué orden aparecen.", icono: Folder },
  { href: "/admin/etiquetas", titulo: "Bases, dijes y colores", texto: "Las opciones que elegís al cargar un producto.", icono: Tags },
  { href: "/admin/banners", titulo: "Carteles de la portada", texto: "Para anunciar una fecha patria o una novedad.", icono: Picture },
  ...(SITIO.ventasAvanzadas
    ? [
        { href: "/admin/promociones", titulo: "Promociones", texto: "Descuentos automáticos, 3x2, 2da unidad.", icono: Percent },
        { href: "/admin/combos", titulo: "Combos", texto: "Varios productos a un precio.", icono: LayoutHeaderCells },
        { href: "/admin/cupones", titulo: "Cupones", texto: "Códigos de descuento.", icono: Tag },
      ]
    : []),
];
const AYUDA: Opcion[] = [
  { href: "/admin/ayuda", titulo: "Cómo se usa el panel", texto: "Qué es cada cosa, explicado paso a paso.", icono: CircleQuestion },
];
const CUENTA: Opcion[] = [
  { href: "/admin/ajustes/contrasena", titulo: "Mi contraseña", texto: "Cambiar la contraseña con la que entrás.", icono: Key },
  { href: "/admin/usuarios", titulo: "Personas con acceso", texto: "Quiénes pueden entrar a este panel.", icono: Persons },
];

export default function PaginaAjustes() {
  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina titulo="Ajustes" descripcion="Lo que se toca de vez en cuando." />

      <Grupo titulo="Tu tienda" opciones={TIENDA}>
        <Suelta titulo="¿Cambiaste algo y no lo ves en la tienda?" texto="Los cambios aparecen solos. Si alguno tarda, tocá este botón y volvé a mirar.">
          <BotonRefrescar />
        </Suelta>
      </Grupo>
      <Grupo titulo="Ayuda" opciones={AYUDA} />
      <Grupo titulo="Tu cuenta" opciones={CUENTA}>
        <Suelta titulo="Salir del panel" texto="Para volver a entrar vas a necesitar tu email y tu contraseña.">
          <Form action={cerrarSesion}>
            <Button type="submit" variant="outline">
              <ArrowRightFromSquare />
              Salir
            </Button>
          </Form>
        </Suelta>
      </Grupo>
    </div>
  );
}

function Grupo({ titulo, opciones, children }: { titulo: string; opciones: Opcion[]; children?: React.ReactNode }) {
  return (
    <section className="flex max-w-3xl flex-col gap-2">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      <ul className="divide-y divide-separator overflow-hidden rounded-tarjeta border border-border bg-surface">
        {opciones.map(({ href, titulo, texto, icono: Icono }) => (
          <li key={href}>
            <NextLink href={href} className="flex min-h-16 items-center gap-4 px-4 py-3 transition-colors hover:bg-surface-secondary sm:px-5">
              <Icono aria-hidden className="size-6 shrink-0 text-celeste-oscuro" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium">{titulo}</span>
                <span className="text-sm text-muted">{texto}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
            </NextLink>
          </li>
        ))}
        {children}
      </ul>
    </section>
  );
}

/** Una fila que no lleva a otra pantalla: explica y tiene su botón. */
function Suelta({ titulo, texto, children }: { titulo: string; texto: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
      <span className="flex min-w-60 flex-1 flex-col gap-0.5">
        <span className="font-medium">{titulo}</span>
        <span className="text-sm text-muted">{texto}</span>
      </span>
      {children}
    </li>
  );
}
