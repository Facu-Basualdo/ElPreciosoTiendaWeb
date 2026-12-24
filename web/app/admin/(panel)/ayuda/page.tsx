import { ArrowRight } from "@gravity-ui/icons";
import { buttonVariants } from "@heroui/styles";
import type { Metadata } from "next";
import NextLink from "next/link";
import { PasosAyuda } from "@/components/admin/como-funciona";
import { EncabezadoPagina } from "@/components/admin/encabezado-pagina";
import { Seccion } from "@/components/admin/seccion";
import { AYUDA, type TemaAyuda } from "@/lib/admin/ayuda";

export const metadata: Metadata = { title: "Ayuda" };

const TEMAS = Object.entries(AYUDA) as [string, TemaAyuda][];

// Todo estático: los mismos textos que muestra cada pantalla en "¿Cómo funciona?".
export default function PaginaAyuda() {
  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina titulo="Cómo se usa el panel" descripcion="Qué es cada cosa y qué pasa cuando tocás cada botón." />
      <nav aria-label="Temas" className="flex flex-wrap gap-2">
        {TEMAS.map(([id, t]) => (
          <a key={id} href={`#${id}`} className="flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-sm font-medium hover:border-muted">
            {t.titulo}
          </a>
        ))}
      </nav>
      {TEMAS.map(([id, t]) => (
        <div key={id} id={id} className="scroll-mt-20">
          <Seccion titulo={t.titulo} descripcion={t.para}>
            <PasosAyuda pasos={t.pasos} />
            <NextLink href={t.href} className={`${buttonVariants({ variant: "outline" })} self-start`}>
              Ir a {t.href === "/admin/productos" ? "Productos" : t.titulo} <ArrowRight />
            </NextLink>
          </Seccion>
        </div>
      ))}
    </div>
  );
}
