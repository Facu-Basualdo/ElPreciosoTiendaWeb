import { ArrowUpRightFromSquare } from "@gravity-ui/icons";
import { Chip, Disclosure, Skeleton } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BorrarProducto } from "@/components/admin/productos/borrar-producto";
import { ProveedorCategoria } from "@/components/admin/productos/categoria-producto";
import { EditorDescripcion } from "@/components/admin/editor-descripcion";
import { EditorVariantes } from "@/components/admin/productos/editor-variantes";
import { FormularioDatos } from "@/components/admin/productos/formulario-datos";
import { ProveedorGuardado } from "@/components/admin/productos/guardado";
import { HistorialStock } from "@/components/admin/productos/historial-stock";
import { GaleriaAdmin } from "@/components/admin/galeria-admin";
import { Volver } from "@/components/admin/volver";
import { requerirAdmin } from "@/lib/auth";
import { NOMBRE_BORRADOR, precioEfectivo } from "@/lib/admin/completar";
import { SITIO } from "@/lib/sitio";
import {
  obtenerCatalogosAdmin,
  obtenerProductoAdmin,
} from "@/lib/admin/productos";
import {
  actualizarAlt,
  borrarImagen,
  guardarDescripcion,
  registrarImagen,
  reordenarImagenes,
} from "../acciones";

export const metadata: Metadata = { title: "Editar producto" };

// Shell estático + todo lo que lee la sesión/params en su propio Suspense.
// Ver claude/web/dashboard.md#páginas-del-panel
export default function PaginaEditarProducto(
  props: PageProps<"/admin/productos/[id]">,
) {
  return (
    <div className="flex flex-col gap-5">
      <Volver href="/admin/productos">Productos</Volver>
      <Suspense
        fallback={
          <div className="flex flex-col gap-5">
            <Skeleton className="h-10 w-72 rounded-lg" />
            <Skeleton className="h-80 rounded-tarjeta" />
          </div>
        }
      >
        <Edicion params={props.params} />
      </Suspense>
    </div>
  );
}

