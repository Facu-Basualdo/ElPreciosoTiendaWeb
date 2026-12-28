// Funciones del editor de fotos del panel: quitar el fondo, recortar lo transparente,
// ajustar brillo/contraste/saturación y componer sobre un fondo de la marca.
// Todo corre en el navegador. Ver claude/web/editor-de-fotos.md

import { exportarLienzo } from "./imagenes";
import type { PedidoRecorte, Recorte, RespuestaRecorte } from "./quitar-fondo.worker";

/** Tamaño de la foto final: el de los fondos y el formato `producto` (9:16). */
export const LIENZO = { ancho: 1080, alto: 1920 } as const;

/** Fracciones del lienzo. */
type Zona = { x: number; y: number; ancho: number; alto: number };
export type Fondo = {
  id: string;
  /** Cómo lo ve la dueña en el selector. */
  nombre: string;
  archivo: string;
  /**
   * Lugar libre del dibujo: el prendedor arranca centrado ahí. Entre 0.2552 y 0.88 de alto
   * (px 490 a 1690): es lo que recorta el catálogo de WhatsApp (app/meta/foto).
   */
  zona: Zona;
  sombra: { color: string; difuminado: number; caida: number };
};

/**
 * Los fondos que se pueden elegir; el primero es el de siempre. Para sumar uno: la imagen
 * 1080×1920 en public/marca y una fila acá. Ver claude/web/editor-de-fotos.md#fondos
 */
export const FONDOS: readonly Fondo[] = [
  {
    id: "acuarela",
    nombre: "Bandera",
    archivo: "/marca/plantilla.webp",
    // Entre la bandera y el logo (arriba) y la moneda (abajo).
    zona: { x: 0.08, y: 0.36, ancho: 0.84, alto: 0.5 },
    sombra: { color: "rgba(14, 27, 44, 0.32)", difuminado: 28, caida: 16 },
  },
  {
    id: "cinta",
    nombre: "Cinta",
    archivo: "/marca/fondo-cinta.webp",
    // A la derecha de la cinta, entre el nombre (arriba) y la frase (abajo).
    zona: { x: 0.225, y: 0.2552, ancho: 0.74, alto: 0.6248 },
    // Sobre azul noche la sombra de la acuarela no se ve: va más negra y más abierta.
    sombra: { color: "rgba(3, 8, 16, 0.6)", difuminado: 46, caida: 22 },
  },
  {
    id: "cinta-blanca",
    nombre: "Cinta blanca",
    archivo: "/marca/fondo-cinta-blanca.webp",
    // El mismo dibujo que "Cinta": la misma zona.
    zona: { x: 0.225, y: 0.2552, ancho: 0.74, alto: 0.6248 },
    // Es lo que despega del blanco las partes blancas del prendedor.
    sombra: { color: "rgba(14, 27, 44, 0.36)", difuminado: 34, caida: 18 },
  },
  {
    id: "corazones",
    nombre: "Corazones",
    archivo: "/marca/fondo-corazones.webp",
    // Sobre la pincelada: entre la escarapela (arriba) y "Hecho a mano" (abajo).
    zona: { x: 0.125, y: 0.2552, ancho: 0.75, alto: 0.5648 },
    sombra: { color: "rgba(18, 52, 96, 0.38)", difuminado: 34, caida: 18 },
  },
];

/** Centro (px del lienzo), escala sobre el tamaño del objeto y giro en grados. */
export type Transformacion = { cx: number; cy: number; escala: number; angulo: number };
/** 1 = sin cambio. */
export type Ajustes = { brillo: number; contraste: number; saturacion: number };
export const SIN_AJUSTES: Ajustes = { brillo: 1, contraste: 1, saturacion: 1 };

/** Lado máximo del objeto recortado: más no se nota en 1080 px y frena los ajustes. */
const LADO_MAXIMO = 1600;
/**
 * Lado máximo con que se trabaja la foto entera. Los celulares sacan de 12 a 200 MP
 * y a tamaño real se quedan sin memoria; el modelo igual la mira en 1024 px.
 */
const LADO_FOTO = 2048;

export function cargarImagenUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const img = new Image();
    img.onload = () => resolver(img);
    img.onerror = () => rechazar(new Error("No se pudo leer la imagen"));
    img.src = url;
  });
}

/** La foto en un lienzo, ya derecha y achicada a LADO_FOTO. */
export function prepararFoto(img: HTMLImageElement): HTMLCanvasElement {
  const factor = Math.min(1, LADO_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(img.naturalWidth * factor);
  lienzo.height = Math.round(img.naturalHeight * factor);
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo;
}

/** Parte transparente desde la que una foto cuenta como ya recortada. */
const MINIMO_TRANSPARENTE = 0.02;

/**
 * Si la foto ya viene sin fondo (un PNG de Photoroom o similar): va directo sobre el fondo de
 * la marca, sin pasar por el modelo. Un JPG nunca tiene transparencia.
 */
export function yaRecortada(foto: HTMLCanvasElement): boolean {
  const ctx = foto.getContext("2d");
  if (!ctx) return false;
  const { data } = ctx.getImageData(0, 0, foto.width, foto.height);
  let transparentes = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] <= 12) transparentes++;
  return transparentes > (data.length / 4) * MINIMO_TRANSPARENTE;
}

