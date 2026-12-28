# Editor de fotos

[← Índice web](INDICE.md)

Las fotos del catálogo son el prendedor sobre un fondo de la marca, a elegir entre
[cuatro](#fondos). La dueña las arma desde el celular con **"Foto con fondo de El Precioso"** en la galería
del producto (`components/admin/editor-foto.tsx`, funciones en `lib/admin/editor-foto.ts`):

1. **Sacar foto** (`FileTrigger` con `defaultCamera="environment"`) o elegir de la galería.
   Se abre con `cargarImagen` ([cualquier formato](imagenes.md#formatos-que-se-aceptan), HEIC
   incluido) y `prepararFoto` la achica a 2048 px de lado.
2. **Quitar el fondo en el navegador** con `@imgly/background-removal` (modelo
   `isnet_fp16`). Sin servidor ni costo por uso. Si la foto está sobre una tela lisa de
   color, `separarTela` corrige ese recorte y le saca la sombra ([abajo](#fondo-de-color)); sobre gris
   o blanco, `recuperarPieza` devuelve lo que el modelo borró ([abajo](#fondo-gris-o-blanco)).
3. Recortar lo transparente y ubicar el objeto centrado en la **zona libre** de la
   fondo elegido (`zona` de cada uno).
4. Ajustar: cambiar de fondo, arrastrar, pellizcar (tamaño y giro), sliders de tamaño, giro
   y brillo; en "Más ajustes", reforzar cintas claras, contraste, color, sombra y volver a
   la foto con fondo. En el celular el lienzo queda fijo arriba mientras se ajusta.
5. **Exportar WebP 1080×1920** y subir directo a Storage con `subirWebp` (el mismo camino
   que la galería), después `registrar` del producto.

## Fondos

`FONDOS` en `lib/admin/editor-foto.ts`: **para sumar uno, la imagen 1080×1920 en
`public/marca/` y una fila** (nombre, archivo, zona libre y sombra). El último elegido
queda para la próxima foto (`localStorage`, `el-precioso:fondo-foto`).

| Fondo | Archivo | De dónde sale |
|---|---|---|
| Bandera | `plantilla.webp` (98 KB) | `plantilla.png` (2,3 MB) es el original: si cambia, regenerar el WebP a partir de él |
| Cinta | `fondo-cinta.webp` | La tarjeta de presentación. Fuente: `web/scripts/fondos/cinta.html` |
| Cinta blanca | `fondo-cinta-blanca.webp` | La misma en blanco. Fuente: el mismo `cinta.html`, abierto con `#blanca` al final |
| Corazones | `fondo-corazones.webp` | Pincelada celeste con corazones. Fuente: `web/scripts/fondos/corazones.html` |

- **La `zona` tiene que quedar entre los px 490 y 1690 de alto**: es lo que recorta el
  [catálogo de WhatsApp](catalogo-whatsapp.md). Más arriba, el prendedor sale cortado ahí.
- **La sombra es de cada fondo**: la de la acuarela no se ve sobre azul noche.
- Cambiar de fondo conserva lo que ya se acomodó, llevado a la zona del nuevo (`pasarAFondo`).
- Los `.html` de `scripts/fondos/` son autocontenidos: abrir a 1080×1920, capturar y
  pasar la captura a WebP.

## Foto ya recortada

Cuando el recorte propio no alcanza, la salida es recortar en Photoroom y traer el PNG:
**"Ya la tengo recortada"** (con "Abrir Photoroom" al lado) sólo le pone el fondo de la marca.

- **Se detecta por la transparencia** (`yaRecortada`: más de 2 % de píxeles transparentes), en
  cualquiera de los botones: no baja el modelo ni pasa por `separarTela` y arranca sin refuerzo.
- Por "Ya la tengo recortada", una foto sin transparencia (JPG, o PNG con fondo blanco) se
  rechaza con el motivo; no se manda al modelo.
- `conFondo` es `null`: no hay foto entera a la que volver y "Quitar lo que hay detrás" no se muestra.
- Si hay que agrandarla más de 1,6 veces para llenar la zona, avisa que se va a ver borrosa.
- **La API de Photoroom no está integrada**: es paga (US$ 0,02 por imagen; sus ejemplos arrancan
  en US$ 20 por mes por 1000, sin acumular; diciembre de 2026) y la clave es secreta, así que
  necesitaría un paso por el servidor. La prueba gratis sale con marca de agua.

## Fondo de color

**Las fotos se sacan sobre tela lisa bordó.** El modelo solo dejaba la sombra negra y un
borde del color de la tela, y borraba cintas enteras. `lib/admin/separar-tela.ts` (función
pura, corre en el worker después del modelo) lo corrige:

- **La sombra es la tela con menos luz**: en RGB lineal, la misma dirección de color con otro
  largo. Lo que se aparta de esa dirección es la pieza; lo demás es tela o sombra.
- **Sobre gris o blanco no actúa** (croma < 15, tela despareja o menos de 60 % de tela en el
  marco de la foto): sigue `recuperarPieza`.
- Lo encerrado (el ojo de un alfiler) es hueco sólo si se ve la tela con su color justo; si no,
  es pieza: metal que la refleja, rojo, letras negras. El calado de un encaje también se abre.
- **Una cuenta o una cinta tiñe con su reflejo la tela de al lado**: esa sombra se aparta lo justo
  del color y quedaba pegada como una mancha de tela. Es fondo si conserva el tono de la tela y
  el modelo no duda (`reflejo`, `tenida`). El tono se mide ahí con el color suavizado: con el
  crudo, la arpillera detrás de un encaje se llenaba de puntitos.
- El metal dorado que cruza un hueco refleja la tela y tiene su color: ahí decide el modelo.
- Una parte casi negra de la pieza se confunde con la sombra: vuelve si el modelo la vio y la
  pieza la rodea en más del 76 % (`devolverMordidas`).
- **El borde se recolorea, no se recorta**: cada punto cercano al borde toma el color limpio de
  la pieza que tiene al lado. Sin eso queda una línea del color de la tela alrededor de todo;
  borrarla en vez de recolorear rompe argollas, alfileres e hilos de encaje.
- **Lo rojo de la pieza (whipala, gorro frigio) es casi del tono del bordó**: toda regla nueva
  que borre o aclare "tono de tela" se prueba primero ahí.
- Mirar los resultados ampliados: a tamaño de tarjeta el borde teñido no se nota.
- Devuelve `porColor`: el editor arranca "Reforzar cintas claras" en 0, porque el recorte ya es
  firme, y no en 35 %.
- **Los umbrales están calibrados con 11 fotos sobre bordó, con sol directo, y una sobre verde.** Al tocarlos,
  probar con las máscaras que calcula el navegador: las de otro motor difieren lo justo para
  que un caso al límite cambie.

Qué parte de los colores de los prendedores se confunde con cada tela (medido en esas fotos):

| Tela | Se confunde | | Tela | Se confunde |
|---|---|---|---|---|
| Verde fuerte | 3 % | | Azul | 10 % |
| Rojo | 4 % | | Amarillo | 14 % |
| Negro | 5 % | | Rosa claro | 23 % |
| **Bordó** | 5,5 % | | **Celeste** | 33 % |
| Violeta | 7 % | | **Gris o blanco** | 45 % |

Por eso la pantalla pide bordó, y verde para las piezas rojas o bordó (del verde se
probó una sola foto, con piezas celestes y doradas: queda algún resto verde mínimo entre cuentas). El negro no sirve aunque puntúe bien: no tiene color, y `separarTela` no actúa.
Con las 13 fotos sobre gris y blanco da el mismo orden: los verdes primero.

## Fondo gris o blanco

El modelo confunde con la mesa cintas y encajes enteros (en una foto dejó sólo el alfiler y la
flor). `lib/admin/recuperar-pieza.ts` mide la mesa (superficie cúbica en Lab) y **sólo agrega**:

- Vuelve lo que se aparta de la mesa por **tono** (cintas), por **más claro** (encaje) o por
  **trama** (encaje en sombra: la mesa y su sombra son lisas), si toca algo que el modelo vio.
- **La sombra que el modelo dejó, queda**: es gris y lisa como la plata, y un prototipo que la
  borraba rompía los dijes. Para sacarla hace falta tela de color.
- **El brillo de una mesa lustrada es claro como un encaje**: se distingue porque alrededor
  sigue chispeando. El encaje termina de golpe.
- Las franjas blancas de una cinta casi no se apartan de la mesa: valen sólo entre dos partes con
  tono. Sobre fondo blanco (L > 88) estas reglas finas se apagan: ahí el modelo anda bien.
- El calado del encaje queda con el gris de la mesa adentro; no se abre.
- Si el fondo tiene dibujo o vetas no actúa: queda el recorte del modelo, reforzado en 35 %.
- Busca en una copia de 1200 px y aplica el borde a tamaño completo: con la foto entera tardaba
  el doble. Umbrales calibrados con 12 fotos sobre mesa gris y una sobre blanco.

## Lo que no es obvio

- **El modelo pesa ~100 MB (~110 con placa de video) y se baja la primera vez**, de la CDN
  de img.ly (`staticimgly.com`); después queda en la caché del navegador. La pantalla avisa que
  conviene Wi-Fi. `@imgly/background-removal` se importa sólo en el worker: ni la tienda ni
  el resto del panel cargan `onnxruntime-web`.
- **A la librería se le pasan píxeles (`image/x-rgba8`), nunca el archivo**: sólo abre JPG,
  PNG y WebP y se guía por el tipo declarado. Un HEIC, un AVIF o un JPG que el celular manda
  sin tipo daban "No se pudo quitar el fondo".
- **Corre en un worker propio** (`lib/admin/quitar-fondo.worker.ts`): la pantalla no se traba.
  Con placa de video (WebGPU con `shader-f16`) tarda ~1 s; sin ella, ~10 s en una computadora.
  El recorte es el mismo. `isnet_quint8` (44 MB) es más lento y recorta peor.
- **Ante cualquier falla el worker se descarta y se crea otro.** La librería recuerda los
  errores (tras un corte de internet repetía el fallo hasta recargar la página) y, si la placa
  falla, el motor queda inutilizado: pasar al procesador en el mismo worker no funciona.
- **Licencia AGPL** de `@imgly/background-removal`: es compatible porque el repo es
  público. Si el repo pasara a privado, hay que sacarlo o comprar la licencia comercial.
- **Brillo/contraste/saturación se calculan píxel por píxel** (`aplicarAjustes`), no con
  `ctx.filter`: Safari no soporta `filter` en canvas y en el iPhone la foto saldría sin
  ajustes. Por eso el objeto se limita a 1600 px de lado y los sliders usan
  `useDeferredValue`.
- **El slider de tamaño es relativo** a "entra justo en la zona libre" (100 %). Si fuera
  la escala absoluta, su máximo cambiaría mientras se arrastra.
- **Telas translúcidas y cintas claras sobre fondo claro**: el modelo no decide y las deja
  semitransparentes (se ven lavadas). **"Reforzar cintas claras"** (`reforzarRecorte`,
  arranca en 35 %) multiplica el alfa y descarta lo casi invisible para no dejar halo:
  como el PNG guarda el color original del píxel, la cinta recupera su color. Probado
  con fotos reales: en 0 % las cintas azules se ven lavadas, en 35 % quedan sólidas.
- **Reforzar no recupera lo que el modelo marcó como fondo del todo**: no hay alfa que
  multiplicar. Lo hace `recuperarPieza`, menos la organza muy clara sobre blanco. Para eso: foto sobre
  [tela de color](#fondo-de-color), o apagar "Quitar lo que hay detrás". **El modelo `isnet` completo no es la salida**: tarda minutos
  hasta en una computadora; en el celular sería inviable. Se queda `isnet_fp16`.
- Si quitar el fondo falla (sin conexión, celular sin memoria), se sigue con la foto
  entera: el switch "Quitar lo que hay detrás" queda deshabilitado.
- La vista previa es el lienzo real de 1080×1920 escalado por CSS: lo que se ve es lo
  que se guarda. `touch-action: none` en el canvas para que el pellizco no haga zoom a la
  página. Con teclado: flechas mueven, `+`/`−` tamaño, `[`/`]` giro.

## Ver también

- [Imágenes](imagenes.md)
- [Catálogo de WhatsApp](catalogo-whatsapp.md) — recorta la zona libre de los fondos
- [Dashboard](dashboard.md)
- [Tema y marca](tema-y-marca.md)
