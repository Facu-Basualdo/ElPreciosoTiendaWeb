import type { Metadata } from "next";
import { Trabajos } from "@/components/tienda/inicio/mas-secciones";
import { Contacto, Problema, Sobre } from "@/components/tienda/inicio/secciones";
import { obtenerFotosPortada, obtenerRecientes } from "@/lib/catalogo/lecturas";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = {
  title: "Quiénes somos",
  description: `${SITIO.nombre}: escarapelas y prendedores patrios hechos a mano en ${SITIO.ciudad}. Personalizá el tuyo.`,
  alternates: { canonical: "/nosotros" },
};

// La historia de la marca: quiénes somos, el porqué de todo, más trabajos y contacto. Lo
// que vende (hero, catálogo, personalizá, cómo comprar, preguntas) está en la portada.
// Las reseñas de la landing no eran reales: no se publican. Ver claude/web/tema-y-marca.md#nosotros
export default async function Nosotros() {
  const [recientes, portada] = await Promise.all([obtenerRecientes(12), obtenerFotosPortada(SITIO.portadaInicio)]);
  // Trabajos no repite las fotos del hero de la portada.
  const enPortada = new Set(portada.map((f) => f.slug));
  const trabajos = recientes.filter((p) => !enPortada.has(p.slug));
  return (
    <div className="flex flex-col gap-16 pb-4 sm:gap-24">
      <div>
        <header className="contenedor flex flex-col items-center gap-3 pt-12 text-center sm:pt-16">
          <p className="antetitulo text-celeste-oscuro">{SITIO.nombre}</p>
          <h1 className="font-serif text-5xl tracking-tight sm:text-6xl">Quiénes somos</h1>
        </header>
        <Problema />
        <Sobre />
      </div>
      <Trabajos productos={trabajos} />
      <Contacto />
    </div>
  );
}
