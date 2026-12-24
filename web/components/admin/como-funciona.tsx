import { CircleQuestion } from "@gravity-ui/icons";
import { Disclosure } from "@heroui/react";
import { AYUDA, type ClaveAyuda, type TemaAyuda } from "@/lib/admin/ayuda";

/** Los pasos de un tema, siempre a la vista (la página de ayuda los muestra así). */
export function PasosAyuda({ pasos }: { pasos: TemaAyuda["pasos"] }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 text-sm md:grid-cols-2">
      {pasos.map((p) => (
        <div key={p.titulo} className="flex flex-col gap-0.5">
          <dt className="font-semibold text-foreground">{p.titulo}</dt>
          <dd className="leading-relaxed text-muted">{p.texto}</dd>
        </div>
      ))}
    </dl>
  );
}

/** "¿Cómo funciona?" plegado: explica la pantalla en la misma pantalla. */
export function ComoFunciona({ tema, titulo = "¿Cómo funciona?" }: { tema: ClaveAyuda; titulo?: string }) {
  return (
    <Disclosure className="rounded-tarjeta border border-celeste/50 bg-celeste/10">
      <Disclosure.Heading>
        <Disclosure.Trigger className="flex min-h-11 w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium">
          <CircleQuestion className="size-5 shrink-0 text-celeste-oscuro" aria-hidden />
          <span className="flex-1">{titulo}</span>
          <Disclosure.Indicator />
        </Disclosure.Trigger>
      </Disclosure.Heading>
      <Disclosure.Content>
        <Disclosure.Body className="px-4 pb-4 pt-1">
          <PasosAyuda pasos={AYUDA[tema].pasos} />
        </Disclosure.Body>
      </Disclosure.Content>
    </Disclosure>
  );
}
