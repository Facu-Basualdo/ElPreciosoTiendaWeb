import type { Metadata } from "next";
import { Suspense } from "react";
import { CarruselBanners } from "@/components/tienda/carrusel-banners";
import { Hero } from "@/components/tienda/inicio/hero";
import { Preguntas } from "@/components/tienda/inicio/mas-secciones";
import { Beneficios, ComoComprar, Contacto, Personaliza } from "@/components/tienda/inicio/secciones";
import { Vidriera } from "@/components/tienda/inicio/vidriera";
import { obtenerBanners, obtenerFotosPortada, obtenerValoresGrupo } from "@/lib/catalogo/lecturas";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// La portada es una landing corta con el catálogo en el centro: hero con tres fotos
// fijas, beneficios, banners, la vidriera (últimos modelos + atajos por fecha patria),
// personalizá, cómo comprar, preguntas y contacto. El catálogo completo está en
// /catalogo y la historia de la marca en /nosotros. Ver claude/web/tema-y-marca.md#portada
export default async function Inicio() {
  const [portada, bases] = await Promise.all([obtenerFotosPortada(SITIO.portadaInicio), obtenerValoresGrupo("base")]);
  return (
    <div className="flex flex-col gap-16 pb-4 sm:gap-24">
      <div className="flex flex-col gap-10">
        <Hero fotos={portada} />
        <Beneficios />
      </div>
      {/* Los banners vencen por fecha (caché de minutos): en su propio Suspense. */}
      <Suspense fallback={null}>
        <Banners />
      </Suspense>
      <Vidriera />
      <Personaliza bases={bases} />
      <ComoComprar />
      <Preguntas />
      <Contacto />
    </div>
  );
}

async function Banners() {
  const banners = await obtenerBanners();
  if (!banners.length) return null;
  return (
    <div className="contenedor -mt-6 sm:-mt-12">
      <CarruselBanners banners={banners} />
    </div>
  );
}
