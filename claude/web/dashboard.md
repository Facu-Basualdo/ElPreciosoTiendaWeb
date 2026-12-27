# Dashboard

[← Índice web](INDICE.md)

**Lo usa una persona que no es técnica, desde el celular.** Cada pantalla dice para qué
sirve, cada botón dice qué hace con palabras de todos los días (nada de "valor",
"variante", "slug", "banner", "CSV") y todo se prueba a 360 px de ancho. Lo que casi nunca
se toca va plegado en "Más opciones".

Panel en `web/app/admin/`. `login/` queda afuera del grupo `(panel)/`, que tiene el
layout con barra, navegación y guardia.

## Acceso

- **La guardia es UX, la seguridad es RLS.** `Guardia` (en `(panel)/layout.tsx`) llama a
  `requerirAdmin()`, que redirige a `/admin/login` sin sesión y a
  `/admin/login?error=sin-permiso` si no es staff activo. Aunque alguien la
  saltee, grants + RLS rechazan cualquier escritura (ver
  [seguridad-rls](../supabase/seguridad-rls.md)).
- **La guardia y todo lo que lea cookies va dentro de un `<Suspense>`**: con Cache
  Components, leer cookies fuera de un Suspense rompe el build (*blocking route*). El
  shell del panel (barra y navegación) es estático; `Guardia` y `Usuario` son los
  huecos dinámicos.
- Login en el navegador con `supabaseNavegador().auth.signInWithPassword` y después
  **`router.replace('/admin')` + `router.refresh()`**: sin el refresh el layout del
  servidor sigue viendo la sesión anterior (sin cookies) y te devuelve al login.
- Con `?error=sin-permiso` el formulario cierra la sesión de ese usuario, para poder
  entrar con otra cuenta.
- Cerrar sesión: Server Action `cerrarSesion` en `app/admin/acciones.ts`, desde un
  `Form action`.

## Inicio

`app/admin/(panel)/page.tsx`: saludo con el `staff.nombre` (no si es la parte del email
antes de la @, que es lo que pone `crear-admin.mjs`), **cuatro accesos grandes que dicen
para qué sirven** (`Acceso` + `CLASE_ACCESO`: Agregar un producto, Subir varias fotos
juntas, Anotar un gasto o una venta → `/admin/finanzas#cargar`, Ver mi tienda), tres cifras
(pedidos sin responder, vendiste este mes, productos en la tienda), **pedidos para
atender** (con el mismo `ListaPedidos` y su selector de estado), **productos ocultos** con
lo que le falta a cada uno (`queLeFalta` en `lib/admin/completar.ts`) y el link a la ayuda.

**El panel usa `max-w-[1800px]`** como la tienda: con `max-w-7xl` quedaba media
pantalla vacía en un monitor ancho.

## Ayuda

**Los textos de "¿Cómo funciona?" viven en un solo lugar, `lib/admin/ayuda.ts`** (`AYUDA`):
los muestra cada pantalla con `EncabezadoPagina tema="…"` (título, para qué sirve, botones
y los pasos plegados) o `ComoFunciona` suelto, y `/admin/ayuda` los junta todos. **Nombran
los botones entre «»: si cambia un botón, cambia ahí.**

## Páginas del panel

**Una página del panel nunca hace `await requerirAdmin()` (ni lee cookies) en su nivel
superior.** Renderiza un shell estático (título, botones) y pone todo lo que lee la
sesión en un componente dentro de **su propio** `<Suspense>`:

```tsx
export default function Pagina() {
  return (<>
    <h1>…</h1>
    <Suspense fallback={<Esqueleto />}><Contenido /></Suspense>   // Contenido llama requerirAdmin()
  </>);
}
```

Ya pasó: `/admin` hacía el `await` arriba y el overlay de desarrollo mostraba *"Next.js
encountered uncached data during prerendering or a navigation"*. El `Suspense` que rodea
a `{children}` en el layout **no alcanza**: en una navegación del cliente el layout no
se vuelve a renderizar, así que la página tiene que traer su propia frontera. Es la
regla de la guía de Next *Authentication with Cache Components* (en
`node_modules/next/dist/docs/01-app/02-guides/`). La salida `export const instant = false`
existe, pero vuelve bloqueante la ruta: no la uses.

