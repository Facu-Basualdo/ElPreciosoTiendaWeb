import { cacheLife, cacheTag } from "next/cache";
import { supabasePublico } from "@/lib/supabase/publico";
import { enlaceAlCatalogo, POR_PAGINA, type Filtros } from "./filtros";
import { TAGS } from "./tags";

// Lecturas del catálogo público: siempre supabasePublico() dentro de 'use cache'.
// Ninguna página lee Supabase directo. Ver claude/web/cache-y-revalidacion.md

// Las lecturas con PRECIOS revalidan cada 5 minutos además de por tag: una promoción
// que empieza o vence por fecha no dispara ninguna mutación (mismo caso que los banners).
const VIDA_PRECIOS = { stale: 300, revalidate: 300, expire: 86400 };

export type TarjetaProducto = {
  id: string;
  slug: string;
  nombre: string;
  marca: string | null;
  /** Variante única: se puede sumar al carrito desde la tarjeta. null = hay que elegir opciones. */
  varianteId: string | null;
  precioDesde: number;
  precioVaria: boolean;
  precioAnterior: number | null;
  /** Promo por cantidad vigente ("3x2", "2da al 50%"): se aplica en el carrito. */
  promo: string | null;
  disponible: boolean;
  imagen: { path: string; alt: string; ancho: number | null; alto: number | null } | null;
};

export type ResultadoBusqueda = { productos: TarjetaProducto[]; total: number; paginas: number };

type FilaBusqueda = {
  id: string;
  slug: string;
  nombre: string;
  marca: string | null;
  variante_id: string | null;
  precio_desde: number;
  precio_varia: boolean;
  precio_anterior: number | null;
  promo: string | null;
  disponible: boolean;
  imagen_path: string | null;
  imagen_alt: string | null;
  imagen_ancho: number | null;
  imagen_alto: number | null;
  total: number;
};

function aTarjeta(f: FilaBusqueda): TarjetaProducto {
  return {
    id: f.id,
    slug: f.slug,
    nombre: f.nombre,
    marca: f.marca,
    varianteId: f.variante_id,
    precioDesde: Number(f.precio_desde),
    precioVaria: f.precio_varia,
    precioAnterior: f.precio_anterior === null ? null : Number(f.precio_anterior),
    promo: f.promo,
    disponible: f.disponible,
    imagen: f.imagen_path
      ? { path: f.imagen_path, alt: f.imagen_alt ?? f.nombre, ancho: f.imagen_ancho, alto: f.imagen_alto }
      : null,
  };
}

export async function buscarProductos(filtros: Filtros): Promise<ResultadoBusqueda> {
  "use cache";
  cacheLife(VIDA_PRECIOS);
  cacheTag(TAGS.productos, TAGS.promociones);

  const { data, error } = await supabasePublico().rpc("buscar_productos", {
    p_filtros: filtros.etiquetas,
    p_categoria: filtros.cat ?? undefined,
    p_q: filtros.q ?? undefined,
    p_orden: filtros.orden,
    p_limite: POR_PAGINA,
    p_offset: (filtros.pagina - 1) * POR_PAGINA,
  });
  if (error) throw new Error(`buscar_productos: ${error.message}`);

  const filas = (data ?? []) as FilaBusqueda[];
  const total = filas[0] ? Number(filas[0].total) : 0;
  return { productos: filas.map(aTarjeta), total, paginas: Math.ceil(total / POR_PAGINA) };
}

export async function obtenerOfertas(limite = 12, pagina = 1): Promise<ResultadoBusqueda> {
  "use cache";
  cacheLife(VIDA_PRECIOS);
  cacheTag(TAGS.productos, TAGS.promociones);

  const { data, error } = await supabasePublico().rpc("buscar_productos", {
    p_ofertas: true,
    p_orden: "recientes",
    p_limite: limite,
    p_offset: (pagina - 1) * limite,
  });
  if (error) throw new Error(`ofertas: ${error.message}`);
  const filas = (data ?? []) as FilaBusqueda[];
  const total = filas[0] ? Number(filas[0].total) : 0;
  return { productos: filas.map(aTarjeta), total, paginas: Math.ceil(total / limite) };
}

