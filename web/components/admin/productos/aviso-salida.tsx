"use client";

import { AlertDialog, Button } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useEffect, useImperativeHandle, useRef, useState, useTransition, type Ref } from "react";

type Salida = { href: string } | "atras";

/** Para irse sin preguntar, después de guardar. */
export type ControlSalida = { ir: (href: string) => void };

/**
 * Irse de la edición con cambios sin guardar: pregunta antes. Cubre cerrar la pestaña
 * (beforeunload), tocar un link y el "atrás" del celular, que es como más se sale.
 *
 * El "atrás" no se puede cancelar: al ensuciarse la página se suma al historial una
 * entrada igual a la actual (centinela). El primer "atrás" cae en la original, y ahí se
 * pregunta y se repone. Si ya no hay cambios, se sigue de largo solo.
 * Ver claude/web/dashboard.md#guardado-único
 */
export function AvisoSalida({
  ref,
  hayCambios,
  guardar,
  descartar,
}: {
  ref?: Ref<ControlSalida>;
  hayCambios: boolean;
  /** Devuelve si guardó todo. */
  guardar: () => Promise<boolean>;
  descartar: () => void;
}) {
  const router = useRouter();
  const [salida, setSalida] = useState<Salida | null>(null);
  const [pendiente, iniciar] = useTransition();
  const centinela = useRef(false);
  const saliendo = useRef(false);

  useEffect(() => {
    if (!hayCambios) return;
    saliendo.current = false;

    const alCerrar = (e: BeforeUnloadEvent) => {
      if (!saliendo.current) e.preventDefault();
    };
    // En captura y sobre window: antes que el onClick de los NextLink.
    const alTocar = (e: MouseEvent) => {
      if (saliendo.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || a.target === "_blank" || a.origin !== location.origin || a.pathname === location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setSalida({ href: a.pathname + a.search + a.hash });
    };
    window.addEventListener("beforeunload", alCerrar);
    window.addEventListener("click", alTocar, true);
    return () => {
      window.removeEventListener("beforeunload", alCerrar);
      window.removeEventListener("click", alTocar, true);
    };
  }, [hayCambios]);

  useEffect(() => {
    // Con el mismo state: es el del router de Next, que sin él recargaría la página.
    const ponerCentinela = () => window.history.pushState(window.history.state, "");
    if (hayCambios && !centinela.current) {
      ponerCentinela();
      centinela.current = true;
    }
    const alVolver = () => {
      if (!centinela.current) return;
      if (hayCambios) {
        ponerCentinela();
        // "Atrás" con la pregunta abierta la cierra, como en cualquier app.
        setSalida((s) => (s ? null : "atras"));
      } else {
        centinela.current = false;
        window.history.back();
      }
    };
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, [hayCambios]);

  function ir(href: string) {
    const conCentinela = centinela.current;
    saliendo.current = true;
    centinela.current = false;
    if (conCentinela) router.replace(href);
    else router.push(href);
  }
  useImperativeHandle(ref, () => ({ ir }));

  function salir() {
    if (!salida) return;
    setSalida(null);
    if (salida !== "atras") return ir(salida.href);
    saliendo.current = true;
    centinela.current = false;
    const aca = window.location.pathname;
    window.history.go(-2);
    // Se entró directo a esta página: no hay a dónde volver.
    setTimeout(() => {
      if (window.location.pathname === aca) router.push("/admin/productos");
    }, 400);
  }

  return (
    <AlertDialog.Backdrop isOpen={!!salida} onOpenChange={(abierto) => !abierto && setSalida(null)}>
      <AlertDialog.Container>
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Icon status="warning" />
            <AlertDialog.Heading>Todavía no guardaste los cambios</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>Si salís sin guardar, lo que cambiaste en este producto se pierde.</AlertDialog.Body>
          <AlertDialog.Footer className="flex-col-reverse gap-2 sm:flex-row">
            <Button variant="ghost" className="max-sm:w-full" onPress={() => setSalida(null)}>
              Seguir acá
            </Button>
            <Button
              variant="outline"
              className="max-sm:w-full"
              onPress={() => {
                descartar();
                salir();
              }}
            >
              Salir sin guardar
            </Button>
            <Button
              className="max-sm:w-full"
              isPending={pendiente}
              onPress={() =>
                iniciar(async () => {
                  if (await guardar()) salir();
                  else setSalida(null);
                })
              }
            >
              Guardar y salir
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}
