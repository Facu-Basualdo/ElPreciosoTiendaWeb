"use client";

import { Form, SearchField } from "@heroui/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

/** Búsqueda de un listado del panel: escribe `?q=` y vuelve a la página 1. */
export function Buscador({ etiqueta, ejemplo }: { etiqueta: string; ejemplo: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [, iniciar] = useTransition();

  const buscar = (valor: string) => {
    const p = new URLSearchParams(sp.toString());
    if (valor) p.set("q", valor);
    else p.delete("q");
    p.delete("pagina");
    iniciar(() => router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false }));
  };

  return (
    <Form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        buscar(q.trim());
      }}
    >
      <SearchField aria-label={etiqueta} value={q} onChange={setQ} onClear={() => buscar("")}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder={ejemplo} />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
    </Form>
  );
}