/** Los publicados más nuevos ("Últimos ingresos" de la home). */
export async function obtenerRecientes(limite = 10): Promise<TarjetaProducto[]> {
  "use cache";
  cacheLife(VIDA_PRECIOS);
  cacheTag(TAGS.productos, TAGS.promociones);

  const { data, error } = await supabasePublico().rpc("buscar_productos", { p_orden: "recientes", p_limite: limite });
  if (error) throw new Error(`recientes: ${error.message}`);
  return ((data ?? []) as FilaBusqueda[]).map(aTarjeta);
}

export type ArticuloMeta = {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string;
  precio: number;
  precioVaria: boolean;
  disponible: boolean;
  /** Paths en orden: la primera es la principal. */
  fotos: string[];
};

/**
 * Todos los publicados con precio, para el catálogo de WhatsApp (app/meta/catalogo.csv).
 * Los "Precio a consultar" (0) quedan afuera: ahí saldrían como "$ 0".
 */
export async function obtenerArticulosMeta(): Promise<ArticuloMeta[]> {
  "use cache";
  cacheLife(VIDA_PRECIOS);
  cacheTag(TAGS.productos, TAGS.promociones);

  const TOPE_RPC = 100;
  const filas: FilaBusqueda[] = [];
  for (let tanda: FilaBusqueda[] = [], offset = 0; offset === 0 || tanda.length === TOPE_RPC; offset += TOPE_RPC) {
    const { data, error } = await supabasePublico().rpc("buscar_productos", {
      p_orden: "recientes",
      p_limite: TOPE_RPC,
      p_offset: offset,
    });
    if (error) throw new Error(`artículos de Meta: ${error.message}`);
    tanda = (data ?? []) as FilaBusqueda[];
    filas.push(...tanda);
  }

  const { data: detalles, error } = await supabasePublico()
    .from("productos")
    .select("id, descripcion_texto, imagenes:producto_imagenes(path, orden)");
  if (error) throw new Error(`detalles de Meta: ${error.message}`);
  const detalleDe = new Map(detalles.map((d) => [d.id, d]));

  return filas.flatMap((f) => {
    const detalle = detalleDe.get(f.id);
    if (!detalle || Number(f.precio_desde) <= 0) return [];
    return [
      {
        id: f.id,
        slug: f.slug,
        nombre: f.nombre,
        descripcion: detalle.descripcion_texto ?? "",
        precio: Number(f.precio_desde),
        precioVaria: f.precio_varia,
        disponible: f.disponible,
        fotos: detalle.imagenes.toSorted((a, b) => a.orden - b.orden).map((i) => i.path),
      },
    ];
  });
}

export type FotoPortada = { slug: string; nombre: string; path: string; alt: string };

/** Primera foto de cada producto pedido (sólo publicados: la RLS filtra), en el orden de `slugs`. */
export async function obtenerFotosPortada(slugs: readonly string[]): Promise<FotoPortada[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.productos, ...slugs.map(TAGS.producto));

  const { data, error } = await supabasePublico()
    .from("productos")
    .select("slug, nombre, imagenes:producto_imagenes(path, alt, orden)")
    .in("slug", [...slugs]);
  if (error) throw new Error(`fotos de portada: ${error.message}`);
  return slugs.flatMap((slug) => {
    const p = data.find((x) => x.slug === slug);
    const img = p?.imagenes.toSorted((a, b) => a.orden - b.orden)[0];
    return p && img ? [{ slug, nombre: p.nombre, path: img.path, alt: img.alt || p.nombre }] : [];
  });
}

/**
 * "Más modelos" de la ficha: los que comparten la etiqueta pedida (la fecha patria, el
 * dije…), y si no alcanzan, los más nuevos. Nunca el producto actual.
 */
export async function obtenerRelacionados(slug: string, filtro: Record<string, string[]>, limite = 8): Promise<TarjetaProducto[]> {
  "use cache";
  cacheLife(VIDA_PRECIOS);
  cacheTag(TAGS.productos, TAGS.promociones);

  async function pedir(f?: Record<string, string[]>) {
    const { data, error } = await supabasePublico().rpc("buscar_productos", {
      p_filtros: f,
      p_orden: "recientes",
      p_limite: limite + 1,
    });
    if (error) throw new Error(`relacionados: ${error.message}`);
    return ((data ?? []) as FilaBusqueda[]).map(aTarjeta).filter((p) => p.slug !== slug);
  }

  const lista = Object.keys(filtro).length ? await pedir(filtro) : [];
  if (lista.length < limite) {
    const ya = new Set(lista.map((p) => p.slug));
    lista.push(...(await pedir()).filter((p) => !ya.has(p.slug)));
  }
  return lista.slice(0, limite);
}

