import { ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { Skeleton } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import type { Metadata } from "next";
import NextLink from "next/link";
import { Suspense } from "react";
import { Buscador } from "@/components/admin/buscador";
import { EncabezadoPagina } from "@/components/admin/encabezado-pagina";
import { FiltrosEnlaces } from "@/components/admin/filtros-enlaces";
import { CargaRapida } from "@/components/admin/productos/carga-rapida";
import { BotonNuevoProducto } from "@/components/admin/productos/nuevo-producto";
import { ListaProductos } from "@/components/admin/productos/lista-productos";
import { precioEfectivo } from "@/lib/admin/completar";
import { filtroElegido, FILTROS_PRODUCTO, type FiltroProducto } from "@/lib/admin/filtros";
import { requerirAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Productos" };

const POR_PAGINA = 48; // parejo en 2, 3, 4, 6 u 8 columnas de la grilla

// Server component: a los componentes de HeroUI (client) sólo props serializables;
// nada de renderEmptyState ni otras funciones desde acá.
// Shell estático + datos en su propio Suspense. Ver claude/web/dashboard.md#páginas-del-panel
export default function PaginaProductos(props: PageProps<"/admin/productos">) {
  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina
        tema="productos"
        acciones={
          <div className="grid w-full gap-2 min-[380px]:grid-cols-2 sm:flex sm:w-auto">
            <BotonNuevoProducto className="w-full sm:w-auto" />
            <CargaRapida className="w-full sm:w-auto" />
          </div>
        }
      />
      <Suspense fallback={<Skeleton className="h-12 rounded-xl" />}>
        <Buscador etiqueta="Buscar productos" ejemplo="Buscar por nombre" />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-96 rounded-tarjeta" />}>
        <Listado searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function Listado({
  searchParams,
}: {
  searchParams: PageProps<"/admin/productos">["searchParams"];
}) {
  const sp = await searchParams;
  const { supabase } = await requerirAdmin();
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const estado = filtroElegido(sp.estado, FILTROS_PRODUCTO, "todos");
  const pagina = Math.max(1, Number(sp.pagina) || 1);

  // Se traen todos y el filtro se aplica acá: así cada botón dice cuántos hay.
  const { data, error } = await supabase
    .from("productos")
    .select(
      `id, slug, nombre, precio, publicado, actualizado_en,
       categoria:categorias(nombre),
       imagenes:producto_imagenes(path, orden),
       variantes:producto_variantes(sku, precio, activa)`,
    )
    .order("actualizado_en", { ascending: false })
    .limit(1000);
  if (error)
    return <p className="text-danger">No se pudieron leer los productos.</p>;

  // Búsqueda por nombre o SKU se resuelve acá: el SKU vive en las
  // variantes y PostgREST no filtra por un agregado. Alcanza para catálogos de cientos
  // de productos (tope 1000); con más, pasar a un RPC.
  const qn = q.toLowerCase();
  const encontrados = data
    .map((p) => ({
      ...p,
      imagen:
        [...p.imagenes].sort((a, b) => a.orden - b.orden)[0]?.path ?? null,
    }))
    .filter(
      (p) =>
        !qn ||
        p.nombre.toLowerCase().includes(qn) ||
        p.variantes.some((v) => v.sku?.toLowerCase().includes(qn)),
    );
  const porFiltro: Record<FiltroProducto, typeof encontrados> = {
    todos: encontrados,
    visibles: encontrados.filter((p) => p.publicado),
    ocultos: encontrados.filter((p) => !p.publicado),
  };
  const filas = porFiltro[estado];

  const paginas = Math.max(1, Math.ceil(filas.length / POR_PAGINA));
  const visibles = filas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const url = (n: number, filtro: FiltroProducto = estado) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (filtro !== "todos") p.set("estado", filtro);
    if (n > 1) p.set("pagina", String(n));
    return `/admin/productos${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <FiltrosEnlaces
        titulo="Qué productos ver"
        opciones={(Object.keys(FILTROS_PRODUCTO) as FiltroProducto[]).map((f) => ({
          id: f,
          nombre: FILTROS_PRODUCTO[f],
          href: url(1, f),
          activa: f === estado,
          cantidad: porFiltro[f].length,
        }))}
      />
      {visibles.length === 0 ? (
        <p className="rounded-tarjeta border border-border bg-surface p-8 text-center text-muted">
          {q ? `No hay ningún producto que diga «${q}».` : "No hay productos acá."}
        </p>
      ) : (
        <ListaProductos
          productos={visibles.map((p) => ({
            id: p.id,
            nombre: p.nombre,
            imagen: p.imagen,
            categoria: p.categoria?.nombre ?? null,
            precio: precioEfectivo(Number(p.precio), p.variantes),
            publicado: p.publicado,
          }))}
        />
      )}

      {paginas > 1 && (
        <nav
          aria-label="Paginación"
          className="flex items-center justify-center gap-3 text-sm sm:justify-end"
        >
          {pagina > 1 && (
            <NextLink
              href={url(pagina - 1)}
              className={buttonVariants({ variant: "outline" })}
            >
              <ChevronLeft /> Anterior
            </NextLink>
          )}
          <span className="text-muted">
            Página {pagina} de {paginas}
          </span>
          {pagina < paginas && (
            <NextLink
              href={url(pagina + 1)}
              className={buttonVariants({ variant: "outline" })}
            >
              Siguiente <ChevronRight />
            </NextLink>
          )}
        </nav>
      )}
    </div>
  );
}
