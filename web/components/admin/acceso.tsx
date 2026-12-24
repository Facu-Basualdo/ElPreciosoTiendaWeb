import type { House } from "@gravity-ui/icons";

/**
 * Contenido de los accesos grandes del inicio (ícono, qué hace y para qué sirve). Sirve
 * tanto adentro de un Button como de un link. Ver claude/web/dashboard.md#inicio
 */
export function Acceso({ icono: Icono, titulo, ayuda, principal = false }: { icono: typeof House; titulo: string; ayuda: string; principal?: boolean }) {
  return (
    <>
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${principal ? "bg-noche/10" : "bg-celeste/20 text-celeste-oscuro"}`}>
        <Icono className="m-0! size-5!" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-base font-semibold leading-tight">{titulo}</span>
        <span className={`text-sm font-normal leading-snug ${principal ? "text-noche/75" : "text-muted"}`}>{ayuda}</span>
      </span>
    </>
  );
}

/** Para el Button o el link que lo envuelve. */
export const CLASE_ACCESO = "flex h-auto min-h-[4.5rem] w-full items-center justify-start gap-3 whitespace-normal rounded-tarjeta p-3 text-left sm:p-4 md:h-auto";
