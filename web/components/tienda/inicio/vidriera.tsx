import { ArrowRight } from "@gravity-ui/icons";
import { buttonVariants } from "@heroui/styles";
import NextLink from "next/link";
import { TarjetaProducto } from "@/components/tienda/tarjeta-producto";
import { leerFiltros, urlDeFiltros } from "@/lib/catalogo/filtros";
import { buscarProductos, obtenerFacetas } from "@/lib/catalogo/lecturas";
import { TituloSeccion } from "./titulo-seccion";

const EN_VIDRIERA = 12;
// En el celular, con dos columnas de fotos 9:16, más de seis es una pared.
const EN_CELULAR = 6;

/**
 * La parte del catálogo que va en la portada: atajos por la primera característica que
 * no es variante (la fecha patria) y los últimos modelos con su tarjeta de siempre (se
 * pueden sumar al carrito desde acá). Lee lo mismo que la página 1 de /catalogo, así que
 * comparte su caché. Sin productos publicados no aparece.
 */
export async function Vidriera() {
  const filtros = leerFiltros({});
  const [{ productos, total }, facetas] = await Promise.all([buscarProductos(filtros), obtenerFacetas(filtros)]);
  if (!productos.length) return null;

  const atajos = facetas.find((f) => !f.esVariante);
  const opciones = atajos?.opciones.filter((o) => o.cantidad > 0) ?? [];

  return (
    <section id="catalogo" aria-labelledby="titulo-catalogo" className="contenedor flex scroll-mt-20 flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <TituloSeccion id="titulo-catalogo" antetitulo="El catálogo" titulo="Los últimos modelos" />
        <NextLink href="/catalogo" className={`${buttonVariants({ variant: "outline" })} hidden sm:inline-flex`}>
          Ver los {total} modelos
          <ArrowRight aria-hidden />
        </NextLink>
      </div>

      {atajos && opciones.length > 1 && (
        <nav aria-label={`Buscar por ${atajos.nombre.toLowerCase()}`} className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm text-muted">{atajos.nombre}:</span>
          {opciones.map((o) => (
            <NextLink
              key={o.slug}
              href={urlDeFiltros({ ...filtros, etiquetas: { [atajos.slug]: [o.slug] } })}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {o.valor}
              <span className="text-muted">{o.cantidad}</span>
            </NextLink>
          ))}
        </nav>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
        {productos.slice(0, EN_VIDRIERA).map((p, i) => (
          <li key={p.id} className={i >= EN_CELULAR ? "hidden sm:block" : undefined}>
            <TarjetaProducto producto={p} />
          </li>
        ))}
      </ul>

      <NextLink href="/catalogo" className={`${buttonVariants({ variant: "outline", size: "lg" })} self-center`}>
        Ver todo el catálogo
        <ArrowRight aria-hidden />
      </NextLink>
    </section>
  );
}
