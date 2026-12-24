# Catálogo de WhatsApp

[← Índice web](INDICE.md)

WhatsApp Business no importa archivos: la app sólo puede **conectar un catálogo de Meta**.
La web publica una lista de datos, el administrador de ventas de Meta la lee sola y la app
muestra ese catálogo.

`/meta/catalogo.csv` → administrador de ventas (Meta) → WhatsApp Business

| Pieza | Archivo |
|---|---|
| Lista de datos (CSV) | `app/meta/catalogo.csv/route.ts` |
| Lectura cacheada | `obtenerArticulosMeta` en `lib/catalogo/lecturas.ts` |
| Fotos en JPEG | `app/meta/foto/[encuadre]/[producto]/[imagen]/route.ts` y `urlFotoMeta` |

## La lista de datos

- **Si la lectura falla, la ruta tiene que dar 500, nunca una lista vacía.** Con la carga
  programada Meta borra del catálogo todo lo que no viene en el archivo.
- **Los productos con precio 0 no se importan** ("Precio a consultar"): en WhatsApp
  saldrían como "$ 0". Síntoma: "publiqué un modelo y no aparece en WhatsApp".
- `id` es el del producto, no el slug: si cambiara, Meta lo tomaría como otro artículo.
- Una fila por producto, no por base: las variantes comparten foto y nombre. Va el precio
  más bajo y, si cambia según la opción, lo dice la descripción.
- Las URLs salen de `NEXT_PUBLIC_SITIO_URL`: sin ella Meta recibe links a `localhost`.
- `origin_country` va fijo en `AR`: WhatsApp pide país de origen.

## Las fotos

**Meta sólo acepta JPEG o PNG y las nuestras son WebP**, por eso la conversión con `sharp`
(va en `dependencies`, no en `devDependencies`: corre en producción). Dos encuadres:

| Encuadre | Uso | Qué hace |
|---|---|---|
| `recorte` | `image_link` | Sólo la zona del producto, 1080×1200 (sin la bandera de la plantilla ni el pie). Con la 9:16 entera, la miniatura cuadrada de WhatsApp cortaría el prendedor abajo |
| `entera` | `additional_image_link` | La 9:16 completa |

El recorte está medido sobre las plantillas del [editor de fotos](editor-de-fotos.md): si
la zona libre cambia de lugar, hay que ajustar `ENCUADRES`. Una foto subida sin plantilla,
con el producto arriba, puede salir cortada en el recorte. No completar los costados para hacerla cuadrada: con
espejo quedaban letras y dibujos sueltos. Se cachean para siempre porque
cada foto tiene un UUID nuevo.

## Del lado de Meta

- Con el catálogo conectado **no se edita desde la app**: se cambia en el panel de la
  tienda. Los cambios pueden tardar hasta 24 h en verse en WhatsApp.
- Al conectar, el catálogo cargado a mano en la app queda archivado; al desconectar vuelve.
- Hace falta una página de Facebook vinculada a WhatsApp Business.

## Ver también

- [Imágenes](imagenes.md)
- [Editor de fotos](editor-de-fotos.md)
- [Caché y revalidación](cache-y-revalidacion.md)
- [Catálogo](catalogo.md)
- [Entorno y deploy](../general/entorno-y-deploy.md)
