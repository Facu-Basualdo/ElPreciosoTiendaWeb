import { Breadcrumbs } from "@heroui/react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JsonLd } from "@/components/json-ld";
import { Descripcion } from "@/components/tienda/descripcion";
import { EsqueletoFicha } from "@/components/tienda/esqueletos";
import { Galeria } from "@/components/tienda/galeria";
import { CarruselProductos } from "@/components/tienda/carrusel-productos";
import { SelectorVariantes } from "@/components/tienda/selector-variantes";
import { TarjetaProducto } from "@/components/tienda/tarjeta-producto";
import {
  obtenerProducto,
  obtenerRelacionados,
  obtenerSlugsPublicados,
  paramsDeSlugs,
  type Caracteristica,
} from "@/lib/catalogo/lecturas";
import { IconoGrupo } from "@/lib/iconos";
import { SITIO } from "@/lib/sitio";
import { urlPublica } from "@/lib/supabase/storage";

export async function generateStaticParams() {
  return paramsDeSlugs(await obtenerSlugsPublicados());
}

export async function generateMetadata(props: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const p = await obtenerProducto(slug);
  if (!p) return { title: "Producto no encontrado" };
  const imagen = p.imagenes[0];
  return {
    title: p.nombre,
    description: p.descripcionTexto.slice(0, 160),
    alternates: { canonical: `/p/${p.slug}` },
    openGraph: imagen ? { images: [{ url: urlPublica(imagen.path), alt: imagen.alt }] } : undefined,
  };
}

export default function PaginaProducto(props: PageProps<"/p/[slug]">) {
  // params se lee dentro del Suspense (patrón de Cache Components para rutas dinámicas).
  return (
    <Suspense fallback={<EsqueletoFicha />}>
      <Ficha params={props.params} />
    </Suspense>
  );
}

async function Ficha({ params }: { params: PageProps<"/p/[slug]">["params"] }) {
  const { slug } = await params;
  const p = await obtenerProducto(slug);
  if (!p) notFound();

  // Datos para buscadores: precio con promo (el que se cobra) y stock de cualquier variante.
  const precios = p.variantes.map((v) => v.precio);
  const disponibilidad = p.variantes.some((v) => v.stock > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.nombre,
    description: p.descripcionTexto.slice(0, 500) || undefined,
    image: p.imagenes.map((i) => urlPublica(i.path)),
    sku: p.variantes.length === 1 ? (p.variantes[0].sku ?? undefined) : undefined,
    brand: p.marca ? { "@type": "Brand", name: p.marca.valor } : undefined,
    category: p.categoria?.nombre,
    offers:
      new Set(precios).size > 1
        ? {
            "@type": "AggregateOffer",
            priceCurrency: SITIO.moneda,
            lowPrice: Math.min(...precios),
            highPrice: Math.max(...precios),
            offerCount: p.variantes.length,
            availability: disponibilidad,
          }
        : { "@type": "Offer", priceCurrency: SITIO.moneda, price: precios[0], availability: disponibilidad, url: `${SITIO.url}/p/${p.slug}` },
  };

  // "Más modelos": los de la primera característica que no es variante (en El Precioso,
  // la fecha patria); si no tiene ninguna, los más nuevos.
  const base = p.caracteristicas.find((c) => !c.esVariante);
  const relacionados = await obtenerRelacionados(
    p.slug,
    base ? { [base.grupoSlug]: base.valores.map((v) => v.slug).sort() } : {},
  );

  return (
    <article className="contenedor flex flex-col gap-4 py-4 sm:py-6">
      <JsonLd datos={jsonLd} />
      <section className="grid gap-8 rounded-tarjeta border border-border bg-surface p-4 sm:p-8 lg:grid-cols-2 lg:gap-12">
        <Galeria imagenes={p.imagenes} />

        <div className="flex flex-col gap-5">
          <Breadcrumbs>
            <Breadcrumbs.Item href="/catalogo">Catálogo</Breadcrumbs.Item>
            {p.categoria?.padre && (
              <Breadcrumbs.Item href={`/catalogo?cat=${p.categoria.padre.slug}`}>{p.categoria.padre.nombre}</Breadcrumbs.Item>
            )}
            {p.categoria && <Breadcrumbs.Item href={`/catalogo?cat=${p.categoria.slug}`}>{p.categoria.nombre}</Breadcrumbs.Item>}
          </Breadcrumbs>

          <div className="flex flex-col gap-1">
            {p.marca && (
              <NextLink
                href={`/catalogo?marca=${p.marca.slug}`}
                className="self-start text-xs font-medium uppercase tracking-wider text-muted hover:text-foreground"
              >
                {p.marca.valor}
              </NextLink>
            )}
            <h1 className="font-serif text-2xl font-normal leading-tight tracking-tight sm:text-3xl">{p.nombre}</h1>
          </div>

          {/* useSearchParams (?variante=) en un client component: requiere su propio Suspense. */}
          <Suspense fallback={<div className="h-64" />}>
            <SelectorVariantes
              nombre={p.nombre}
              url={`${SITIO.url}/p/${p.slug}`}
              aPedido={p.aPedido}
              precioAnterior={p.precioAnterior}
              promoUnitaria={p.promoUnitaria}
              promoCantidad={p.promoCantidad}
              grupos={p.gruposVariante}
              variantes={p.variantes}
            />
          </Suspense>

          {/* Una sola lista de características, junto al precio (antes había un resumen
              acá y la misma lista repetida en una pestaña de abajo). */}
          {p.caracteristicas.length > 0 && (
            <div className="flex flex-col gap-4 border-t border-border pt-5">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Características</h2>
              <Especificaciones caracteristicas={p.caracteristicas} />
            </div>
          )}
        </div>
      </section>

      {p.descripcion != null && (
        <section aria-labelledby="titulo-descripcion" className="flex flex-col gap-4 rounded-tarjeta border border-border bg-surface p-4 sm:p-8">
          <h2 id="titulo-descripcion" className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Descripción
          </h2>
          <Descripcion contenido={p.descripcion} />
        </section>
      )}

      {relacionados.length > 0 && (
        <div className="mt-8 sm:mt-12">
          {/* Antetítulo neutro: si faltan parecidos, la lista se completa con los más nuevos. */}
          <CarruselProductos titulo="Más modelos" antetitulo="Seguí mirando">
            {relacionados.map((r) => (
              <TarjetaProducto key={r.id} producto={r} />
            ))}
          </CarruselProductos>
        </div>
      )}
    </article>
  );
}

function Especificaciones({ caracteristicas }: { caracteristicas: Caracteristica[] }) {
  return (
    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
      {caracteristicas.map((c) => (
        <div key={c.grupoSlug} className="flex gap-3">
          <IconoGrupo nombre={c.icono} className="mt-0.5 size-5 shrink-0 text-muted" />
          <div className="flex min-w-0 flex-col border-l border-border pl-3">
            <dt className="text-xs text-muted">{c.grupo}</dt>
            <dd className="text-sm font-semibold">
              {c.valores.map((v, i) => (
                <span key={v.slug}>
                  {c.esVariante ? (
                    v.valor
                  ) : (
                    <NextLink href={`/catalogo?${c.grupoSlug}=${v.slug}`} className="hover:underline hover:underline-offset-4">
                      {v.valor}
                    </NextLink>
                  )}
                  {i < c.valores.length - 1 && ", "}
                </span>
              ))}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
