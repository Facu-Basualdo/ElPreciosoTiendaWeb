import { Skeleton } from "@heroui/react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioBanner } from "@/components/admin/banners/formulario-banner";
import { Volver } from "@/components/admin/volver";
import { requerirAdmin } from "@/lib/auth";
import { destinosBanner } from "@/lib/admin/banners";

export const metadata: Metadata = { title: "Nuevo cartel" };

export default function PaginaNuevoBanner() {
  return (
    <div className="flex flex-col gap-5">
      <Volver href="/admin/banners">Carteles</Volver>
      <h1 className="text-2xl font-semibold tracking-tight">Nuevo cartel</h1>
      <Suspense fallback={<Skeleton className="h-96 rounded-tarjeta" />}>
        <Formulario />
      </Suspense>
    </div>
  );
}

// El id se genera acá (después de leer la sesión): las imágenes necesitan su carpeta
// `banners/{id}/` antes de que exista la fila.
async function Formulario() {
  const { supabase } = await requerirAdmin();
  const id = crypto.randomUUID();
  return (
    <FormularioBanner
      nuevo
      categorias={await destinosBanner(supabase)}
      banner={{
        id,
        titulo: null,
        subtitulo: null,
        textoBoton: null,
        enlace: null,
        imagenPath: "",
        imagenMobilePath: null,
        textoClaro: false,
        activo: true,
        desde: null,
        hasta: null,
      }}
    />
  );
}
