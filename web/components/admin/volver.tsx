import { ArrowLeft } from "@gravity-ui/icons";
import NextLink from "next/link";

/** "← Ajustes" arriba del título. Alto de 44 px: se toca con el pulgar. */
export function Volver({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <NextLink href={href} className="-my-2 flex min-h-11 items-center gap-2 self-start text-sm font-medium text-muted hover:text-foreground">
      <ArrowLeft className="size-4" aria-hidden /> {children}
    </NextLink>
  );
}
