import { ArrowUpRightFromSquare, ChevronRight, CircleDollar, CircleQuestion, Layers, Picture, Plus, Receipt } from "@gravity-ui/icons";
import { Skeleton } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import type { Metadata } from "next";
import Image from "next/image";
import NextLink from "next/link";
import { Suspense } from "react";
import type { EstadoPedido } from "./pedidos/acciones";
import { Acceso, CLASE_ACCESO } from "@/components/admin/acceso";
import { ListaPedidos } from "@/components/admin/pedidos/lista-pedidos";
import { CargaRapida } from "@/components/admin/productos/carga-rapida";
import { BotonNuevoProducto } from "@/components/admin/productos/nuevo-producto";
import { NOMBRE_BORRADOR, precioEfectivo, queLeFalta } from "@/lib/admin/completar";
import { ZONA } from "@/lib/admin/fechas";
import { mesElegido, rangoMes } from "@/lib/admin/finanzas";
import { requerirAdmin } from "@/lib/auth";
import { formatearPrecio } from "@/lib/formato";
import { urlPublica } from "@/lib/supabase/storage";

export const metadata: Metadata = { title: "Inicio" };

const ACCESO_LINK = `${buttonVariants({ variant: "outline" })} ${CLASE_ACCESO}`;
const fechaLarga = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: ZONA });
const fechaCorta = new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short", timeZone: ZONA });

// Lo primero que ve la dueña, casi siempre desde el celular: qué puede hacer (cuatro
// accesos que dicen para qué sirven) y qué hay que atender (pedidos, productos sin
// terminar). El shell (accesos) es estático; lo que lee la sesión va en su propio
// Suspense. Ver claude/web/dashboard.md#inicio
export default function InicioPanel() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<Skeleton className="h-14 w-72 rounded-lg" />}>
        <Saludo />
      </Suspense>

      <nav aria-label="Qué querés hacer" className="grid gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
        <BotonNuevoProducto className={CLASE_ACCESO}>
          <Acceso principal icono={Plus} titulo="Agregar un producto" ayuda="Le sacás la foto y le ponés nombre y precio." />
        </BotonNuevoProducto>
        <CargaRapida className={CLASE_ACCESO}>
          <Acceso icono={Layers} titulo="Subir varias fotos juntas" ayuda="Se arma un producto por foto. Los completás después." />
        </CargaRapida>
        <NextLink href="/admin/finanzas#cargar" className={ACCESO_LINK}>
          <Acceso icono={CircleDollar} titulo="Anotar un gasto o una venta" ayuda="Materiales, ferias, ventas en mano…" />
        </NextLink>
        <NextLink href="/" target="_blank" className={ACCESO_LINK}>
          <Acceso icono={ArrowUpRightFromSquare} titulo="Ver mi tienda" ayuda="Así la ven tus clientes." />
        </NextLink>
      </nav>

      <Suspense fallback={<EsqueletoResumen />}>
        <Resumen />
      </Suspense>

      <NextLink
        href="/admin/ayuda"
        className="flex min-h-14 items-center gap-3 rounded-tarjeta border border-celeste/50 bg-celeste/10 px-4 py-3 hover:bg-celeste/20"
      >
        <CircleQuestion className="size-6 shrink-0 text-celeste-oscuro" aria-hidden />
        <span className="flex flex-1 flex-col">
          <span className="font-medium">¿No sabés cómo se hace algo?</span>
          <span className="text-sm text-muted">Acá está explicado paso a paso.</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </NextLink>
    </div>
  );
}

async function Saludo() {
  const { supabase, email } = await requerirAdmin();
  const { data: claims } = await supabase.auth.getClaims();
  const { data: yo } = await supabase.from("staff").select("nombre").eq("user_id", claims?.claims.sub ?? "").maybeSingle();
  // crear-admin.mjs pone de nombre lo que va antes de la @: eso no es un nombre para saludar.
  const nombre = yo?.nombre && yo.nombre !== email?.split("@")[0] ? yo.nombre.split(" ")[0] : null;
  const hoy = fechaLarga.format(new Date());

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{nombre ? `¡Hola, ${nombre}!` : "¡Hola!"}</h1>
      <p className="text-sm text-muted">{hoy.charAt(0).toUpperCase() + hoy.slice(1)}</p>
    </div>
  );
}

