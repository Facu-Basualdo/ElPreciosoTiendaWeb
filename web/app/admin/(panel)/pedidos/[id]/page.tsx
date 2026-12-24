import { Skeleton } from "@heroui/react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { EstadoPedido } from "../acciones";
import { AccionesPedido } from "@/components/admin/pedidos/acciones-pedido";
import { ChipEstado, QUE_SIGUE } from "@/components/admin/pedidos/estado";
import { Seccion } from "@/components/admin/seccion";
import { Volver } from "@/components/admin/volver";
import { requerirAdmin } from "@/lib/auth";
import { formatearPrecio } from "@/lib/formato";

export const metadata: Metadata = { title: "Pedido" };

const fecha = new Intl.DateTimeFormat("es-AR", { dateStyle: "long", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" });

export default function PaginaPedido(props: PageProps<"/admin/pedidos/[id]">) {
  return (
    <div className="flex flex-col gap-5">
      <Volver href="/admin/pedidos">Pedidos</Volver>
      <Suspense fallback={<Skeleton className="h-96 rounded-tarjeta" />}>
        <Detalle params={props.params} />
      </Suspense>
    </div>
  );
}

async function Detalle({ params }: { params: PageProps<"/admin/pedidos/[id]">["params"] }) {
  const { id } = await params;
  const { supabase } = await requerirAdmin();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data: p } = await supabase
    .from("pedidos")
    .select(
      `id, numero, estado, nombre, notas, subtotal, descuento_promociones, descuento_cupon, total, cupon_codigo, creado_en, actualizado_en,
       items:pedido_items(id, descripcion, detalle, sku, cantidad, precio_unitario, descuento, subtotal, orden, producto_id, combo_id, padre_id, promo)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!p) notFound();
  // Un combo es una fila padre (con el precio) y una hija por variante (precio 0, la que
  // mueve el stock). Las hijas van debajo de su padre. Ver claude/supabase/combos.md
  const porOrden = (a: { orden: number }, b: { orden: number }) => a.orden - b.orden;
  const items = p.items
    .filter((i) => !i.padre_id)
    .sort(porOrden)
    .flatMap((i) => [i, ...p.items.filter((h) => h.padre_id === i.id).sort(porOrden)]);

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Pedido #{p.numero}</h1>
        <ChipEstado estado={p.estado as EstadoPedido} />
      </div>
      {/* Qué significa el estado y qué botón sigue, juntos. */}
      <div className="flex flex-col gap-4 rounded-tarjeta border border-celeste/50 bg-celeste/10 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <p className="max-w-2xl text-sm sm:text-base">{QUE_SIGUE[p.estado as EstadoPedido]}</p>
        <AccionesPedido id={p.id} estado={p.estado as EstadoPedido} numero={p.numero} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <Seccion titulo="Qué pidió" descripcion="Con los precios del día en que hizo el pedido.">
          {/* Lista y no Table: cuatro columnas no entran en el celular. */}
          <ul className="flex flex-col divide-y divide-separator">
            {items.map((i) => (
              <li key={i.id} className={`flex items-start gap-3 py-3 first:pt-0 last:pb-0 ${i.padre_id ? "ml-4 border-l-2 border-border pl-3" : ""}`}>
                <span className="min-w-8 rounded-lg bg-surface-secondary px-2 py-1 text-center text-sm font-semibold tabular-nums">{i.cantidad}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {!i.padre_id && i.combo_id ? (
                    <NextLink href={`/admin/combos/${i.combo_id}`} className="font-medium hover:underline">
                      Combo: {i.descripcion}
                    </NextLink>
                  ) : i.producto_id ? (
                    <NextLink href={`/admin/productos/${i.producto_id}`} className="font-medium hover:underline">
                      {i.descripcion}
                    </NextLink>
                  ) : (
                    <span className="font-medium">{i.descripcion} (ya no existe)</span>
                  )}
                  {!(i.combo_id && !i.padre_id) && i.detalle && <span className="text-sm text-muted">{i.detalle}</span>}
                  {!i.padre_id && i.cantidad > 1 && <span className="text-sm text-muted">{formatearPrecio(i.precio_unitario)} cada uno</span>}
                  {i.promo && Number(i.descuento) > 0 && (
                    <span className="text-sm text-muted">
                      {i.promo}: -{formatearPrecio(i.descuento)}
                    </span>
                  )}
                </span>
                {!i.padre_id && <span className="py-1 font-medium tabular-nums">{formatearPrecio(i.subtotal)}</span>}
              </li>
            ))}
          </ul>
        </Seccion>

        <div className="flex flex-col gap-5">
          <Seccion titulo="Cuánto es">
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="tabular-nums">{formatearPrecio(p.subtotal)}</dd>
              </div>
              {Number(p.descuento_promociones) > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">Promociones</dt>
                  <dd className="tabular-nums">-{formatearPrecio(p.descuento_promociones)}</dd>
                </div>
              )}
              {Number(p.descuento_cupon) > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted">Cupón {p.cupon_codigo}</dt>
                  <dd className="tabular-nums">-{formatearPrecio(p.descuento_cupon)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatearPrecio(p.total)}</dd>
              </div>
            </dl>
          </Seccion>
          <Seccion titulo="Cliente">
            <dl className="flex flex-col gap-3 text-sm">
              <div>
                <dt className="text-muted">Nombre</dt>
                <dd className="font-medium">{p.nombre}</dd>
              </div>
              {p.notas && (
                <div>
                  <dt className="text-muted">Lo que aclaró</dt>
                  <dd className="whitespace-pre-wrap">{p.notas}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted">Hizo el pedido el</dt>
                <dd>{fecha.format(new Date(p.creado_en))}</dd>
              </div>
              {p.actualizado_en !== p.creado_en && (
                <div>
                  <dt className="text-muted">Último cambio</dt>
                  <dd>{fecha.format(new Date(p.actualizado_en))}</dd>
                </div>
              )}
            </dl>
            <p className="text-sm text-muted">Para hablarle, buscá en tu WhatsApp el mensaje que te mandó con el pedido Nº {p.numero}.</p>
          </Seccion>
        </div>
      </div>
    </>
  );
}
