# Tema y marca

[← Índice web](INDICE.md)

Identidad de **El Precioso**, tomada de la landing original y de la plantilla de las
fotos (`web/public/marca/plantilla.png`): página marfil, texto azul noche, dorado para
la acción principal y celeste como acento patrio. **Un solo tema, claro**: no hay modo
oscuro ni `next-themes`.

## Marca: un solo lugar

- `web/lib/sitio.ts` exporta `SITIO`: nombre, rubro, descripción, WhatsApp, Instagram,
  ciudad, horario y el interruptor `ventasAvanzadas`. **El nombre no se escribe literal en
  ningún otro archivo**: metadata, logo, pie, textos de la home y la imagen para compartir
  lo leen de ahí.
- **El negocio se llama Prendedores Patrios y Accesorios “EL PRECIOSO”**, y se usa en tres
  formas. No las mezcles: el completo no entra en todos lados.

  | Campo | Dónde va |
  |---|---|
  | `SITIO.nombreCompleto` | Título de la portada (`<title>`), `og:site_name`, última línea del pie, Quiénes somos, texto alternativo de la imagen para compartir |
  | `SITIO.rubro` ("Prendedores Patrios y Accesorios") | Al lado de algo que ya dice "El Precioso": arriba de la palabra en el logo, antetítulo del hero, imagen para compartir |
  | `SITIO.nombre` ("El Precioso") | Logo, plantilla de títulos (`Catálogo · El Precioso`: con el completo, Google y la pestaña cortan) y textos corridos, incluidos los mensajes de WhatsApp |
- **El logo de la marca es una escarapela**: `web/public/marca/logo.svg` (borde celeste
  plisado, "EL PRECIOSO" en curva con la O como huella, "HECHO A MANO", huella blanca al
  centro), fondo transparente. Se redibujó de una imagen hecha con ChatGPT: la geometría
  (ondas, pliegues, aros) es exacta y **las letras son trazados vectorizados, no texto**:
  para cambiar una palabra hay que rehacer el SVG, no editar un `<text>`.
- `web/components/logo.tsx`: la escarapela (`next/image`, tamaño en `em`) y al lado la
  palabra en mayúsculas muy pesadas con **la primera "O" después del espacio reemplazada
  por la huella** (`components/huella.tsx`). Se arma desde `SITIO.nombre`, con
  `role="img"` y `aria-label`: un lector de pantalla dice "El Precioso", no "EL PRECI SO".
  La palabra va en `currentColor` (sobre franjas oscuras alcanza con el color del texto);
  la escarapela trae sus colores. En el encabezado del celular va en `text-base`: más
  grande no entra a 360 px. La prop `rubro` suma "Prendedores Patrios y Accesorios" arriba
  de la palabra: `"siempre"` en el menú del celular y el pie, `"desde-sm"` en el encabezado
  (**a 360 px no entra**; ahí lo dice el antetítulo del hero). El panel va sin rubro.
- `web/app/icon.svg`: la escarapela **sin texto** y con el centro más grande (a 32 px las
  letras no se leen). `app/opengraph-image.tsx`:
  fondo marfil con manchas celeste y dorada en las esquinas, el rubro, "EL / PRECIOSO" en
  dos líneas con la huella y la frase. **Todo lo importante en el cuadrado central de 630×630**:
  WhatsApp, en la vista chica, recorta al centro en cuadrado (con el nombre a todo el
  ancho se leía "PRECI SO"). **`next/og` no lee WebP ni entiende `inset`, y su única
  fuente no tiene negrita**: el grosor del nombre sale de `WebkitTextStroke`. WhatsApp
  guarda la vista previa de cada link un tiempo: un link ya compartido puede seguir
  mostrando la vieja.
- Links a WhatsApp siempre con `enlaceWhatsapp(mensaje?)` (`lib/whatsapp.ts`).

## Dónde vive la paleta

**En `web/app/globals.css`, sobrescribiendo las variables de `@heroui/styles`** (que están
en `@layer base`; las nuestras van sin capa para ganarles). HeroUI activa el modo oscuro
sólo con la clase `.dark`: como nadie la pone, todo queda en claro. Las variables propias
se exponen a Tailwind en `@theme inline`.

