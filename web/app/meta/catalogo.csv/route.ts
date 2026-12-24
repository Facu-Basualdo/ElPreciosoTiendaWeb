import { urlFotoMeta } from "@/lib/catalogo/fotos-meta";
import { obtenerArticulosMeta, type ArticuloMeta } from "@/lib/catalogo/lecturas";
import { SITIO } from "@/lib/sitio";

// Lista de datos que lee el administrador de ventas de Meta para el catálogo de WhatsApp.
// Columnas y porqués en claude/web/catalogo-whatsapp.md

const celda = (valor: string) => `"${valor.replace(/\s+/g, " ").trim().replaceAll('"', '""')}"`;

function descripcion(a: ArticuloMeta): string {
  const texto = a.descripcion.trim() || `${a.nombre}, hecho a mano en ${SITIO.ciudad}.`;
  return a.precioVaria ? `${texto} Precio desde: cambia según la opción elegida.` : texto;
}

function aFila(a: ArticuloMeta): Record<string, string> | null {
  const principal = a.fotos[0] && urlFotoMeta(a.fotos[0], "recorte");
  if (!principal) return null;
  const enteras = a.fotos.slice(0, 9).flatMap((path) => urlFotoMeta(path, "entera") ?? []);
  return {
    id: a.id,
    title: a.nombre.slice(0, 200),
    description: descripcion(a).slice(0, 5000),
    availability: a.disponible ? "in stock" : "out of stock",
    condition: "new",
    price: `${a.precio.toFixed(2)} ${SITIO.moneda}`,
    link: `${SITIO.url}/p/${a.slug}`,
    image_link: principal,
    additional_image_link: enteras.join(","),
    brand: SITIO.nombre,
    origin_country: "AR",
  };
}

const COLUMNAS = [
  "id", "title", "description", "availability", "condition", "price",
  "link", "image_link", "additional_image_link", "brand", "origin_country",
] as const;

export async function GET() {
  // Si la lectura falla tiene que responder 500, nunca una lista vacía: Meta borra lo que falta.
  const filas = (await obtenerArticulosMeta()).map(aFila).filter((f) => f !== null);
  const csv = [COLUMNAS.join(","), ...filas.map((f) => COLUMNAS.map((c) => celda(f[c])).join(","))].join("\r\n");
  return new Response(`${csv}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}
