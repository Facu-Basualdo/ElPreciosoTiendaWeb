import { Skeleton } from "@heroui/react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BorrarGrupo } from "@/components/admin/etiquetas/borrar-grupo";
import { EditorValores } from "@/components/admin/etiquetas/editor-valores";
import { FormularioGrupo } from "@/components/admin/etiquetas/formulario-grupo";
import { Volver } from "@/components/admin/volver";
import { requerirAdmin } from "@/lib/auth";
import { categoriasParaGrupos, obtenerGrupo } from "@/lib/admin/etiquetas";

export const metadata: Metadata = { title: "Editar lista" };

export default function PaginaEditarGrupo(props: PageProps<"/admin/etiquetas/[id]">) {
  return (
    <div className="flex flex-col gap-5">
      <Volver href="/admin/etiquetas">Bases, dijes y colores</Volver>
      <Suspense
        fallback={
          <div className="flex flex-col gap-5">
            <Skeleton className="h-10 w-72 rounded-lg" />
            <Skeleton className="h-96 rounded-tarjeta" />
          </div>
        }
      >
        <Edicion params={props.params} />
      </Suspense>
    </div>
  );
}

async function Edicion({ params }: { params: PageProps<"/admin/etiquetas/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requerirAdmin();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [datos, categorias] = await Promise.all([obtenerGrupo(supabase, id), categoriasParaGrupos(supabase)]);
  if (!datos) notFound();
  const { grupo, etiquetas, enUso } = datos;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{grupo.nombre}</h1>
      {/* Lo de todos los días primero: las opciones. Color sólo si el grupo lo pide ("Son colores"). */}
      <EditorValores grupoId={grupo.id} conColor={grupo.conColor} etiquetas={etiquetas} />
      <FormularioGrupo key={JSON.stringify(grupo)} grupo={grupo} enUso={enUso} categorias={categorias} />
      <BorrarGrupo id={grupo.id} nombre={grupo.nombre} />
    </>
  );
}