/** Valores de un grupo de etiquetas en su orden (las bases en "Personalizá el tuyo"). */
export async function obtenerValoresGrupo(slugGrupo: string): Promise<string[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.etiquetas);

  const { data, error } = await supabasePublico()
    .from("etiquetas")
    .select("valor, orden, grupo:grupos_etiqueta!inner(slug)")
    .eq("grupo.slug", slugGrupo)
    .order("orden");
  if (error) throw new Error(`valores de ${slugGrupo}: ${error.message}`);
  return data.map((e) => e.valor);
}

/** Subcategorías con la imagen de su producto más reciente, para el mosaico de la home. */
export async function obtenerMosaicoCategorias(): Promise<{ slug: string; nombre: string; imagen: string | null }[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.categorias, TAGS.productos);

  const categorias = await obtenerCategorias();
  const hojas = categorias.flatMap((c) => (c.hijas.length ? c.hijas : [{ slug: c.slug, nombre: c.nombre }]));
  const conImagen = await Promise.all(
    hojas.map(async (h) => {
      const { data } = await supabasePublico().rpc("buscar_productos", { p_categoria: h.slug, p_orden: "recientes", p_limite: 1 });
      const fila = ((data ?? []) as FilaBusqueda[])[0];
      return { slug: h.slug, nombre: h.nombre, imagen: fila?.imagen_path ?? null };
    }),
  );
  return conImagen.filter((c) => c.imagen);
}

export type OpcionFaceta = {
  slug: string;
  valor: string;
  colorHex: string | null;
  cantidad: number;
  seleccionada: boolean;
};
export type Faceta = { slug: string; nombre: string; esVariante: boolean; opciones: OpcionFaceta[] };

export async function obtenerFacetas(filtros: Filtros): Promise<Faceta[]> {
  "use cache";
  cacheLife("max");
  // Publicar/despublicar cambia los conteos: por eso también lleva `productos`.
  cacheTag(TAGS.facetas, TAGS.productos);

  const { data, error } = await supabasePublico().rpc("facetas_productos", {
    p_filtros: filtros.etiquetas,
    p_categoria: filtros.cat ?? undefined,
    p_q: filtros.q ?? undefined,
  });
  if (error) throw new Error(`facetas_productos: ${error.message}`);

  const porGrupo = new Map<string, Faceta>();
  for (const f of data ?? []) {
    let faceta = porGrupo.get(f.grupo_slug);
    if (!faceta) {
      faceta = { slug: f.grupo_slug, nombre: f.grupo_nombre, esVariante: f.es_variante, opciones: [] };
      porGrupo.set(f.grupo_slug, faceta);
    }
    faceta.opciones.push({
      slug: f.etiqueta_slug,
      valor: f.etiqueta_valor,
      colorHex: f.color_hex,
      cantidad: Number(f.cantidad),
      seleccionada: f.seleccionada,
    });
  }
  return [...porGrupo.values()];
}

export type Categoria = { id: string; slug: string; nombre: string; hijas: { slug: string; nombre: string }[] };

export async function obtenerCategorias(): Promise<Categoria[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.categorias);

  const { data, error } = await supabasePublico()
    .from("categorias")
    .select("id, slug, nombre, padre_id, orden")
    .order("orden")
    .order("nombre");
  if (error) throw new Error(`categorias: ${error.message}`);

  const raices = data.filter((c) => !c.padre_id);
  return raices.map((r) => ({
    id: r.id,
    slug: r.slug,
    nombre: r.nombre,
    hijas: data.filter((c) => c.padre_id === r.id).map((c) => ({ slug: c.slug, nombre: c.nombre })),
  }));
}

export type Banner = {
  id: string;
  titulo: string | null;
  subtitulo: string | null;
  textoBoton: string | null;
  enlace: string | null;
  imagenPath: string;
  imagenMobilePath: string | null;
  /** Texto blanco (imagen oscura). */
  textoClaro: boolean;
};

export async function obtenerBanners(): Promise<Banner[]> {
  "use cache";
  // La ventana desde/hasta la resuelve la base con now(); nadie muta nada cuando un
  // banner vence, así que además de tag hace falta revalidación por tiempo.
  cacheLife("minutes");
  cacheTag(TAGS.banners);

  const { data, error } = await supabasePublico().rpc("banners_vigentes");
  if (error) throw new Error(`banners_vigentes: ${error.message}`);
  return (data ?? []).map((b) => ({
    id: b.id,
    titulo: b.titulo,
    subtitulo: b.subtitulo,
    textoBoton: b.texto_boton,
    enlace: b.enlace && enlaceAlCatalogo(b.enlace),
    imagenPath: b.imagen_path,
    imagenMobilePath: b.imagen_mobile_path,
    textoClaro: b.texto_claro,
  }));
}

