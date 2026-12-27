import { ArrowUpRightFromSquare, CircleCheck, Eye, EyeSlash } from "@gravity-ui/icons";
import { Skeleton } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BotonNuevoProducto } from "@/components/admin/productos/nuevo-producto";
import { enLista, precioEfectivo, queLeFalta } from "@/lib/admin/completar";
import { requerirAdmin } from "@/lib/auth";
import { formatearPrecio } from "@/lib/formato";
import { urlPublica } from "@/lib/supabase/storage";

export const metadata: Metadata = { title: "Producto guardado" };

// A donde va "Guardar cambios" la primera vez que se guarda un producto: dice si ya se ve
// en la tienda y deja cargar el siguiente. Ver claude/web/dashboard.md#guardado-único
export default function PaginaListo(props: PageProps<"/admin/productos/listo">) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5">
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
        <CircleCheck aria-hidden className="size-6 text-celeste-oscuro" />
        ¡Listo, quedó guardado!
      </h1>
      <Suspense fallback={<Skeleton className="h-36 rounded-tarjeta" />}>
        <Guardado searchParams={props.searchParams} />
      </Suspense>
      <div className="flex flex-col gap-2">
        <BotonNuevoProducto className="w-full">Agregar otro producto</BotonNuevoProducto>
        <NextLink href="/admin/productos" className={`${buttonVariants({ variant: "outline" })} w-full`}>
          Ir a Productos
        </NextLink>
      </div>
    </div>
  );
}

async function Guardado({ searchParams }: { searchParams: PageProps<"/admin/productos/listo">["searchParams"] }) {
  const { id } = await searchParams;
  const { supabase } = await requerirAdmin();
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data: p } = await supabase
    .from("productos")
    .select("slug, nombre, precio, publicado, imagenes:producto_imagenes(path, orden), variantes:producto_variantes(precio, activa)")
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();

  const imagen = [...p.imagenes].sort((a, b) => a.orden - b.orden)[0]?.path;
  const precio = precioEfectivo(Number(p.precio), p.variantes);
  const falta = enLista(queLeFalta({ nombre: p.nombre, precio, fotos: p.imagenes.length }));

  return (
    <div className="flex gap-4 rounded-tarjeta border border-border bg-surface p-4">
      {imagen && (
        <div className="relative aspect-[9/16] w-20 shrink-0 overflow-hidden rounded-xl bg-surface-secondary">
          <Image src={urlPublica(imagen)} alt="" fill sizes="5rem" className="object-cover" />
        </div>
      )}
      <div className="flex min-w-0 flex-col items-start gap-1">
        <p className="font-medium">{p.nombre}</p>
        {precio > 0 && <p className="text-sm font-semibold tabular-nums">{formatearPrecio(precio)}</p>}
        <p className="flex items-start gap-2 text-sm text-muted">
          {p.publicado ? <Eye aria-hidden className="mt-0.5 size-4 shrink-0" /> : <EyeSlash aria-hidden className="mt-0.5 size-4 shrink-0" />}
          <span>
            {p.publicado ? "Ya se ve en la tienda." : "Está oculto: todavía no se ve en la tienda."}
            {falta && ` Le falta ${falta}.`}
          </span>
        </p>
        {p.publicado ? (
          <NextLink href={`/p/${p.slug}`} target="_blank" className="mt-auto flex min-h-11 items-center gap-2 text-sm font-medium underline">
            Ver en la tienda <ArrowUpRightFromSquare aria-hidden className="size-3.5" />
          </NextLink>
        ) : (
          <NextLink href={`/admin/productos/${id}`} className="mt-auto flex min-h-11 items-center text-sm font-medium underline">
            {falta ? "Completarlo ahora" : "Volver al producto"}
          </NextLink>
        )}
      </div>
    </div>
  );
}
