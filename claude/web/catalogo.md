# Catálogo público

[← Índice web](INDICE.md)

Rutas bajo `web/app/(tienda)/`. Todas leen con funciones de `lib/catalogo/lecturas.ts`
(cacheadas); ninguna llama a Supabase directo. Estructura visual en
[tema-y-marca](tema-y-marca.md).

| Ruta | Lecturas | Build |
|---|---|---|
| `/` | **La portada es una landing** con la vidriera del catálogo: `obtenerFotosPortada` · `obtenerValoresGrupo('base')` · `obtenerBanners` · `buscarProductos` + `obtenerFacetas` sin filtros (la misma clave de caché que la página 1 de `/catalogo`). Ver [tema-y-marca](tema-y-marca.md#portada) | Estática (banners en su `Suspense`) |
| `/catalogo` | `buscarProductos` · `obtenerFacetas` · `obtenerCategorias`. Componente en `components/tienda/catalogo.tsx`. `urlDeFiltros` arma `/catalogo?…` | Shell estático + contenido por `searchParams` en streaming |
| `/nosotros` | `obtenerRecientes` · `obtenerFotosPortada`. La historia de la marca: ver [tema-y-marca](tema-y-marca.md#nosotros) | Estática |
| `/ofertas` | `obtenerOfertas` (`p_ofertas`) | Estática |
| `/p/[slug]` | `obtenerProducto` | `generateStaticParams` con todos los publicados; los nuevos se generan al primer pedido. **Nunca devuelve vacío** (con Cache Components el build falla): sin productos, `paramsDeSlugs` manda un slug imposible que da 404. Igual en `/combo/[slug]` |
| `/carrito` | — (cotiza en el cliente) | Estática, `noindex`. Ver [carrito](carrito.md) |

**Los links de cuando el catálogo era la portada siguen andando**: `next.config.ts`
redirige `/` a `/catalogo` (con la query) si trae `cat`, `q`, `orden`, `pagina`, `marca`
o el slug de un grupo del seed (`base`, `fecha`, `dije`, `color`). Un grupo nuevo no
está en esa lista: un `/?grupo-nuevo=…` viejo cae en la landing. Los banners guardados
con `/` o `/?…` se corrigen al leerlos (`enlaceAlCatalogo`).

**Ofertas es una ruta y no un filtro del catálogo**: `?ofertas=1` sería otra clave
reservada que ningún grupo de etiquetas podría usar como slug.

## Tarjeta de producto

`components/tienda/tarjeta-producto.tsx`: marca arriba (del grupo `es_marca`), nombre en
dos líneas, precio con ahorro, y una acción que depende de la variante única (ver
[carrito](carrito.md#pantallas)).

**Siempre en grilla** (`GrillaProductos`, server component): no hay vista en lista. Con
fotos 9:16 no tenía sentido y se sacó entera, no sólo el botón (la preferencia vieja
quedaba en `localStorage` y seguía mostrando la lista a quien la había elegido).

## Ficha

Galería + compra (breadcrumb "Catálogo", marca, título, caja de precio, selector de
variantes, cantidad y **Características**: grilla con el ícono de cada grupo,
`lib/iconos.tsx`, y links al filtro). **Las características van una sola vez, junto al
precio**: antes había un resumen ahí y la misma lista en una pestaña abajo. Los grupos de
variante aparecen con todas sus opciones ("Base: Gancho, Alfiler…"). Debajo, la
**Descripción** (TipTap) sólo si hay, y "Más modelos".

| Pieza | Regla |
|---|---|
| Barra fija del celular (`components/tienda/barra-compra.tsx`) | Precio + "Sumar al carrito" (o "Consultar" sin precio). **Aparece sólo cuando los botones de la ficha no se ven** y se esconde al llegar al `footer` (dos `IntersectionObserver` sobre el bloque de acciones y el pie). `inert` cuando está oculta. No existe desde `lg` |
| "Más modelos" (`obtenerRelacionados`) | Los que comparten la primera característica que no es variante (la fecha patria), completados con los más nuevos si no alcanzan; nunca el actual. **Antetítulo neutro ("Seguí mirando")**: no se puede prometer "también para 20 de Junio" si la lista se completó con otros |

## Patrón de página con Cache Components

`next.config.ts` tiene `cacheComponents: true`. **La página no hace `await` de
`params` ni de `searchParams`: se los pasa a un hijo dentro de `<Suspense>`** y ese hijo
los espera. Si la página los espera arriba, el build falla con *blocking route* o la
ruta entera se vuelve dinámica. Referencias: `catalogo/page.tsx` (`Catalogo`) y
`p/[slug]/page.tsx` (`Ficha`).

Lo mismo para client components con `useSearchParams` (`Buscador`,
`SelectorVariantes`): van en su propio `<Suspense>`, si no arrastran a la ruta.

## Paginación

- **OFFSET con páginas numeradas, a propósito.** `?pagina=3` se comparte y se combina
  con cualquier orden y filtro; keyset (cursor) no permite saltar a una página ni
  ordenar por relevancia sin complicar la URL. El costo de OFFSET es despreciable con
  cientos de productos; si el catálogo pasa de ~10.000 productos publicados, revisarlo.
- `POR_PAGINA = 24` en `lib/catalogo/filtros.ts`. El RPC devuelve `total` con
  `count(*) over ()`: una sola consulta para página y total.
- **Links reales**, no botones: `components/tienda/paginacion.tsx` usa `next/link` con
  las clases BEM de HeroUI (`Pagination.Link` no acepta `href`). Crawleable y con
  prefetch.
- **Cualquier cambio de filtro u orden vuelve a la página 1** (`conCambios` /
  `conGrupo`). Una página fuera de rango muestra "Esta página no existe" con link a la 1,
  no un 404.

## SEO

- El catálogo (`/catalogo`) con búsqueda, filtros de etiquetas o `pagina > 1` → `noindex, follow`;
  canonical a la categoría limpia. Las combinaciones de filtros son infinitas y
  duplican contenido.
- **`notFound()` dentro de un `Suspense` responde HTTP 200** (el streaming ya empezó),
  con la UI de `app/not-found.tsx` y `<meta name="robots" content="noindex">`. Es el
  comportamiento esperado de Next con streaming, no un bug; no intentes "arreglarlo"
  sacando el Suspense.
- Un borrador (`publicado = false`) da not-found: RLS no lo devuelve a `anon`.
- `app/sitemap.ts` lista sólo lo indexable (portada, `/catalogo`, categorías, fichas, combos) con las
  mismas lecturas cacheadas de la tienda; `app/robots.ts` excluye `/admin` y `/carrito`.
  **Las URLs salen de `NEXT_PUBLIC_SITIO_URL`**: sin ella en Vercel, el sitemap y el
  Open Graph apuntan a `localhost:3000`.
- Ficha y combo llevan JSON-LD `Product` (`components/json-ld.tsx`, escapa `<`) con el
  precio que se cobra (con promo) y la disponibilidad. `app/opengraph-image.tsx` es la
  imagen por defecto al compartir; las fichas usan la foto del producto.

## Home

La portada (`/`) es la landing; **los banners van en ella, debajo del hero**, no en
`/catalogo`. La **vidriera** (`components/tienda/inicio/vidriera.tsx`) muestra los 12
últimos con la tarjeta de siempre (6 en el celular), atajos a la primera característica
que no es variante (la fecha patria; sólo opciones con productos y si hay más de una) y
"Ver los N modelos". Sin productos publicados no aparece; en `/catalogo` limpio, en vez
de "No hay productos con estos filtros", un aviso con WhatsApp. El
título y botón del banner se superponen desde la tabla `banners`: **las imágenes (de
banners y de productos) no llevan texto**; escrito en la imagen se duplica y se
superpone con el de la tarjeta. El color del texto lo elige el admin por banner
(`texto_claro`); cada diapositiva es `DiapositivaBanner`, la misma que la vista previa del
panel (ver [banners](banners.md)).


## Ver también

- [Banners](banners.md)

- [Etiquetas y filtros](etiquetas.md)
- [Caché y revalidación](cache-y-revalidacion.md)
- [Variantes y stock](variantes-y-stock.md)
- [Catálogo de WhatsApp](catalogo-whatsapp.md)
- [HeroUI](heroui.md#links-el-punto-donde-más-se-equivoca-uno)