/** Queda vivo entre foto y foto, con el modelo ya cargado. */
let trabajador: Worker | null = null;
/** Se apaga si la placa de video no pudo (poca memoria) y el procesador sí. */
let conPlaca = true;

function pedirRecorte(foto: HTMLCanvasElement, placa: boolean, alProgresar: (fraccion: number) => void): Promise<Recorte> {
  const ctx = foto.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas no disponible"));
  const { width: ancho, height: alto } = foto;
  const pixeles = ctx.getImageData(0, 0, ancho, alto).data.buffer;
  const w = (trabajador ??= new Worker(new URL("./quitar-fondo.worker.ts", import.meta.url), { type: "module" }));
  return new Promise((resolver, rechazar) => {
    // Tras una falla se descarta: la librería recuerda el error y lo repetiría siempre,
    // aunque ya hubiera vuelto internet.
    const fallar = (mensaje: string) => {
      w.terminate();
      trabajador = null;
      rechazar(new Error(mensaje));
    };
    w.onerror = (e) => fallar(e.message || "No se pudo iniciar el recorte");
    w.onmessage = ({ data }: MessageEvent<RespuestaRecorte>) => {
      if ("progreso" in data) alProgresar(data.progreso);
      else if ("error" in data) fallar(data.error);
      else resolver(data);
    };
    w.postMessage({ pixeles, ancho, alto, placa } satisfies PedidoRecorte, [pixeles]);
  });
}

/**
 * Quita el fondo con @imgly/background-removal (en el navegador, sin costo por uso), en
 * segundo plano. El modelo (~100 MB) se baja la primera vez y queda en la caché del
 * navegador; `alProgresar` recibe 0–1 mientras descarga. Con placa de video tarda ~1 s y
 * con el procesador ~10 s; el recorte es el mismo. `porColor`: el fondo era
 * liso y el recorte ya salió corregido (separar-tela.ts, recuperar-pieza.ts); no hace falta
 * reforzar.
 */
export async function quitarFondo(foto: HTMLCanvasElement, alProgresar: (fraccion: number) => void): Promise<{ lienzo: HTMLCanvasElement; porColor: boolean }> {
  let recorte: Recorte;
  try {
    recorte = await pedirRecorte(foto, conPlaca, alProgresar);
  } catch (e) {
    if (!conPlaca) throw e;
    recorte = await pedirRecorte(foto, false, alProgresar);
    conPlaca = false;
  }
  const lienzo = document.createElement("canvas");
  lienzo.width = foto.width;
  lienzo.height = foto.height;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas no disponible");
  ctx.putImageData(new ImageData(new Uint8ClampedArray(recorte.pixeles), foto.width, foto.height), 0, 0);
  return { lienzo, porColor: recorte.porColor };
}

/** Recorta el lienzo a su parte no transparente (y lo lleva a LADO_MAXIMO). */
export function recortarTransparencia(lienzo: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = lienzo.getContext("2d");
  if (!ctx) throw new Error("Canvas no disponible");

  const { data, width, height } = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) {
    // Todo transparente (el modelo no encontró nada): se usa la imagen entera.
    x0 = 0;
    y0 = 0;
    x1 = width - 1;
    y1 = height - 1;
  }

  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const factor = Math.min(1, LADO_MAXIMO / Math.max(w, h));
  const salida = document.createElement("canvas");
  salida.width = Math.round(w * factor);
  salida.height = Math.round(h * factor);
  const sctx = salida.getContext("2d");
  if (!sctx) throw new Error("Canvas no disponible");
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(lienzo, x0, y0, w, h, 0, 0, salida.width, salida.height);
  return salida;
}

/** Refuerzo con el que arranca el editor: rescata organza y cintas claras sin halo. */
export const REFUERZO_INICIAL = 0.35;

/**
 * Vuelve opaco lo que el modelo dejó semitransparente. Con telas translúcidas (organza)
 * o cintas claras sobre fondo claro, el modelo no decide y les pone transparencia a
 * medias: se ven lavadas o desaparecen. Subir el alfa recupera su color real (el PNG
 * guarda el color original del píxel). Lo casi invisible se descarta para no dejar halo
 * de fondo. `fuerza` 0 = como lo dejó el modelo; 1 = casi todo lo visible, opaco.
 */
