"use client";

import { ArrowRotateRight } from "@gravity-ui/icons";
import { Button, toast } from "@heroui/react";
import { useTransition } from "react";
import { refrescarTienda } from "@/app/admin/acciones";

export function BotonRefrescar() {
  const [pendiente, iniciar] = useTransition();
  return (
    <Button
      variant="outline"
      isPending={pendiente}
      onPress={() =>
        iniciar(async () => {
          const r = await refrescarTienda();
          if (r.ok) toast("Listo: la tienda ya muestra tus últimos cambios");
          else toast.danger(r.error);
        })
      }
    >
      <ArrowRotateRight />
      Actualizar la tienda
    </Button>
  );
}