Referencia: `app/admin/(panel)/page.tsx` (`Resumen` + `EsqueletoResumen`).

### Crear un admin

`cd web && node scripts/crear-admin.mjs email@dominio.com` crea el usuario (o reusa uno
existente) y lo agrega a `staff`; con `--sin-permisos` lo deja fuera (el usuario de prueba
de `auditar-permisos.mjs`). La contraseña es aleatoria y **se escribe en `web/.env` como
`ADMIN_*` o `PRUEBA_*` (`_EMAIL` / `_PASSWORD`), nunca en la terminal**. Usa la secret
key (sólo local; sin ella el script avisa y no hace nada). Es para el primer admin y el
usuario de prueba: el resto del personal se da
de alta desde Usuarios (ver [seguridad-rls](../supabase/seguridad-rls.md#alta-de-personal)).

## Patrón de Server Action

`lib/admin/accion.ts`:

1. `adminParaAccion()` devuelve el cliente con sesión, o `{ supabase: null, error }` si
   la sesión venció o no es admin. En acciones **no se redirige**: se devuelve el error.
2. Validar la entrada (Zod).
3. Escribir con ese cliente; RLS vuelve a exigir admin.
4. `updateTag` de todo lo que cambió (tabla en
   [cache-y-revalidacion](cache-y-revalidacion.md#tags)).
5. Devolver `Resultado<T>` (`ok(datos)` / `fallo(mensaje)`). **Nunca lanzar**: una
   excepción en un action llega al cliente como error genérico. El componente muestra
   `toast` o `toast.danger(r.error)`.

Referencia: `refrescarTienda` y `components/admin/boton-refrescar.tsx`
(`useTransition` + `isPending`).

## Refrescar tienda

Botón "Actualizar la tienda" en Ajustes: `updateTag` sobre todos los tags del catálogo y sobre
`producto:{slug}` de cada producto. Existe porque **los cambios hechos por fuera del
panel (SQL, scripts) no invalidan nada** (ver
[cache-y-revalidacion](cache-y-revalidacion.md#cambios-hechos-fuera-de-la-app)).

## Subida de imágenes

`components/admin/subida-imagen.tsx` con `formato` (`producto`, `bannerDesktop`,
`bannerMobile`) y `carpeta` en el bucket. Recorte obligatorio con `react-easy-crop` en un
`Modal` no descartable por clic afuera; exportación en canvas al tamaño exacto
(`lib/admin/imagenes.ts`) y subida directa a Storage. Reglas en
[imagenes](imagenes.md#recorte-obligatorio).

Usado por la galería del producto (verificado: una foto 16:9 abre el recorte y se
guarda en 1080×1920).

## Productos

`app/admin/(panel)/productos/`: listado (`page.tsx`), edición (`[id]/page.tsx`) y todas
las acciones (`acciones.ts`). Componentes en `components/admin/productos/`.

- **El listado es una grilla de tarjetas** (`lista-productos.tsx`), no `Table`: foto
  9:16 (o "Sin foto"), nombre, categoría, precio y el switch "Mostrar en la tienda" (los
  ocultos con borde punteado y la marca "Oculto"; sin nombre o sin precio, lo dice). **El precio es el que ve la gente**: el
  más bajo de las bases activas (vacío = el del producto). Si no, un producto en 0 con
  bases con precio salía "Sin precio". Toda la tarjeta abre el producto (link estirado) y el switch va por
  encima. En el celular la tabla no entraba; en la computadora dejaba vacío.
  `POR_PAGINA = 48`: parejo en 2, 3, 4, 6 u 8 columnas.
- **"Subir varias fotos"** (`carga-rapida.tsx`): varias fotos → un borrador por foto,
  con la foto como principal. Las que no son 9:16 se recortan al centro sin preguntar
  (`recorteCentrado`); para elegir el recorte, subir desde la ficha.
- **Ficha corta, fotos primero**: en la computadora las fotos a la izquierda (quietas al
  bajar) y lo demás a la derecha; en el celular, una columna (`grid-cols-1`: sin eso la
  tabla de bases estira la grilla y la página se desborda). Fotos ("Foto con
  fondo de El Precioso" dorado y ancho mientras no hay ninguna, abajo la subida de una foto ya lista;
  sin campo de texto alternativo: se guarda el nombre) → Nombre y precio (categoría,
  características plegadas, "Mostrar en la tienda" con lo que le falta: nombre, foto,
  precio) → "Cómo se prende" (las bases, opcional) → Descripción (plegada). Producto nuevo: guía de 3 pasos
  arriba. Las características (`campos-caracteristicas.tsx`) van con los datos:
  `guardarDatos` y después `guardarEtiquetas` sólo si cambiaron.
- **Grupos con hasta 20 valores se eligen tocando botones** (`SelectorEtiquetas`,
  `POCAS`): bases, fechas patrias, dijes, colores. Con más, chips + buscador. En los dos
  casos el buscador crea valores nuevos. Las bases quedan en el orden de los botones.
- **Bases**: con un solo grupo de variante ("Base") el selector aparece directo, sin
  "Agregar grupo" ni botón de quitar. **Sin bases elegidas no hay tabla**: la "variante
  única" vale el precio de arriba (ninguna tiene precio propio en la base, se verificó).
  El precio vacío de cada base muestra el de arriba **mientras se escribe**
  (`usePrecioEnVivo`). Precio anterior sólo con `SITIO.ventasAvanzadas`; "Destacado" ya no se edita
  (la home muestra los más nuevos) y `guardarDatos` conserva el valor que tenía.
- **"Agregar producto" abre un borrador** (`abrirBorrador`): **reusa el último que quedó
  sin tocar** (mismo nombre, sin precio ni fotos) antes de crear otro; entrar y salir
  llenaba el listado de "Producto nuevo". Slug
  `borrador-xxxxxxxx`, oculto, con su variante única (la crea el trigger). El slug real
  lo pone `guardarDatos` con el nombre (ver [slugs](#slugs)).
- Ver [guardado único](#guardado-único): un solo botón para datos, bases y descripción.
  Las fotos y borrar siguen siendo inmediatas.
- **El slugify de la web (`lib/slug.ts`) replica el de la base**: "Remera e2e" da
  `remera-e2-e` (separa número de letra). Si se cambia uno, cambiar el otro.
- `guardarEtiquetas` **agrega antes de quitar**: si algo falla a mitad, sobra una
  etiqueta en vez de faltar la marca.
- **Precio en 0 se ve vacío** en el campo: en el celular, escribir al lado de un "$ 0" daba
  "$ 05000".
- Listado: la búsqueda por nombre (y por SKU, aunque el panel ya no lo muestre) se filtra
  en el servidor de Next sobre hasta 1000 productos. Con catálogos más grandes, pasar a
  un RPC.
- **El panel no habla de stock**: El Precioso hace todo a pedido. Sin columna ni filtro
  "Sin stock" en el listado, sin tarjeta "Sin stock" en el inicio y sin switch "Hecho a pedido" en Datos: `guardarDatos` conserva el
  `a_pedido` que ya tiene el producto (default `true`). Ver
  [supabase](../supabase/variantes-y-stock.md#productos-a-pedido).
- Reordenar imágenes con flechas y "Usar como principal", no drag and drop: funciona con
  teclado y en touch sin otra dependencia.

### Guardado único

**Un solo "Guardar cambios", en una barra fija abajo** (`components/admin/productos/guardado.tsx`).
Antes había cuatro botones y la dueña tenía que acordarse de tocar cada uno.

| Pieza | Regla |
|---|---|
| `ProveedorGuardado` | Envuelve la edición. Guarda en orden (datos 1 → bases 2 → descripción 3) **sólo las secciones con cambios** y frena en la primera que falla (cada una ya mostró su error). Después **sale de la ficha** (`destino`, ver [abajo](#al-guardar)). Descartar remonta las secciones (`key`): Next deja la página anterior montada y oculta con su estado, y al volver al producto seguirían los cambios |
| `AvisoSalida` | Expone `ir(href)` por `ref` para irse sin preguntar (lo usa el guardado). Con cambios pendientes pregunta "Guardar y salir / Salir sin guardar / Seguir acá" al tocar un link (click en captura sobre `window`, antes que el `onClick` de `next/link`) y con **el "atrás" del celular**: no se puede cancelar, así que al ensuciarse suma al historial una entrada igual (con el mismo `history.state`, que es del router de Next: sin él recarga la página). Cerrar la pestaña va con `beforeunload` |
| `useSeccionGuardable(id, orden, sucio, guardar)` | Cada sección se registra y avisa si está sucia; devuelve `true` si hay proveedor y entonces **esconde su botón propio**. Sin proveedor (otras pantallas que reusan el editor de descripción o de variantes) sigue el botón de siempre |
| "Sucio" | **Contra las props, no contra el primer render**: después del refresh las props traen lo guardado y la sección queda limpia aunque no se remonte. Descripción: contra el JSON que da TipTap al crearse (su normalización no cuenta como cambio). Bases: huella ordenada de combinación, precio, activa (y stock si no es a pedido) |
| Valor del contexto | **`useMemo`, estable**. Si cambia en cada render, los efectos de las secciones se re-ejecutan (marcar → render → valor nuevo → marcar…) y la página entra en un bucle (*Maximum update depth*). Ya pasó. Por lo mismo, el precio en vivo va en **otro** contexto |

### Al guardar

- **Un producto que se completa se publica solo**: si le faltaba nombre, foto o precio y ya
  no, "Mostrar en la tienda" se prende sin tocarlo (se ve antes de guardar). Uno que ya
  estaba completo y oculto **no** se prende: lo ocultó ella. Lo que toque a mano manda. La
  regla está en `formulario-datos.tsx` y se vuelve a evaluar cuando cambia `actualizado_en`.
  "Con precio" = el de arriba, o precio propio en **todas** las bases que se ofrecen
  (`precioEfectivo(0, …)`, igual que el listado; el editor de bases lo avisa en vivo).
- **Primera vez** (slug `borrador-…`): va a `/admin/productos/listo?id=…`, que dice si ya se
  ve o qué le falta y ofrece "Agregar otro producto". **Uno que ya existía**: al listado.
- Se sale siempre con `ir()` de `AvisoSalida`, nunca con `router.push` suelto: hay que
  reemplazar la entrada que sumó al historial.

### Errores que ya pasaron acá

| Síntoma | Causa | Regla |
|---|---|---|
| `/admin/productos` en blanco, log: *Functions cannot be passed directly to Client Components* | `renderEmptyState={() => …}` en `Table.Body` desde un server component | Desde server components, sólo props serializables a HeroUI. El estado vacío va afuera de la tabla |
| El build falla en `/admin/productos/[id]`: *usePathname() … outside of Suspense* | La navegación lateral (client) lee la ruta, y en una ruta dinámica eso es dato de URL | `usePathname`/`useSearchParams` dentro de un `Suspense` con fallback; ver `navegacion-admin.tsx` |
| Guardar una descripción con tabla o título: "contenido no soportado" | ProseMirror crea `attrs` con `Object.create(null)`; React los manda al action como referencias opacas | El JSON del editor viaja como **string** (`JSON.stringify`) y se parsea en el action. Ver [descripcion-rica](descripcion-rica.md#guardado) |
| El switch "Mostrar en la tienda" del listado no hacía nada al tocarlo | `Switch.Control` fuera de `Switch.Content`: se dibuja sin input | Anatomía de 3.2 en [heroui](heroui.md#cómo-es-la-v3) |
| Los filtros de Productos y de Pedidos no filtraban nada: "Entregados" mostraba los pendientes | La página (servidor) hacía `estado in FILTROS` con un `FILTROS` exportado desde un archivo `"use client"`: en el servidor eso es una referencia opaca y da siempre `false` | Constantes compartidas entre servidor y cliente en `lib/admin/` (`filtros.ts`), nunca en un archivo `"use client"` |
| Una pantalla se desborda a lo ancho en el celular | `grid` sin columnas en la base (`grid lg:grid-cols-…`): la columna crece hasta el contenido más ancho (una tabla, aunque esté plegada) | Siempre `grid-cols-1` en la base |
| Campos dentro de una `Table` de HeroUI no aceptan flechas ni espacio | `Table` es un grid de React Aria que captura el teclado | Filas editables (variantes) en una grilla de `div`, no en `Table` |

## Pedidos

`app/admin/(panel)/pedidos/`: listado (por defecto "Para atender" = pendientes y
confirmados; búsqueda por número exacto o por nombre) y detalle, que arranca con **qué hay
que hacer ahora** (`QUE_SIGUE` en `estado.tsx`) y sus botones (`acciones-pedido.tsx`), y
sigue con los ítems guardados (snapshot).

- **El listado es una lista, no `Table`** (`lista-pedidos.tsx`): **toda la fila abre el
  detalle** (el link del número se estira con `after:absolute after:inset-0`) y el
  **estado se cambia ahí mismo** con un `Select` que va en `relative z-10` para quedar por
  encima del link. La `Table` de HeroUI es un grid de React Aria y pelea con un `Select`
  adentro. El aviso del cambio trae "Deshacer" (vuelve al estado anterior).
- **Cada cambio de estado pasa por `cambiar_estado_pedido`** (ver
  [carrito (supabase)](../supabase/carrito.md#estados-y-stock)). Sin stock, sólo
  "Cancelar" pide confirmación en el detalle, y se puede reabrir.
- Los mensajes de error de la función se muestran tal cual.
- Después de cambiar el estado se invalidan `productos`, `facetas` y la ficha de cada
  producto del pedido: la tienda deja de mostrar unidades que ya no hay.
- No hay teléfono del cliente ni botón de chat: el contacto sigue en el chat de WhatsApp
  donde el cliente mandó el pedido (con su número).

## Mi contraseña

`/admin/ajustes/contrasena` (tarjeta en Ajustes): cada admin cambia la suya sin entrar
a Supabase. Supabase no deja escribir una contraseña desde su lista de usuarios, y el
"recovery" por mail necesita una página que la tienda no tiene.

- **Pide la contraseña actual**: con el panel abierto en un celular ajeno no alcanza para
  cambiarla. Se verifica con `supabasePublico()` (sin cookies, no toca la sesión del
  panel) y esa sesión de verificación se cierra enseguida con `signOut({ scope: "local" })`.
- Después `supabase.auth.updateUser({ password })` con el cliente de la sesión. La sesión
  abierta sigue andando; la contraseña nueva vale para el próximo ingreso.
- Mínimo 8 caracteres, distinta de la actual; `weak_password` y `same_password` de
  Supabase se traducen a mensajes para la dueña.

## Características por categoría

**Al cargar un producto se ven sólo los grupos de etiquetas de su categoría**, no todos:
una remera pide talle, color y material; un monitor, refresco, panel y resolución.

- La categoría se elige en "Datos" y **las secciones de abajo cambian al instante, sin
  guardar**: `ProveedorCategoria` (`components/admin/productos/categoria-producto.tsx`)
  comparte la categoría elegida; `CamposCaracteristicas` y `EditorVariantes` filtran con
  `useGruposPermitidos()`.
- Los grupos permitidos son los sueltos de la categoría, **los de sus plantillas** y lo
  mismo de su categoría principal (`gruposPorCategoria` en `obtenerCatalogosAdmin`).
- **Plantillas** (plegadas al pie de "Bases, dijes y colores", `components/admin/etiquetas/plantillas.tsx`):
  un conjunto con nombre ("Notebook") de grupos que se asigna a varias categorías de una
  vez, desde la plantilla o desde el modal de la categoría. Es un vínculo, no una copia:
  sumarle un grupo lo suma en todas sus categorías. Se guarda con `guardar_plantilla`
  (una transacción). En el modal de la categoría, los grupos que vienen de una plantilla
  o del padre se ven tildados y bloqueados con su origen ("de Notebook").
- **La marca va siempre.** Un grupo en el que el producto ya tiene valores se sigue
  mostrando aunque no sea de la categoría: filtrar no puede esconder datos guardados.
- Sin categoría, o con una categoría a la que todavía no se le eligieron grupos, se
  muestran todos (con un aviso que lleva a Categorías).
- Se configura desde los dos lados: en el modal de cada categoría (características y
  opciones con stock; las heredadas se ven tildadas y bloqueadas) y en cada grupo de
  etiquetas ("En qué categorías se usa"). **Un grupo nuevo sin categorías no aparece al
  cargar productos de categorías configuradas**: por eso el alta ya viene con todas ésas
  tildadas (`conElegidas` en `categoriasParaGrupos`). Las que no tienen ninguna no se
  tildan: con una sola elegida dejarían de mostrar las demás.
- No afecta la tienda: los filtros salen de los productos, no de esta configuración.

## Slugs

**El admin nunca escribe un slug ni lo ve como campo.** El panel es para el dueño de la
tienda, no para un desarrollador: lo arma el servidor con `slugUnico()`
(`lib/admin/slug-unico.ts`): `slugify(nombre)` y, si otra fila de la tabla lo usa,
`-2`, `-3`… Tampoco se muestra la dirección.

| Entidad | Cuándo se arma | Después |
|---|---|---|
| Producto, combo | Al guardar los datos **mientras está oculto** (sigue al nombre) | **Fijo desde que se publica**: renombrar no rompe los links ya compartidos |
| Categoría | Al crearla | Fijo (es el `?cat=`) |
| Grupo de etiquetas | Al crearlo, saltando las claves reservadas (`orden` → `orden-2`) | Fijo (es la clave del filtro en la URL) |
| Valor de etiqueta | Columna generada en la base | Cambia al renombrar (ver [etiquetas](etiquetas.md#en-el-dashboard)) |

No volver a agregar un campo "Slug" a un formulario: si hace falta cambiar una URL
publicada, es un caso para redirecciones, no para el admin.

## Secciones

`components/admin/navegacion-admin.tsx`: **menú corto para la dueña** (Inicio · Productos
· Pedidos · Ventas y gastos · Ajustes). **En el celular es una barra fija abajo**
(`BarraInferior`), no un menú escondido detrás de un ícono; en la edición de un producto
no va, porque ese lugar es de "Guardar cambios". En la computadora, `NavegacionLateral`,
que suma Ayuda. Pedidos lleva el contador de los que están sin responder.

De `/admin/ajustes` cuelgan categorías, "Bases, dijes y colores" (etiquetas), "Carteles"
(banners), ayuda, contraseña, "Personas con acceso" (usuarios), actualizar la tienda y
**Salir** (en el celular no está arriba: al lado de "Ver tienda" se tocaba sin querer).
`tambien` marca "Ajustes" como activa en esas rutas. **Los nombres en pantalla no son los
de las rutas ni los de la base**: para la dueña un grupo de etiquetas es una "lista", un
valor una "opción" y un banner un "cartel". Promociones, combos y cupones aparecen sólo con
`SITIO.ventasAvanzadas` (en la tienda, además, `/combos`, `/ofertas` y `/combo/…` dan 404 y
salen del sitemap). La lista que lee `usePathname` va en `Suspense` (ver la tabla de arriba).

| Sección | Nota |
|---|---|
| Productos, pedidos | Esta nota |
| Combos | [combos](combos.md#dashboard) |
| Promociones | [promociones](promociones.md#dashboard) |
| Cupones | [cupones](cupones.md#dashboard) |
| Banners | [banners](banners.md) |
| Etiquetas | [etiquetas](etiquetas.md#en-el-dashboard) |
| Usuarios | `/admin/usuarios`: alta por email de una cuenta existente (`asignar_staff`), "Puede entrar" por fila, quitar (borra el permiso, no la cuenta). Sin roles: todos pueden todo. Los errores de la base (sin cuenta, último admin) se muestran tal cual. Lista y no `Table`: cada fila tiene controles |
| Categorías | `/admin/categorias`: árbol de dos niveles, alta y edición en un `Modal`, flechas entre hermanas. Una categoría con hijas no puede ir dentro de otra (lo impide un trigger). Borrarla deja sus productos sin categoría |

Reordenar en todo el panel es con flechas (accesible con teclado y en touch), nunca
drag and drop, y cada tabla tiene su RPC `reordenar_*`.

## Ver también
- [Finanzas](finanzas.md)

- [Clientes de Supabase](clientes-supabase.md#identidad-en-el-servidor)
- [Seguridad y RLS](../supabase/seguridad-rls.md)
- [Imágenes](imagenes.md)
- [Editor de fotos](editor-de-fotos.md)
- [Caché y revalidación](cache-y-revalidacion.md)