| Variable / utilidad | Valor | Uso |
|---|---|---|
| `--noche` → `noche` | `#0e1b2c` | Texto (`--foreground`), franjas oscuras (`--encabezado`) |
| `--dorado` → `dorado` | `#fcbf49` | `--accent`: botón principal, contador del carrito, seleccionado, "Hacelo único" |
| `--celeste` → `celeste` | `#74acdf` | Acento patrio puntual, viñetas, manchas de acuarela, `--ahorro` |
| `--celeste-oscuro` | `#3a6f9f` | Celeste con contraste: antetítulos sobre marfil, íconos, `--focus` |
| `--marfil` → `marfil` | `#f7f5f0` | `--background`. **No es blanco**: el contenido va en superficies |
| `--muted` | `#5b6675` | Texto secundario. **El gris niebla `#9CA3AF` de la marca no llega a 4.5:1 sobre marfil**: no lo uses para texto |
| `--surface` → `bg-surface` | blanco | Tarjetas, paneles, filtros, carrito |
| `--encabezado` → `bg-encabezado` | azul noche | Pie, "Personalizá", encabezado del panel. Texto encima: `text-encabezado-foreground` (marfil) |
| `contenedor` (utilidad) | hasta 1800 px | Ancho de la tienda con margen `clamp()` (1440 dejaba mucho vacío en un monitor ancho). Encabezado, contenido y pie usan el mismo; el panel de admin usa `max-w-7xl`. La grilla del catálogo es `repeat(auto-fill, minmax(15rem, 1fr))` desde `sm`: suma columnas con el ancho en vez de cortar en 5 |
| `antetitulo` (utilidad) | | Etiqueta en versalitas espaciadas sobre los títulos ("ÚLTIMOS INGRESOS") |
| `--radio-tarjeta` → `rounded-tarjeta` | 1.25rem | Todo contenedor de página. Los controles usan `--radius` (0.75rem) |
| `--danger` | rojo | **Sólo errores** y acciones destructivas |

## Modo oscuro del celular

La tienda es siempre clara, pero **el celular en modo oscuro puede recolorear la página**.
Lo evita `color-scheme: only light` (en `globals.css` y en el `viewport` de `app/layout.tsx`;
con `light` a secas, Chrome la oscurece igual). No todos los navegadores lo respetan: por eso
el interruptor apagado (`.switch`) va en gris medio `#7a8492`, que un modo oscuro forzado no
invierte. Con `--default` no se veía. **No uses variantes `dark:`**: siguen al sistema.
Se prueba con `Emulation.setAutoDarkModeOverride` de Chrome.

## Tipografía

`app/layout.tsx` carga con `next/font`: **Fraunces** (`font-serif`) para títulos y
**Inter** (`font-sans`) para el texto; Geist Mono sólo para SKUs. Los títulos de página
(`h1`) y de sección van en `font-serif` con peso normal; el nombre de la tarjeta de
producto también. El panel de admin sigue en Inter.

## Reglas

- **Instagram va en tres lugares**: menú del celular, pie y Contacto (botón `outline`: el dorado es el de WhatsApp). Siempre con `ENLACE_INSTAGRAM` (`lib/instagram.ts`), que sale de `SITIO.instagram`. En el encabezado no va: el pedido se hace por WhatsApp.

- **Un botón dorado por vista**: "Agregar" en la tarjeta, "Ver catálogo" en el hero,
  "Enviar pedido" en el carrito. Lo demás `outline`, `ghost` o `secondary`.
- **Seleccionado = dorado.** HeroUI pinta el `ToggleButton` seleccionado con
  `--accent-soft` (15% del acento), que sobre marfil no se distingue; `globals.css` lo
  redefine a `--accent` en `.toggle-button`.
- El ahorro en pesos ("-$ 1.200", `ChipAhorro`) va en celeste con texto azul noche: es
  información, no decoración. Precio anterior tachado en `text-muted`.
- Acuarelas y trazos **sólo como detalle**: manchas `bg-celeste/35` y `bg-dorado/40` con
  `blur-3xl` detrás de un bloque, nunca de fondo de página ni detrás de texto largo.
- Sobre franjas oscuras: antetítulo en dorado, texto secundario `text-white/70`.
- Animaciones con `motion-reduce:` (el video del hero se oculta, el zoom del mosaico no
  corre).

## Portada

