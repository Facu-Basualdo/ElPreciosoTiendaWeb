import Image from "next/image";
import { SITIO } from "@/lib/sitio";
import { Huella } from "./huella";

// La escarapela (public/marca/logo.svg, redibujada del logo de la marca) y al lado la
// palabra en mayúsculas muy pesadas con la primera "O" del segundo término como huella
// ("EL PRECI🐾SO"). La escarapela trae sus propios colores; la palabra va en
// currentColor: sobre las franjas oscuras basta con cambiar el color del texto. Todo se
// mide en em, así que el tamaño sale del text-* de className. Con `rubro`, arriba de la
// palabra va "Prendedores Patrios y Accesorios": se lee el nombre completo. "desde-sm" lo
// esconde en el celular, donde el encabezado no tiene lugar. Ver claude/web/tema-y-marca.md
export function Logo({ className, rubro }: { className?: string; rubro?: "siempre" | "desde-sm" }) {
  const nombre = SITIO.nombre.toUpperCase();
  const o = nombre.indexOf("O", nombre.indexOf(" ") + 1);

  return (
    <span
      role="img"
      aria-label={rubro ? SITIO.nombreCompleto : SITIO.nombre}
      className={`inline-flex items-center gap-[0.4em] whitespace-nowrap text-xl font-black uppercase leading-none tracking-[-0.03em] ${className ?? ""}`}
    >
      <Image src="/marca/logo.svg" alt="" width={56} height={56} sizes="56px" loading="eager" className="size-[2.4em] shrink-0" />
      <span className="inline-flex flex-col items-start gap-[0.3em]">
        {rubro && (
          <span
            className={`text-[0.55em] font-medium normal-case tracking-normal opacity-80 ${rubro === "desde-sm" ? "max-sm:hidden" : ""}`}
          >
            {SITIO.rubro}
          </span>
        )}
        <span className="inline-flex items-center">
          {o < 0 ? (
            nombre
          ) : (
            <>
              {nombre.slice(0, o)}
              <Huella className="mx-[0.04em] size-[0.86em] -translate-y-[0.02em]" />
              {nombre.slice(o + 1)}
            </>
          )}
        </span>
      </span>
    </span>
  );
}
