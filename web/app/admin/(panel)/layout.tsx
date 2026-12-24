import { ArrowRightFromSquare, ArrowUpRightFromSquare } from "@gravity-ui/icons";
import { Button, Form, Skeleton } from "@heroui/react";
import type { Metadata } from "next";
import NextLink from "next/link";
import { cache, Suspense } from "react";
import { BarraInferior, NavegacionLateral } from "@/components/admin/navegacion-admin";
import { Logo } from "@/components/logo";
import { requerirAdmin } from "@/lib/auth";
import { cerrarSesion } from "../acciones";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel" },
  robots: { index: false, follow: false },
};

// El chequeo de admin lee cookies (API de runtime): con Cache Components tiene que
// estar dentro de un Suspense. El shell (barra y navegación) es estático.
export default function LayoutPanel({ children }: LayoutProps<"/admin">) {
  const avisoPedidos = (
    <Suspense fallback={null}>
      <PedidosPorAtender />
    </Suspense>
  );
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-40 bg-encabezado text-encabezado-foreground [--logo-contraste:var(--encabezado)]">
        <div className="mx-auto flex h-14 max-w-[1800px] items-center gap-3 px-3 sm:px-6">
          <NextLink href="/admin" className="flex items-center gap-3">
            <Logo className="max-sm:text-lg" />
            <span className="hidden rounded-md bg-white/10 px-2 py-0.5 text-xs font-medium sm:inline">Panel</span>
          </NextLink>
          <div className="ml-auto flex items-center gap-2">
            <NextLink
              href="/"
              target="_blank"
              className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-white/85 hover:text-white sm:px-3"
            >
              Ver tienda <ArrowUpRightFromSquare className="size-3.5" aria-hidden />
            </NextLink>
            <Suspense fallback={null}>
              <Usuario />
            </Suspense>
          </div>
        </div>
      </header>

      {/* pb: en el celular, que la barra de abajo no tape lo último. */}
      <div className="mx-auto flex w-full max-w-[1800px] flex-1 gap-6 px-3 pb-28 pt-5 sm:px-6 sm:pt-6 lg:pb-6">
        <NavegacionLateral avisoPedidos={avisoPedidos} />
        <main className="min-w-0 flex-1">
          <Suspense fallback={<Skeleton className="h-64 w-full rounded-tarjeta" />}>
            <Guardia>{children}</Guardia>
          </Suspense>
        </main>
      </div>
      <BarraInferior avisoPedidos={avisoPedidos} />
    </div>
  );
}

// UX: redirige a /admin/login si no hay sesión de admin. La seguridad real es RLS.
async function Guardia({ children }: { children: React.ReactNode }) {
  await requerirAdmin();
  return children;
}

// Va en los dos menús (lateral y de abajo): cache() para consultarlo una sola vez.
const contarPorAtender = cache(async () => {
  const { supabase } = await requerirAdmin();
  const { count } = await supabase.from("pedidos").select("id", { count: "exact", head: true }).eq("estado", "pendiente");
  return count ?? 0;
});

async function PedidosPorAtender() {
  const cantidad = await contarPorAtender();
  if (!cantidad) return null;
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-dorado px-1.5 text-xs font-semibold tabular-nums text-noche">
      {cantidad > 99 ? "99+" : cantidad}
      <span className="sr-only"> sin responder</span>
    </span>
  );
}

// En el celular "Salir" está en Ajustes: al lado de "Ver tienda" se tocaba sin querer.
async function Usuario() {
  const { email } = await requerirAdmin();
  return (
    <div className="hidden items-center gap-2 md:flex">
      <span className="max-w-48 truncate text-sm text-white/60">{email}</span>
      <Form action={cerrarSesion}>
        <Button type="submit" variant="ghost" className="text-encabezado-foreground">
          <ArrowRightFromSquare />
          Salir
        </Button>
      </Form>
    </div>
  );
}