export function reforzarRecorte(origen: HTMLCanvasElement, fuerza: number): HTMLCanvasElement {
  if (fuerza <= 0) return origen;
  const ganancia = 1 + fuerza * 9;
  const piso = 6 + fuerza * 20;
  const salida = document.createElement("canvas");
  salida.width = origen.width;
  salida.height = origen.height;
  const ctx = salida.getContext("2d", { willReadFrequently: true });
  if (!ctx) return origen;
  ctx.drawImage(origen, 0, 0);
  const imagen = ctx.getImageData(0, 0, salida.width, salida.height);
  const d = imagen.data;
  for (let i = 3; i < d.length; i += 4) {
    d[i] = d[i] < piso ? 0 : Math.min(255, d[i] * ganancia);
  }
  ctx.putImageData(imagen, 0, 0);
  return salida;
}

/**
 * Brillo, contraste y saturación píxel por píxel. No usa `ctx.filter`: Safari no lo
 * soporta en canvas y la foto saldría distinta en el iPhone.
 */
export function aplicarAjustes(origen: HTMLCanvasElement, { brillo, contraste, saturacion }: Ajustes): HTMLCanvasElement {
  if (brillo === 1 && contraste === 1 && saturacion === 1) return origen;
  const salida = document.createElement("canvas");
  salida.width = origen.width;
  salida.height = origen.height;
  const ctx = salida.getContext("2d", { willReadFrequently: true });
  if (!ctx) return origen;
  ctx.drawImage(origen, 0, 0);
  const imagen = ctx.getImageData(0, 0, salida.width, salida.height);
  const d = imagen.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    let r = d[i] * brillo;
    let g = d[i + 1] * brillo;
    let b = d[i + 2] * brillo;
    r = (r - 128) * contraste + 128;
    g = (g - 128) * contraste + 128;
    b = (b - 128) * contraste + 128;
    const gris = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    d[i] = gris + (r - gris) * saturacion;
    d[i + 1] = gris + (g - gris) * saturacion;
    d[i + 2] = gris + (b - gris) * saturacion;
  }
  ctx.putImageData(imagen, 0, 0);
  return salida;
}

/** El objeto centrado en la zona libre del fondo, lo más grande posible sin salirse. */
export function transformacionInicial(objeto: { width: number; height: number }, { zona }: Fondo): Transformacion {
  return {
    cx: (zona.x + zona.ancho / 2) * LIENZO.ancho,
    cy: (zona.y + zona.alto / 2) * LIENZO.alto,
    escala: Math.min((zona.ancho * LIENZO.ancho) / objeto.width, (zona.alto * LIENZO.alto) / objeto.height),
    angulo: 0,
  };
}

/**
 * Al cambiar de fondo, lo que ya se acomodó se conserva: el mismo corrimiento, tamaño
 * relativo y giro, medidos desde la zona libre del fondo nuevo.
 */
export function pasarAFondo(t: Transformacion, objeto: { width: number; height: number }, de: Fondo, a: Fondo): Transformacion {
  const antes = transformacionInicial(objeto, de);
  const ahora = transformacionInicial(objeto, a);
  return {
    cx: ahora.cx + t.cx - antes.cx,
    cy: ahora.cy + t.cy - antes.cy,
    escala: t.escala * (ahora.escala / antes.escala),
    angulo: t.angulo,
  };
}

/** Un fondo con su imagen ya cargada. */
export type FondoCargado = { fondo: Fondo; imagen: HTMLImageElement };

/** Fondo + objeto transformado, con sombra suave para que no parezca pegado. */
export function dibujar(
  ctx: CanvasRenderingContext2D,
  { fondo, imagen }: FondoCargado,
  objeto: HTMLCanvasElement,
  t: Transformacion,
  sombra: boolean,
) {
  ctx.clearRect(0, 0, LIENZO.ancho, LIENZO.alto);
  ctx.drawImage(imagen, 0, 0, LIENZO.ancho, LIENZO.alto);
  ctx.save();
  ctx.translate(t.cx, t.cy);
  ctx.rotate((t.angulo * Math.PI) / 180);
  if (sombra) {
    ctx.shadowColor = fondo.sombra.color;
    ctx.shadowBlur = fondo.sombra.difuminado;
    ctx.shadowOffsetY = fondo.sombra.caida;
  }
  const w = objeto.width * t.escala;
  const h = objeto.height * t.escala;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(objeto, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** La foto final en 1080×1920, lista para subir como imagen de producto. */
export function exportar(fondo: FondoCargado, objeto: HTMLCanvasElement, t: Transformacion, sombra: boolean): Promise<Blob> {
  const lienzo = document.createElement("canvas");
  lienzo.width = LIENZO.ancho;
  lienzo.height = LIENZO.alto;
  const ctx = lienzo.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas no disponible"));
  dibujar(ctx, fondo, objeto, t, sombra);
  return exportarLienzo(lienzo, 0.88);
}