// ---------------------------------------------------------------- ficha

type EtiquetaFicha = { id: string; slug: string; valor: string; orden: number; colorHex: string | null };
export type GrupoVariante = { slug: string; nombre: string; opciones: EtiquetaFicha[] };
export type VarianteFicha = {
  id: string;
  sku: string | null;
  /** Precio final, con la promo unitaria aplicada. */
  precio: number;
  /** Precio de lista (sin promo). Si es mayor que `precio`, se muestra tachado. */
  precioLista: number;
  stock: number;
  /** grupo-slug → etiqueta-slug */
  opciones: Record<string, string>;
  etiquetas: string;
};
export type Caracteristica = {
  grupo: string;
  grupoSlug: string;
  icono: string | null;
  esVariante: boolean;
  valores: { slug: string; valor: string }[];
};

export type FichaProducto = {
  id: string;
  slug: string;
  nombre: string;
  marca: { slug: string; valor: string } | null;
  descripcion: unknown;
  descripcionTexto: string;
  precio: number;
  precioAnterior: number | null;
  /** Hecho a pedido: siempre disponible, la ficha no habla de stock. */
  aPedido: boolean;
  /** Nombre de la promo unitaria vigente ("20% off en monitores"). */
  promoUnitaria: string | null;
  /** Chip de la promo por cantidad ("3x2"). */
  promoCantidad: string | null;
  categoria: { slug: string; nombre: string; padre: { slug: string; nombre: string } | null } | null;
  imagenes: { id: string; path: string; alt: string; ancho: number | null; alto: number | null }[];
  caracteristicas: Caracteristica[];
  gruposVariante: GrupoVariante[];
  variantes: VarianteFicha[];
};

