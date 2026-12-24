"use client";

import { ArrowLeft, ArrowRight, TrashBin } from "@gravity-ui/icons";
import { AlertDialog, Button, Chip, toast } from "@heroui/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Resultado } from "@/lib/admin/accion";
import { SITIO } from "@/lib/sitio";
import { urlPublica } from "@/lib/supabase/storage";
import { ComoFunciona } from "./como-funciona";
import { EditorFoto } from "./editor-foto";
import { Seccion } from "./seccion";
import { SubidaImagen, type ImagenSubida } from "./subida-imagen";

type Imagen = { id: string; path: string; alt: string; orden: number };

/**
 * Server Actions de la entidad (producto o combo), ya ligadas a su id con `.bind` en la
 * página: la galería no sabe de qué tabla son las imágenes.
 */
export type AccionesGaleria = {
  registrar: (imagen: { path: string; ancho: number; alto: number }) => Promise<Resultado<unknown>>;
  reordenar: (ids: string[]) => Promise<Resultado>;
  actualizarAlt: (id: string, alt: string) => Promise<Resultado>;
  borrar: (id: string) => Promise<Resultado>;
};

// La principal es la primera (menor `orden`). Reordenar manda la lista completa a
// reordenar_imagenes. Flechas en vez de drag and drop: accesible con teclado y en touch.
// El texto alternativo no se edita acá: al subir se guarda el nombre del producto, que
// es lo que necesita un lector de pantalla para una foto de catálogo.
export function GaleriaAdmin({
  carpeta,
  imagenes,
  acciones,
  compacta = false,
}: {
  carpeta: string;
  imagenes: Imagen[];
  acciones: AccionesGaleria;
  /** En una columna angosta (la edición de producto): menos fotos por fila. */
  compacta?: boolean;
}) {
  const router = useRouter();
  const [orden, setOrden] = useState(imagenes.map((i) => i.id));
  const [ordenPrevio, setOrdenPrevio] = useState(imagenes);
  const [, iniciar] = useTransition();

  // Si el servidor trae otra lista (subida o borrado), se resincroniza.
  if (ordenPrevio !== imagenes) {
    setOrdenPrevio(imagenes);
    setOrden(imagenes.map((i) => i.id));
  }
  const porId = new Map(imagenes.map((i) => [i.id, i]));

  const registrar = async (img: ImagenSubida) => {
    const r = await acciones.registrar(img);
    if (!r.ok) toast.danger(r.error);
    else router.refresh();
  };

  function mover(desde: number, hasta: number) {
    const nuevo = [...orden];
    const [id] = nuevo.splice(desde, 1);
    nuevo.splice(hasta, 0, id);
    setOrden(nuevo);
    iniciar(async () => {
      const r = await acciones.reordenar(nuevo);
      if (!r.ok) {
        toast.danger(r.error);
        setOrden(orden);
      } else router.refresh();
    });
  }

  return (
    <Seccion
      id="imagenes"
      titulo="Fotos"
      descripcion="La primera es la principal: la que se ve en el catálogo. Las fotos se guardan solas."
    >
      {/* Lo principal primero: sacar la foto con el celular y que quede sobre un fondo de la marca. */}
      <div className="flex flex-col gap-2">
        <EditorFoto carpeta={carpeta} onGuardada={registrar} destacado={orden.length === 0} />
        <p className="text-sm text-muted">Sacala con el celular: lo de atrás se borra solo y queda sobre un fondo de {SITIO.nombre}.</p>
      </div>
      {orden.length > 0 && (
        <ul className={`grid grid-cols-2 gap-4 sm:grid-cols-3 ${compacta ? "lg:grid-cols-2 2xl:grid-cols-3" : "lg:grid-cols-4 2xl:grid-cols-5"}`}>
          {orden.map((id, i) => {
            const img = porId.get(id);
            if (!img) return null;
            return (
              <li key={id} className="flex flex-col gap-2 rounded-xl border border-border p-2">
                <div className="relative aspect-[9/16] overflow-hidden rounded-lg bg-surface-secondary">
                  <Image src={urlPublica(img.path)} alt={img.alt} fill sizes="(max-width: 640px) 50vw, 20vw" className="object-cover" />
                  {i === 0 && (
                    <Chip size="sm" variant="primary" className="absolute left-2 top-2">
                      Principal
                    </Chip>
                  )}
                </div>
                {i > 0 && (
                  <Button size="sm" variant="outline" fullWidth onPress={() => mover(i, 0)}>
                    Usar como principal
                  </Button>
                )}
                <div className="mt-auto flex items-center">
                  <Button isIconOnly variant="ghost" aria-label="Mover antes" isDisabled={i === 0} onPress={() => mover(i, i - 1)}>
                    <ArrowLeft />
                  </Button>
                  <Button
                    isIconOnly
                    variant="ghost"
                    aria-label="Mover después"
                    isDisabled={i === orden.length - 1}
                    onPress={() => mover(i, i + 1)}
                  >
                    <ArrowRight />
                  </Button>
                  <BorrarImagen id={id} borrar={acciones.borrar} />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <SubidaImagen formato="producto" carpeta={carpeta} multiple onSubida={registrar} etiqueta="¿Ya tenés la foto lista? Tocá para elegirla" />
      <ComoFunciona tema="fotos" titulo="¿Cómo saco una buena foto?" />
    </Seccion>
  );
}

function BorrarImagen({ id, borrar }: { id: string; borrar: AccionesGaleria["borrar"] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, iniciar] = useTransition();
  return (
    <>
      <Button isIconOnly variant="ghost" aria-label="Borrar esta foto" className="ml-auto" onPress={() => setAbierto(true)}>
        <TrashBin />
      </Button>
      <AlertDialog.Backdrop isOpen={abierto} onOpenChange={setAbierto}>
        <AlertDialog.Container>
          <AlertDialog.Dialog>
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>¿Borrar esta foto?</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>Deja de verse en la tienda. No se puede deshacer.</AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="ghost" onPress={() => setAbierto(false)}>
                Cancelar
              </Button>
              <Button
                variant="danger"
                isPending={pendiente}
                onPress={() =>
                  iniciar(async () => {
                    const r = await borrar(id);
                    if (!r.ok) return void toast.danger(r.error);
                    setAbierto(false);
                    router.refresh();
                  })
                }
              >
                Borrar
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </>
  );
}
