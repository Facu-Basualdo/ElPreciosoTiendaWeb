import { Skeleton } from "@heroui/react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioGrupo } from "@/components/admin/etiquetas/formulario-grupo";
import { Volver } from "@/components/admin/volver";
import { requerirAdmin } from "@/lib/auth";
import { categoriasParaGrupos } from "@/lib/admin/etiquetas";

export const metadata: Metadata = { title: "Nueva lista" };

export default function PaginaNuevoGrupo() {
  return (
    <div className="flex flex-col gap-5">
      <Volver href="/admin/etiquetas">Bases, dijes y colores</Volver>
      <h1 className="text-2xl font-semibold tracking-tight">Nueva lista</h1>
      <Suspense fallback={<Skeleton className="h-96 rounded-tarjeta" />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

async function Formulario() {
  const { supabase } = await requerirAdmin();
  return <FormularioGrupo grupo={null} categorias={await categoriasParaGrupos(supabase)} />;
}