La landing de El Precioso pasada a Next, repartida en dos páginas con componentes en
`components/tienda/inicio/`. **La portada (`/`) vende y muestra el catálogo**: hero ·
beneficios · banners · vidriera (ver [catálogo](catalogo.md#home)) · personalizá · cómo
comprar · preguntas · contacto. El catálogo completo está en `/catalogo`. Cada sección
tiene `id` (`catalogo`, `personaliza`, `como-comprar`, `preguntas`, `contacto`) con
`scroll-mt` para el encabezado fijo: el encabezado enlaza ahí (`/#personaliza`).

## Nosotros

`/nosotros` ("Quiénes somos") cuenta la historia: título, la frase del problema, sobre
nosotros, trabajos y contacto. Lo que vende está en la portada.

| Sección | Datos |
|---|---|
| Hero (portada) | Fondo marfil: el texto de la marca y **tres fotos fijas**, la primera foto de los productos de `SITIO.portadaInicio` (`obtenerFotosPortada`; escalonadas, con `priority`: son el LCP). **Fijas y no "los últimos"**: los recientes podían traer fotos mal encuadradas. Para cambiarlas se edita esa lista de slugs; un producto despublicado no aparece y con menos de tres queda sólo el texto. **Sin video**: la bandera de stock se sacó porque no mostraba el producto y pesaba 2–4 MB en el celular |
| Beneficios (portada) · Problema (nosotros) | Textos fijos de la landing |
| Sobre nosotros (nosotros) | Historia, tres datos clave con ícono (hecho a mano, envíos y retiro, personalizados y por cantidad) y el porqué del nombre |
| Trabajos (nosotros) | Fotos de los últimos publicados, **sin repetir las del hero** (`obtenerRecientes(12)` menos los slugs de la portada; `components/tienda/inicio/mas-secciones.tsx`), link a cada ficha y al catálogo. Sin productos con foto, no aparece |
| Personalizá · Cómo comprar (portada) | Fijos. Las **bases** de "Personalizá" salen del grupo `base` (`obtenerValoresGrupo`) |
| Preguntas frecuentes (portada) | `Disclosure` por pregunta. **Sólo lo que la tienda ya sabe**: no nombra medios de pago ni plazos (la demora usa `SITIO.demoraDias` si está cargada) |
| Contacto (las dos) | Botón de WhatsApp (dorado), Instagram (`outline`), horario, retiro y envíos |

**Las reseñas de la landing no se publican**: no eran reales. Vuelven cuando haya
reseñas de clientes de verdad.

## Encabezado

`components/tienda/encabezado.tsx`, en dos pisos:

| Piso | Qué tiene |
|---|---|
| Franja `bg-encabezado` (h-9, **no fija**: se va al bajar) | Hecho a mano en `SITIO.ciudad` · envíos y retiro · "Pedidos por WhatsApp" en dorado. En el celular, una sola línea corta |
| Encabezado fijo marfil (h-16) | Celular: menú · logo · lupa · carrito. `lg+`: secciones de `ENLACES` (`nav-principal.tsx`, `whitespace-nowrap`). `xl+`: el campo de búsqueda (antes, la lupa). `2xl+`: botón WhatsApp. El carrito suma el texto "Carrito" desde `md`. **Con buscador y WhatsApp desde `md`/`xl`, a 1024–1500 px los enlaces se partían en dos líneas** ("Cómo / comprar") |

**`ENLACES` es la única lista de secciones** (Catálogo · Personalizá · Cómo comprar ·
Nosotros · Contacto): la usan la barra (`NavPrincipal`) y el
menú del celular (`MenuMovil`). Combos y Ofertas entran sólo con
`SITIO.ventasAvanzadas`. Las categorías no van acá: están en los filtros del catálogo.

**La sección actual se marca sólo por ruta** (subrayado dorado + `aria-current`): los
enlaces con `#` de la portada no se marcan nunca. `usePathname` va en `Suspense` con la
lista sin marcar de fallback, igual que el buscador con `searchParams`: si no, el layout
de la tienda deja de ser estático.

## Ver también

- [HeroUI](heroui.md#tema)
- [Catálogo](catalogo.md)
- [Carrito](carrito.md)
- [Variantes y stock](variantes-y-stock.md)
- [Banners](banners.md)
