import { SITIO } from "@/lib/sitio";

// Fotos del catálogo de WhatsApp: Meta sólo acepta JPEG o PNG y las nuestras son WebP, así que
// las convierte app/meta/foto. Ver claude/web/catalogo-whatsapp.md
export type EncuadreMeta = "recorte" | "entera";

const PATH_PRODUCTO = /^productos\/([a-z0-9-]+)\/([a-z0-9-]+)\.webp$/;

/** URL pública en JPEG de una foto de producto. null si el path no es de un producto. */
export function urlFotoMeta(path: string, encuadre: EncuadreMeta): string | null {
  const partes = PATH_PRODUCTO.exec(path);
  return partes && `${SITIO.url}/meta/foto/${encuadre}/${partes[1]}/${partes[2]}.jpg`;
}
