import { AYUDA, type ClaveAyuda } from "@/lib/admin/ayuda";
import { ComoFunciona } from "./como-funciona";
import { Volver } from "./volver";

/**
 * Lo de arriba de cada pantalla del panel: volver, título, para qué sirve, los botones y
 * "¿Cómo funciona?". Con `tema`, el título y la descripción salen de la ayuda.
 */
export function EncabezadoPagina({
  tema,
  titulo,
  descripcion,
  volver,
  acciones,
}: {
  tema?: ClaveAyuda;
  titulo?: string;
  descripcion?: string;
  volver?: { href: string; texto: string };
  acciones?: React.ReactNode;
}) {
  const ayuda = tema && AYUDA[tema];
  const texto = descripcion ?? ayuda?.para;
  return (
    <div className="flex flex-col gap-4">
      {volver && <Volver href={volver.href}>{volver.texto}</Volver>}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight">{titulo ?? ayuda?.titulo}</h1>
          {texto && <p className="mt-1 text-sm text-muted sm:text-base">{texto}</p>}
        </div>
        {acciones}
      </div>
      {tema && <ComoFunciona tema={tema} />}
    </div>
  );
}
