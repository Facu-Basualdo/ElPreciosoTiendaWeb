import { Chip } from "@heroui/react";
import type { EstadoPedido } from "@/app/admin/(panel)/pedidos/acciones";

export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  pendiente: "Pendiente",
  confirmado: "Confirmado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

/** Qué significa el estado y qué sigue, en el detalle del pedido. */
export const QUE_SIGUE: Record<EstadoPedido, string> = {
  pendiente: "Recién llegó. Respondele por WhatsApp para arreglar el pago y la entrega; cuando estén de acuerdo, tocá «Confirmar pedido».",
  confirmado: "Ya arreglaron: preparalo. Cuando se lo des o lo envíes, tocá «Ya lo entregué» y la venta se suma sola en «Ventas y gastos».",
  entregado: "¡Listo! Ya está sumado en «Ventas y gastos».",
  cancelado: "No cuenta en tus ventas. Si al final se hace, tocá «Volver a abrirlo».",
};

// Pendiente resalta en dorado (acción requerida), el resto gris.
export function ChipEstado({ estado }: { estado: EstadoPedido }) {
  return (
    <Chip size="sm" variant={estado === "pendiente" ? "primary" : "secondary"} className={estado === "cancelado" ? "line-through" : ""}>
      {NOMBRE_ESTADO[estado]}
    </Chip>
  );
}
