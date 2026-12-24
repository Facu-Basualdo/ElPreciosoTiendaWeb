import { Plus } from "@gravity-ui/icons";
import { Disclosure, Skeleton } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import type { Metadata } from "next";
import NextLink from "next/link";
import { Suspense } from "react";
import { ListaGrupos } from "@/components/admin/etiquetas/lista-grupos";
import { Plantillas } from "@/components/admin/etiquetas/plantillas";
import { EncabezadoPagina } from "@/components/admin/encabezado-pagina";
import { requerirAdmin } from "@/lib/auth";
import { categoriasParaGrupos, listarGrupos, listarPlantillas } from "@/lib/admin/etiquetas";

export const metadata: Metadata = { title: "Bases, dijes y colores" };

// Shell estático + datos en su propio Suspense. Ver claude/web/dashboard.md#páginas-del-panel
export default function PaginaEtiquetas() {
  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina
        tema="caracteristicas"
        volver={{ href: "/admin/ajustes", texto: "Ajustes" }}
        acciones={
          <NextLink href="/admin/etiquetas/nuevo" className={buttonVariants()}>
            <Plus />
            Nueva lista
          </NextLink>
        }
      />
      <Suspense fallback={<Skeleton className="h-96 rounded-tarjeta" />}>
        <Listado />
      </Suspense>
    </div>
  );
}

async function Listado() {
  const { supabase } = await requerirAdmin();
  const [grupos, plantillas, categorias] = await Promise.all([
    listarGrupos(supabase),
    listarPlantillas(supabase),
    categoriasParaGrupos(supabase),
  ]);
  if (!grupos.length) {
    return <p className="rounded-tarjeta border border-border bg-surface p-8 text-center text-muted">Todavía no hay ninguna lista.</p>;
  }
  return (
    <>
      <ListaGrupos grupos={grupos} />
      {/* Con pocas categorías no hacen falta: plegadas para no distraer. */}
      <Disclosure>
        <Disclosure.Heading>
          <Disclosure.Trigger className="flex min-h-11 w-full items-center justify-between gap-2 rounded-tarjeta border border-border bg-surface px-4 py-3 text-left text-sm font-medium">
            <span>
              Plantillas <span className="font-normal text-muted">(avanzado, no hace falta usarlas)</span>
            </span>
            <Disclosure.Indicator />
          </Disclosure.Trigger>
        </Disclosure.Heading>
        <Disclosure.Content>
          <Disclosure.Body className="pt-4">
            <Plantillas
              plantillas={plantillas}
              grupos={grupos.filter((g) => !g.esMarca).map((g) => ({ id: g.id, nombre: g.nombre, esVariante: g.esVariante }))}
              categorias={categorias}
            />
          </Disclosure.Body>
        </Disclosure.Content>
      </Disclosure>
    </>
  );
}
