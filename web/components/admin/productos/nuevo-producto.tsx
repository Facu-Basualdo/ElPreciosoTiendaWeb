"use client";

import { Plus } from "@gravity-ui/icons";
import { Button, toast } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { abrirBorrador } from "@/app/admin/(panel)/productos/acciones";

// Abre la edición de un producto nuevo: las imágenes necesitan el id para su path, así
// que la fila existe antes de cargar nada. Si quedó uno sin tocar, usa ese.
// `children`: otro contenido para el botón (los accesos del inicio).
export function BotonNuevoProducto({ className, children }: { className?: string; children?: React.ReactNode }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  return (
    <Button
      className={className}
      isPending={pendiente}
      onPress={() =>
        iniciar(async () => {
          const r = await abrirBorrador();
          if (r.ok) router.push(`/admin/productos/${r.datos.id}`);
          else toast.danger(r.error);
        })
      }
    >
      {children ?? (
        <>
          <Plus />
          Agregar producto
        </>
      )}
    </Button>
  );
}
