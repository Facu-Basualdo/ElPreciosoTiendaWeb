// Relaciones y tamaños fijos por uso. La tienda los asume (aspect-[9/16], aspect-[3/1]).
// Ver claude/supabase/imagenes.md#relación-de-aspecto-fija
export const FORMATOS = {
  // 9:16 como las fotos del celular (y la plantilla de marca de El Precioso).
  producto: { ancho: 1080, alto: 1920, etiqueta: "9:16" },
  bannerDesktop: { ancho: 1920, alto: 640, etiqueta: "3:1" },
  bannerMobile: { ancho: 800, alto: 1000, etiqueta: "4:5" },
} as const;
export type Formato = keyof typeof FORMATOS;

/** Diferencia de relación tolerada sin pedir recorte (1%). */
const TOLERANCIA = 0.01;

export type Recorte = { x: number; y: number; width: number; height: number };

/**
 * Lo que ofrecen los selectores de fotos: cualquier imagen. HEIC va aparte (tipo y
 * extensión) porque muchos sistemas no lo cuentan como imagen y lo muestran en gris.
 */
export const FOTOS_ACEPTADAS = ["image/*", "image/heic", "image/heif", ".heic", ".heif"];

function abrir(archivo: Blob): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => resolver(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rechazar(new Error("no se pudo abrir la foto"));
    };
    img.src = url;
  });
}

/** HEIC/HEIF por contenido: el celular suele mandar el archivo sin tipo o sin extensión. */
async function esHeif(archivo: Blob): Promise<boolean> {
  return (await archivo.slice(4, 8).text()) === "ftyp";
}

/**
 * Abre la foto que sea: lo que el navegador entiende, directo; HEIC (la cámara de iPhone y
 * de muchos Android, que sólo Safari sabe abrir), convertido con `heic-to`, que se baja
 * recién cuando hace falta. No mira el tipo declarado: prueba.
 */
export async function cargarImagen(archivo: Blob): Promise<HTMLImageElement> {
  try {
    return await abrir(archivo);
  } catch (e) {
    if (!(await esHeif(archivo))) throw e;
  }
  const { heicTo } = await import("heic-to/csp");
  return abrir(await heicTo({ blob: archivo, type: "image/jpeg", quality: 0.95 }));
}

/**
 * El lienzo como archivo, en WebP. Safari no sabe generar WebP y devuelve un PNG de varios
 * MB sin avisar: ahí va en JPEG.
 */
export async function exportarLienzo(lienzo: HTMLCanvasElement, calidad: number): Promise<Blob> {
  const pedir = (tipo: string) =>
    new Promise<Blob>((resolver, rechazar) =>
      lienzo.toBlob((b) => (b ? resolver(b) : rechazar(new Error("No se pudo exportar"))), tipo, calidad),
    );
  const blob = await pedir("image/webp");
  return blob.type === "image/webp" ? blob : pedir("image/jpeg");
}

export function necesitaRecorte(img: HTMLImageElement, formato: Formato): boolean {
  const { ancho, alto } = FORMATOS[formato];
  return Math.abs(img.naturalWidth / img.naturalHeight - ancho / alto) / (ancho / alto) > TOLERANCIA;
}

export function esChica(img: HTMLImageElement, formato: Formato): boolean {
  const { ancho, alto } = FORMATOS[formato];
  return img.naturalWidth < ancho * 0.6 || img.naturalHeight < alto * 0.6;
}

/** La zona más grande con la relación del formato, centrada (carga rápida, sin modal). */
export function recorteCentrado(img: HTMLImageElement, formato: Formato): Recorte {
  const { ancho, alto } = FORMATOS[formato];
  const relacion = ancho / alto;
  const w = Math.min(img.naturalWidth, img.naturalHeight * relacion);
  const h = w / relacion;
  return { x: (img.naturalWidth - w) / 2, y: (img.naturalHeight - h) / 2, width: w, height: h };
}

/** Recorta (o toma la imagen entera) y la lleva al tamaño exacto del formato en WebP. */
export function exportarWebp(img: HTMLImageElement, formato: Formato, recorte?: Recorte): Promise<Blob> {
  const { ancho, alto } = FORMATOS[formato];
  const zona = recorte ?? { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight };
  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas no disponible"));
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, zona.x, zona.y, zona.width, zona.height, 0, 0, ancho, alto);
  return exportarLienzo(canvas, 0.85);
}