async function Edicion({
  params,
}: {
  params: PageProps<"/admin/productos/[id]">["params"];
}) {
  const { id } = await params;
  const { supabase } = await requerirAdmin();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const [producto, catalogos] = await Promise.all([
    obtenerProductoAdmin(supabase, id),
    obtenerCatalogosAdmin(supabase),
  ]);
  if (!producto) notFound();

  // "M / Negro" por variante, en el orden de los grupos (para el historial de stock).
  const etiquetas = new Map(catalogos.grupos.flatMap((g) => g.etiquetas.map((e) => [e.id, { valor: e.valor, orden: g.orden }] as const)));
  const nombres = new Map(
    producto.variantes.map((v) => {
      const valores = v.etiquetas.flatMap((id) => etiquetas.get(id) ?? []).sort((a, b) => a.orden - b.orden);
      return [v.id, valores.length ? valores.map((e) => e.valor).join(" / ") : "Variante única"];
    }),
  );

  const esNuevo = !producto.publicado && producto.nombre === NOMBRE_BORRADOR && producto.imagenes.length === 0;
  const precioEnBases = precioEfectivo(0, producto.variantes) > 0;
  // Nunca se guardó (el slug real lo pone el primer guardado): después va a la pantalla que
  // ofrece agregar otro. Uno que ya existía vuelve al listado.
  const primeraVez = producto.slug.startsWith("borrador-");

  return (
    <ProveedorGuardado destino={primeraVez ? `/admin/productos/listo?id=${producto.id}` : "/admin/productos"} avisar={!primeraVez}>
      {/* pb: que la barra fija de "Guardar cambios" no tape lo último. */}
      <div className="flex flex-col gap-5 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{esNuevo ? "Producto nuevo" : producto.nombre === NOMBRE_BORRADOR ? "Producto sin nombre" : producto.nombre}</h1>
            <Chip size="sm" variant={producto.publicado ? "primary" : "secondary"}>
              {producto.publicado ? "En la tienda" : "Oculto"}
            </Chip>
          </div>
          {producto.publicado && (
            <NextLink href={`/p/${producto.slug}`} target="_blank" className={buttonVariants({ variant: "outline" })}>
              Ver en la tienda <ArrowUpRightFromSquare />
            </NextLink>
          )}
        </div>

        {esNuevo && (
          <ol className="grid gap-3 rounded-tarjeta border border-celeste/40 bg-celeste/10 p-4 text-sm sm:grid-cols-3">
            {[
              ["Sacá la foto", `Tocá «Foto con fondo de ${SITIO.nombre}»: lo de atrás se borra solo.`],
              ["Poné nombre y precio", "Lo demás es opcional: podés completarlo otro día."],
              ["Guardá", "Tocá «Guardar cambios», abajo de todo: aparece solo en la tienda."],
            ].map(([titulo, texto], n) => (
              <li key={titulo} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-noche text-xs font-semibold text-marfil">
                  {n + 1}
                </span>
                <span>
                  <span className="font-medium">{titulo}</span>
                  <br />
                  <span className="text-muted">{texto}</span>
                </span>
              </li>
            ))}
          </ol>
        )}

        {/* La categoría elegida en Datos filtra los grupos de características y variantes. */}
        <ProveedorCategoria
          key={`cat-${producto.categoriaId}`}
          inicial={producto.categoriaId}
          gruposPorCategoria={catalogos.gruposPorCategoria}
          categorias={catalogos.categorias}
        >
          {/* Computadora: fotos a la izquierda (quietas al bajar), lo demás a la derecha. Celular: fotos primero. */}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="lg:sticky lg:top-4">
              <GaleriaAdmin
                compacta
                carpeta={`productos/${producto.id}`}
                imagenes={producto.imagenes}
                acciones={{
                  registrar: registrarImagen.bind(null, producto.id),
                  reordenar: reordenarImagenes.bind(null, producto.id),
                  actualizarAlt,
                  borrar: borrarImagen,
                }}
              />
            </div>
            <div className="flex flex-col gap-5">
              {/* Sin botones propios: todo se guarda con la barra de abajo (ProveedorGuardado).
                  key: al guardar, router.refresh() trae datos nuevos; lo que cambia de forma se reinicia. */}
              <FormularioDatos
                key={`datos-${producto.slug}-${producto.aPedido}`}
                producto={producto}
                categorias={catalogos.categorias}
                grupos={catalogos.grupos}
                cantidadFotos={producto.imagenes.length}
                precioEnBases={precioEnBases}
              />
              <EditorVariantes
                key={`var-${producto.aPedido}-${producto.variantes.map((v) => `${v.clave}:${v.stock}`).join()}`}
                productoId={producto.id}
                precioBase={producto.precio}
                aPedido={producto.aPedido}
                grupos={catalogos.grupos}
                variantes={producto.variantes}
              />
              <Disclosure defaultExpanded={!!producto.descripcion}>
                <Disclosure.Heading>
                  <Disclosure.Trigger className="flex w-full items-center justify-between rounded-tarjeta border border-border bg-surface px-5 py-4 font-medium">
                    <span>
                      Descripción <span className="font-normal text-muted">(opcional)</span>
                    </span>
                    <Disclosure.Indicator />
                  </Disclosure.Trigger>
                </Disclosure.Heading>
                <Disclosure.Content>
                  <Disclosure.Body className="flex flex-col gap-5 pt-5">
                    <EditorDescripcion inicial={producto.descripcion} guardar={guardarDescripcion.bind(null, producto.id)} />
                  </Disclosure.Body>
                </Disclosure.Content>
              </Disclosure>
              {!producto.aPedido && (
                <Suspense fallback={<Skeleton className="h-40 rounded-tarjeta" />}>
                  <HistorialStock supabase={supabase} productoId={producto.id} nombres={nombres} />
                </Suspense>
              )}
              <BorrarProducto id={producto.id} nombre={producto.nombre} />
            </div>
          </div>
        </ProveedorCategoria>
      </div>
    </ProveedorGuardado>
  );
}
