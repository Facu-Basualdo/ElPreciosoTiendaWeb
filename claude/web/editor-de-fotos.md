# Editor de fotos

[← Índice web](INDICE.md)

Las fotos del catálogo son el prendedor sobre un fondo de la marca, a elegir entre
[tres](#fondos). La dueña las arma desde el celular con **"Foto con fondo de El Precioso"** en la galería
del producto (`components/admin/editor-foto.tsx`, funciones en `lib/admin/editor-foto.ts`):

1. **Sacar foto** (`FileTrigger` con `defaultCamera="environment"`) o elegir de la galería.
2. **Quitar el fondo en el navegador** con `@imgly/background-removal` (modelo
   `isnet_fp16`). Sin servidor ni costo por uso.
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
| Corazones | `fondo-corazones.webp` | Pincelada celeste con corazones. Fuente: `web/scripts/fondos/corazones.html` |

- **La `zona` tiene que quedar entre los px 490 y 1690 de alto**: es lo que recorta el
  [catálogo de WhatsApp](catalogo-whatsapp.md). Más arriba, el prendedor sale cortado ahí.
- **La sombra es de cada fondo**: la de la acuarela no se ve sobre azul noche.
- Cambiar de fondo conserva lo que ya se acomodó, llevado a la zona del nuevo (`pasarAFondo`).
- Los `.html` de `scripts/fondos/` son autocontenidos: abrir a 1080×1920, capturar y
  pasar la captura a WebP.

## Lo que no es obvio

- **El modelo pesa ~80 MB y se baja la primera vez**, de la CDN de img.ly
  (`staticimgly.com`); después queda en la caché del navegador. La pantalla avisa que
  conviene Wi-Fi. `@imgly/background-removal` se importa con `import()` dentro de
  `quitarFondo`: ni la tienda ni el resto del panel cargan `onnxruntime-web`.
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
- **Lo que el modelo marcó como fondo del todo no se recupera** (la organza celeste muy
  clara sobre blanco): no hay alfa que reforzar. Para eso: foto sobre fondo oscuro, o
  apagar "Quitar lo que hay detrás". **El modelo `isnet` completo no es la salida**: tarda minutos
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
