"use client";

import { AlertDialog, Button, toast } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cambiarEstado, type EstadoPedido } from "@/app/admin/(panel)/pedidos/acciones";
import { NOMBRE_ESTADO } from "./estado";

type Transicion = { a: EstadoPedido; etiqueta: string; variante: "primary" | "outline" | "danger-soft"; aviso?: string };

// Qué se puede hacer desde cada estado. Sin stock (todo es a pedido), sólo cancelar
// pide confirmación; igual se puede reabrir.
const CANCELAR = "Sale de «Para atender» y no cuenta en tus ventas. No se borra: lo podés volver a abrir.";
const TRANSICIONES: Record<EstadoPedido, Transicion[]> = {
  pendiente: [
    { a: "confirmado", etiqueta: "Confirmar pedido", variante: "primary" },
    { a: "cancelado", etiqueta: "Cancelar pedido", variante: "danger-soft", aviso: CANCELAR },
  ],
  confirmado: [
    { a: "entregado", etiqueta: "Ya lo entregué", variante: "primary" },
    { a: "pendiente", etiqueta: "Volver a pendiente", variante: "outline" },
    { a: "cancelado", etiqueta: "Cancelar pedido", variante: "danger-soft", aviso: CANCELAR },
  ],
  entregado: [{ a: "confirmado", etiqueta: "Todavía no lo entregué", variante: "outline" }],
  cancelado: [{ a: "pendiente", etiqueta: "Volver a abrirlo", variante: "primary" }],
};

export function AccionesPedido({ id, estado, numero }: { id: string; estado: EstadoPedido; numero: number }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [confirmando, setConfirmando] = useState<Transicion | null>(null);

  const ejecutar = (t: Transicion) =>
    iniciar(async () => {
      const r = await cambiarEstado(id, t.a);
      if (!r.ok) return void toast.danger(r.error);
      setConfirmando(null);
      toast(`Pedido #${numero}: ${NOMBRE_ESTADO[t.a].toLowerCase()}`);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap gap-2">
      {TRANSICIONES[estado].map((t) => (
        <Button key={t.a} variant={t.variante} isPending={pendiente && !confirmando} onPress={() => (t.aviso ? setConfirmando(t) : ejecutar(t))}>
          {t.etiqueta}
        </Button>
      ))}

      <AlertDialog.Backdrop isOpen={!!confirmando} onOpenChange={(abierto) => !abierto && setConfirmando(null)}>
        <AlertDialog.Container>
          <AlertDialog.Dialog>
            <AlertDialog.Header>
              <AlertDialog.Icon status={confirmando?.variante === "danger-soft" ? "danger" : "accent"} />
              <AlertDialog.Heading>
                ¿Cancelar el pedido #{numero}?
              </AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>{confirmando?.aviso}</AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="ghost" onPress={() => setConfirmando(null)}>
                Volver
              </Button>
              <Button
                variant={confirmando?.variante === "danger-soft" ? "danger" : "primary"}
                isPending={pendiente}
                onPress={() => confirmando && ejecutar(confirmando)}
              >
                {confirmando?.etiqueta}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </div>
  );
}