async function Resumen() {
  const { supabase } = await requerirAdmin();
  const { desde, hasta } = rangoMes(mesElegido(undefined));

  const [productos, pedidos, pendientes, mes] = await Promise.all([
    supabase
      .from("productos")
      .select("id, nombre, precio, publicado, actualizado_en, imagenes:producto_imagenes(path, orden), variantes:producto_variantes(precio, activa)")
      .order("actualizado_en", { ascending: false })
      .limit(1000),
    supabase
      .from("pedidos")
      .select("id, numero, estado, nombre, total, creado_en, items:pedido_items(cantidad, combo_id, padre_id)")
      .in("estado", ["pendiente", "confirmado"])
      .order("creado_en", { ascending: false })
      .limit(6),
    supabase.from("pedidos").select("id", { count: "exact", head: true }).eq("estado", "pendiente"),
    supabase.rpc("finanzas_por_mes", { p_desde: desde, p_hasta: hasta }),
  ]);

  const lista = productos.data ?? [];
  const visibles = lista.filter((p) => p.publicado).length;
  const ocultos = lista.filter((p) => !p.publicado);
  const fila = mes.data?.[0];
  const ingresosMes = fila ? Number(fila.ventas) + Number(fila.otros_ingresos) : 0;
  const activos = pedidos.data ?? [];

  const cifras = [
    {
      titulo: "Pedidos sin responder",
      valor: String(pendientes.count ?? 0),
      detalle: "Respondeles por WhatsApp",
      href: "/admin/pedidos",
      destacada: (pendientes.count ?? 0) > 0,
    },
    {
      titulo: "Vendiste este mes",
      valor: formatearPrecio(ingresosMes),
      detalle: `${fila?.pedidos ?? 0} ${fila?.pedidos === 1 ? "pedido entregado" : "pedidos entregados"}`,
      href: "/admin/finanzas",
      destacada: false,
    },
    {
      titulo: "Productos en la tienda",
      valor: String(visibles),
      detalle: `${ocultos.length} ${ocultos.length === 1 ? "oculto" : "ocultos"}`,
      href: "/admin/productos?estado=visibles",
      destacada: false,
    },
  ];

  return (
    <>
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">
        {cifras.map((c) => (
          <li key={c.titulo}>
            <NextLink
              href={c.href}
              className={`flex h-full flex-col justify-between gap-1 rounded-tarjeta border p-3 transition-colors sm:p-5 ${
                c.destacada ? "border-transparent bg-encabezado text-encabezado-foreground" : "border-border bg-surface hover:border-muted"
              }`}
            >
              <span className={`text-xs leading-tight sm:text-sm ${c.destacada ? "text-white/80" : "text-muted"}`}>{c.titulo}</span>
              <span className="text-xl font-semibold tabular-nums tracking-tight sm:text-3xl">{c.valor}</span>
              <span className={`hidden text-xs sm:block ${c.destacada ? "text-white/70" : "text-muted"}`}>{c.detalle}</span>
            </NextLink>
          </li>
        ))}
      </ul>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-labelledby="pedidos-atender" className="flex min-w-0 flex-col gap-3">
          <Titulo id="pedidos-atender" href="/admin/pedidos" enlace="Ver todos">
            Pedidos para atender
          </Titulo>
          {activos.length ? (
            <ListaPedidos
              pedidos={activos.map((p) => ({
                id: p.id,
                numero: p.numero,
                fecha: fechaCorta.format(new Date(p.creado_en)),
                nombre: p.nombre,
                unidades: p.items.filter((i) => !(i.combo_id && !i.padre_id)).reduce((n, i) => n + i.cantidad, 0),
                total: Number(p.total),
                estado: p.estado as EstadoPedido,
              }))}
            />
          ) : (
            <div className="flex items-center gap-3 rounded-tarjeta border border-border bg-surface p-5 text-sm text-muted">
              <Receipt className="size-5 shrink-0" aria-hidden />
              No tenés pedidos para atender. Cuando alguien pida por la tienda, aparece acá.
            </div>
          )}
        </section>

        <section aria-labelledby="sin-terminar" className="flex flex-col gap-3">
          <Titulo
            id="sin-terminar"
            href="/admin/productos?estado=ocultos"
            enlace={ocultos.length ? `Ver los ${ocultos.length}` : undefined}
            ayuda={ocultos.length ? "Todavía no se ven en la tienda. Tocá uno para completarlo." : undefined}
          >
            Productos ocultos
          </Titulo>
          {ocultos.length ? (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-3">
              {ocultos.slice(0, 6).map((p) => {
                const imagen = [...p.imagenes].sort((a, b) => a.orden - b.orden)[0]?.path;
                const falta = queLeFalta({ nombre: p.nombre, precio: precioEfectivo(Number(p.precio), p.variantes), fotos: p.imagenes.length });
                return (
                  <li key={p.id}>
                    <NextLink href={`/admin/productos/${p.id}`} className="group block h-full overflow-hidden rounded-xl border border-border bg-surface">
                      <span className="relative block aspect-[9/16] bg-surface-secondary">
                        {imagen ? (
                          <Image src={urlPublica(imagen)} alt="" fill sizes="(max-width: 640px) 33vw, 7rem" className="object-cover" />
                        ) : (
                          <Picture className="absolute inset-0 m-auto size-6 text-muted" aria-label="Sin foto" />
                        )}
                      </span>
                      <span className="flex flex-col px-2 py-1.5 text-xs">
                        <span className="truncate font-medium group-hover:underline">{p.nombre === NOMBRE_BORRADOR ? "Sin nombre" : p.nombre}</span>
                        <span className="text-muted">{falta.length > 1 ? `Faltan ${falta.length} cosas` : falta.length ? `Falta ${falta[0]}` : "Listo para mostrar"}</span>
                      </span>
                    </NextLink>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-tarjeta border border-border bg-surface p-5 text-sm text-muted">Todos tus productos están en la tienda. ¡Bien!</p>
          )}
        </section>
      </div>
    </>
  );
}

function Titulo({ id, href, enlace, ayuda, children }: { id: string; href: string; enlace?: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold">
          {children}
        </h2>
        {enlace && (
          <NextLink href={href} className="-my-2 flex min-h-11 items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
            {enlace} <ChevronRight className="size-3.5" aria-hidden />
          </NextLink>
        )}
      </div>
      {ayuda && <p className="text-sm text-muted">{ayuda}</p>}
    </div>
  );
}

function EsqueletoResumen() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 rounded-tarjeta sm:h-28" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-tarjeta" />
    </div>
  );
}