export async function obtenerProducto(slug: string): Promise<FichaProducto | null> {
  "use cache";
  cacheLife(VIDA_PRECIOS);
  // `etiquetas`: renombrar una etiqueta o grupo cambia la ficha de muchos productos.
  // `categorias`: la ficha muestra la categoría en las migas.
  cacheTag(TAGS.producto(slug), TAGS.etiquetas, TAGS.promociones, TAGS.categorias);

  const { data: p, error } = await supabasePublico()
    .from("productos")
    .select(
      `id, slug, nombre, descripcion, descripcion_texto, precio, precio_anterior, a_pedido,
       categoria:categorias(slug, nombre, padre:padre_id(slug, nombre)),
       imagenes:producto_imagenes(id, path, alt, orden, ancho, alto),
       etiquetas:producto_etiquetas(etiqueta:etiquetas(slug, valor, orden, grupo:grupos_etiqueta(slug, nombre, orden, visible_en_ficha, icono, es_marca))),
       variantes:producto_variantes(id, sku, precio, stock, orden,
         etiquetas:variante_etiquetas(etiqueta:etiquetas(id, slug, valor, orden, color_hex, grupo:grupos_etiqueta(slug, nombre, orden, icono, visible_en_ficha))))`,
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`producto ${slug}: ${error.message}`);
  if (!p) return null;

  // Precios con promoción: los calcula la base (mismo motor que el carrito), no la web.
  const { data: precios, error: ePrecios } = await supabasePublico().rpc("precios_producto", { p_producto_id: p.id });
  if (ePrecios) throw new Error(`precios ${slug}: ${ePrecios.message}`);
  const precioDe = new Map((precios ?? []).map((x) => [x.variante_id, x]));

  // Especificaciones: grupos visibles en ficha. La marca va aparte (arriba del título).
  const porGrupo = new Map<string, Caracteristica & { orden: number }>();
  let marca: FichaProducto["marca"] = null;
  for (const { etiqueta: e } of p.etiquetas) {
    if (e?.grupo?.es_marca) marca = { slug: e.slug ?? "", valor: e.valor };
    if (!e?.grupo?.visible_en_ficha || e.grupo.es_marca) continue;
    const g = porGrupo.get(e.grupo.slug) ?? {
      grupo: e.grupo.nombre,
      grupoSlug: e.grupo.slug,
      icono: e.grupo.icono,
      esVariante: false,
      orden: e.grupo.orden,
      valores: [],
    };
    g.valores.push({ slug: e.slug ?? "", valor: e.valor });
    porGrupo.set(e.grupo.slug, g);
  }

  // Grupos de variante: el selector de la ficha.
  const grupos = new Map<string, GrupoVariante & { orden: number }>();
  const variantes = [...p.variantes]
    .sort((a, b) => a.orden - b.orden)
    .map((v) => {
      const opciones: Record<string, string> = {};
      const nombres: string[] = [];
      for (const { etiqueta: e } of [...v.etiquetas].sort((a, b) => (a.etiqueta?.grupo?.orden ?? 0) - (b.etiqueta?.grupo?.orden ?? 0))) {
        if (!e?.grupo) continue;
        opciones[e.grupo.slug] = e.slug ?? "";
        nombres.push(e.valor);
        const g = grupos.get(e.grupo.slug) ?? { slug: e.grupo.slug, nombre: e.grupo.nombre, orden: e.grupo.orden, opciones: [] };
        if (!g.opciones.some((o) => o.id === e.id)) {
          g.opciones.push({ id: e.id, slug: e.slug ?? "", valor: e.valor, orden: e.orden, colorHex: e.color_hex });
        }
        grupos.set(e.grupo.slug, g);
        // Las opciones de variante también figuran en las especificaciones ("Talle: S, M, L").
        if (e.grupo.visible_en_ficha) {
          const c = porGrupo.get(e.grupo.slug) ?? {
            grupo: e.grupo.nombre,
            grupoSlug: e.grupo.slug,
            icono: e.grupo.icono,
            esVariante: true,
            orden: e.grupo.orden,
            valores: [],
          };
          if (!c.valores.some((x) => x.slug === e.slug)) c.valores.push({ slug: e.slug ?? "", valor: e.valor });
          porGrupo.set(e.grupo.slug, c);
        }
      }
      return {
        id: v.id,
        sku: v.sku,
        precio: Number(precioDe.get(v.id)?.precio ?? v.precio ?? p.precio),
        precioLista: Number(precioDe.get(v.id)?.precio_lista ?? v.precio ?? p.precio),
        stock: v.stock,
        opciones,
        etiquetas: nombres.join(" / "),
      };
    });

  const categoria = p.categoria
    ? {
        slug: p.categoria.slug,
        nombre: p.categoria.nombre,
        padre: p.categoria.padre ? { slug: p.categoria.padre.slug, nombre: p.categoria.padre.nombre } : null,
      }
    : null;

  return {
    id: p.id,
    slug: p.slug,
    nombre: p.nombre,
    marca,
    descripcion: p.descripcion,
    descripcionTexto: p.descripcion_texto,
    precio: Number(p.precio),
    precioAnterior: p.precio_anterior === null ? null : Number(p.precio_anterior),
    aPedido: p.a_pedido,
    promoUnitaria: precios?.find((x) => x.promo_unitaria && Number(x.precio) < Number(x.precio_lista))?.promo_unitaria ?? null,
    promoCantidad: precios?.[0]?.promo_cantidad ?? null,
    categoria,
    imagenes: [...p.imagenes]
      .sort((a, b) => a.orden - b.orden)
      .map(({ id, path, alt, ancho, alto }) => ({ id, path, alt: alt || p.nombre, ancho, alto })),
    caracteristicas: [...porGrupo.values()].sort((a, b) => a.orden - b.orden),
    gruposVariante: [...grupos.values()]
      .sort((a, b) => a.orden - b.orden)
      .map(({ slug, nombre, opciones }) => ({ slug, nombre, opciones: opciones.sort((a, b) => a.orden - b.orden) })),
    variantes,
  };
}

/**
 * Params de `generateStaticParams` a partir de slugs. Con Cache Components la lista no
 * puede volver vacía (el build falla), y una tienda recién creada no tiene productos ni
 * combos: entonces va un slug imposible (los reales cumplen ^[a-z0-9-]+$) que da 404.
 */
export function paramsDeSlugs(slugs: string[]): { slug: string }[] {
  return slugs.length ? slugs.map((slug) => ({ slug })) : [{ slug: "_" }];
}

export async function obtenerSlugsPublicados(): Promise<string[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.productos);

  const { data, error } = await supabasePublico().from("productos").select("slug");
  if (error) throw new Error(`slugs: ${error.message}`);
  return data.map((p) => p.slug);
}
