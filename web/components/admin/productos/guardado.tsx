"use client";

import { CircleCheck } from "@gravity-ui/icons";
import { Button, toast } from "@heroui/react";
import { useRouter } from "next/navigation";
import { createContext, Fragment, use, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AvisoSalida, type ControlSalida } from "./aviso-salida";

// Un solo "Guardar" para toda la edición de un producto. Cada sección (datos, bases,
// descripción) sigue con su propia Server Action, pero no tiene botón: se registra acá
// con useSeccionGuardable y avisa si tiene cambios. La barra de abajo guarda las que
// cambiaron, en orden, y frena en la primera que falla. Las fotos no pasan por acá: se
// guardan al subirlas. Ver claude/web/dashboard.md#guardado-único

type Guardar = () => Promise<boolean>;
type Contexto = {
  registrar: (id: string, orden: number, guardar: Guardar) => () => void;
  marcar: (id: string, sucio: boolean) => void;
};

const Guardado = createContext<Contexto | null>(null);

// El precio que se está escribiendo en "Nombre y precio", para que las bases muestren
// "vacío = $ X" con el valor de ahora y no con el último guardado. Contexto aparte: si
// fuera parte de Guardado, cada tecla re-registraría todas las secciones.
// `enBases` va al revés: las bases avisan si todas las que se ofrecen tienen precio propio
// (entonces el de arriba puede faltar). null = todavía no avisaron.
const PrecioEnVivo = createContext<{
  precio: number | null;
  fijar: (p: number) => void;
  enBases: boolean | null;
  fijarEnBases: (v: boolean) => void;
}>({ precio: null, fijar: () => {}, enBases: null, fijarEnBases: () => {} });

export const usePrecioEnVivo = () => use(PrecioEnVivo);

export function ProveedorGuardado({
  destino,
  avisar = true,
  children,
}: {
  /** A dónde va "Guardar cambios" cuando salió todo bien. */
  destino: string;
  /** Mostrar el aviso de guardado (no hace falta si `destino` ya lo dice). */
  avisar?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const secciones = useRef(new Map<string, { orden: number; guardar: Guardar }>());
  const [sucias, setSucias] = useState<ReadonlySet<string>>(new Set());
  const [pendiente, iniciar] = useTransition();
  const [precio, setPrecio] = useState<number | null>(null);
  const [enBases, setEnBases] = useState<boolean | null>(null);
  const precioEnVivo = useMemo(() => ({ precio, fijar: setPrecio, enBases, fijarEnBases: setEnBases }), [precio, enBases]);
  const salida = useRef<ControlSalida>(null);

  const registrar = useCallback((id: string, orden: number, guardar: Guardar) => {
    secciones.current.set(id, { orden, guardar });
    return () => void secciones.current.delete(id);
  }, []);
  const marcar = useCallback(
    (id: string, sucio: boolean) =>
      setSucias((s) => {
        if (s.has(id) === sucio) return s;
        const n = new Set(s);
        if (sucio) n.add(id);
        else n.delete(id);
        return n;
      }),
    [],
  );

  // Estable: si cambiara en cada render, los efectos de las secciones se re-ejecutarían
  // (marcar → render → valor nuevo → marcar…) y la página entra en un bucle.
  const valor = useMemo(() => ({ registrar, marcar }), [registrar, marcar]);

  const hayCambios = sucias.size > 0;
  // Next deja montada (oculta) la página de la que se sale, con su estado: para descartar
  // hay que remontar las secciones, o al volver al producto seguirían los cambios.
  const [version, setVersion] = useState(0);

  async function guardarTodo(conAviso = true): Promise<boolean> {
    const pendientes = [...secciones.current.entries()]
      .filter(([id]) => sucias.has(id))
      .sort(([, a], [, b]) => a.orden - b.orden);
    for (const [, s] of pendientes) if (!(await s.guardar())) return false;
    if (conAviso) toast.success("Listo, quedó guardado");
    router.refresh();
    return true;
  }

  // Sale por AvisoSalida, que sabe si hay que reemplazar la entrada que sumó al historial.
  const guardarYSalir = () =>
    iniciar(async () => {
      if (await guardarTodo(avisar)) salida.current?.ir(destino);
    });

  return (
    <Guardado value={valor}>
      <PrecioEnVivo value={precioEnVivo}>
        <Fragment key={version}>{children}</Fragment>
      </PrecioEnVivo>
      <AvisoSalida ref={salida} hayCambios={hayCambios} guardar={guardarTodo} descartar={() => setVersion((v) => v + 1)} />
      {/* Fija abajo: en el celular el botón queda siempre a mano del pulgar. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1800px] items-center justify-end gap-3 px-4 py-3 sm:px-6">
          <p aria-live="polite" className="flex items-center gap-2 text-sm text-muted">
            {hayCambios ? (
              <>
                <span aria-hidden className="size-2 rounded-full bg-dorado" />
                Tenés cambios sin guardar
              </>
            ) : (
              <>
                <CircleCheck aria-hidden className="size-4 text-celeste-oscuro" />
                Todo guardado
              </>
            )}
          </p>
          <Button isPending={pendiente} isDisabled={!hayCambios} onPress={guardarYSalir}>
            Guardar cambios
          </Button>
        </div>
      </div>
    </Guardado>
  );
}

/**
 * Registra una sección en el guardado único. `guardar` devuelve si salió bien (y ya
 * mostró su error si no). Devuelve `true` si hay proveedor: la sección esconde su botón.
 * Sin proveedor (otras pantallas que reusan el componente) no hace nada.
 */
export function useSeccionGuardable(id: string, orden: number, sucio: boolean, guardar: Guardar): boolean {
  const ctx = use(Guardado);
  const ultimo = useRef(guardar);
  useEffect(() => {
    ultimo.current = guardar;
  });
  useEffect(() => ctx?.registrar(id, orden, () => ultimo.current()), [ctx, id, orden]);
  useEffect(() => {
    ctx?.marcar(id, sucio);
  }, [ctx, id, sucio]);
  useEffect(() => () => ctx?.marcar(id, false), [ctx, id]);
  return ctx !== null;
}
