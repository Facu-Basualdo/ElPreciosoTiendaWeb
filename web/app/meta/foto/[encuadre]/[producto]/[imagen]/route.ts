import sharp, { type Sharp } from "sharp";
import type { EncuadreMeta } from "@/lib/catalogo/fotos-meta";
import { urlPublica } from "@/lib/supabase/storage";

// Las fotos de producto son 9:16 (1080×1920) y la miniatura de WhatsApp es cuadrada: del centro
// de la foto entera cortaría el prendedor abajo. "recorte" se queda con la zona del producto de la
// plantilla (sin la bandera ni el pie), casi cuadrada. Ver claude/web/catalogo-whatsapp.md
const ENCUADRES: Record<EncuadreMeta, (foto: Sharp) => Sharp> = {
  recorte: (foto) => foto.extract({ left: 0, top: 490, width: 1080, height: 1200 }),
  entera: (foto) => foto,
};

const SEGMENTO = /^[a-z0-9-]+$/;
const noEncontrada = () => new Response("Foto no encontrada", { status: 404 });

export async function GET(_pedido: Request, ctx: RouteContext<"/meta/foto/[encuadre]/[producto]/[imagen]">) {
  const { encuadre, producto, imagen } = await ctx.params;
  const nombre = imagen.replace(/\.jpg$/, "");
  // Sólo fotos de producto de nuestro bucket: los segmentos se validan antes de armar la URL.
  if (!Object.hasOwn(ENCUADRES, encuadre) || !SEGMENTO.test(producto) || !SEGMENTO.test(nombre)) return noEncontrada();

  const origen = await fetch(urlPublica(`productos/${producto}/${nombre}.webp`));
  if (!origen.ok) return noEncontrada();

  // Primero al tamaño exacto (en otra pasada): sharp recorta sobre medidas fijas.
  const base = await sharp(await origen.arrayBuffer()).resize(1080, 1920, { fit: "cover" }).toBuffer();
  const jpeg = await ENCUADRES[encuadre as EncuadreMeta](sharp(base)).jpeg({ quality: 85 }).toBuffer();

  return new Response(new Uint8Array(jpeg), {
    headers: {
      "Content-Type": "image/jpeg",
      // El path lleva un UUID nuevo por foto: el contenido de una URL no cambia nunca.
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Robots-Tag": "noindex",
    },
  });
}
