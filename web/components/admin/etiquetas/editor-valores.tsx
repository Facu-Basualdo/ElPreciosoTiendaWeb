"use client";

import { ArrowDown, ArrowUp, TrashBin } from "@gravity-ui/icons";
import { AlertDialog, Button, Form, Input, Label, ListBox, Select, TextField, toast } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  borrarEtiqueta,
  crearEtiquetaEnGrupo,
  fusionarEtiquetas,
  guardarEtiqueta,
  reordenarEtiquetas,
} from "@/app/admin/(panel)/etiquetas/acciones";
import type { EtiquetaConUso } from "@/lib/admin/etiquetas";
import { Seccion } from "../seccion";
import { SelectorColor } from "../selector-color";

/**
 * Las opciones de una lista. Si dos son lo mismo, se unen (desde Borrar).
 * Ver claude/web/etiquetas.md#en-el-dashboard
 */
export function EditorValores({ grupoId, conColor, etiquetas }: { grupoId: string; conColor: boolean; etiquetas: EtiquetaConUso[] }) {
  const router = useRouter();
  const [orden, setOrden] = useState(etiquetas.map((e) => e.id));
  const [previo, setPrevio] = useState(etiquetas);
  const [, iniciar] = useTransition();
  if (previo !== etiquetas) {
    setPrevio(etiquetas);
    setOrden(etiquetas.map((e) => e.id));
  }
  const porId = new Map(etiquetas.map((e) => [e.id, e]));

  function mover(n: number, d: number) {
    const nuevo = [...orden];
    [nuevo[n], nuevo[n + d]] = [nuevo[n + d], nuevo[n]];
    setOrden(nuevo);
    iniciar(async () => {
      const r = await reordenarEtiquetas(grupoId, nuevo);
      if (!r.ok) {
        toast.danger(r.error);
        setOrden(orden);
      } else router.refresh();
    });
  }

  return (
    <Seccion
      titulo="Opciones"
      descripcion="Para cambiar un nombre, escribí encima y tocá «Guardar». Las flechas cambian el orden en que las ve la gente."
    >
      {orden.length > 0 && (
        <ol className="flex flex-col divide-y divide-separator rounded-xl border border-border">
          {orden.map((id, n) => {
            const e = porId.get(id);
            if (!e) return null;
            return (
              <FilaValor
                key={`${e.id}-${e.valor}-${e.colorHex}`}
                etiqueta={e}
                conColor={conColor}
                otras={etiquetas.filter((x) => x.id !== e.id)}
                primero={n === 0}
                ultimo={n === orden.length - 1}
                mover={(d) => mover(n, d)}
              />
            );
          })}
        </ol>
      )}
      <NuevoValor grupoId={grupoId} conColor={conColor} />
    </Seccion>
  );
}

function FilaValor({
  etiqueta: e,
  conColor,
  otras,
  primero,
  ultimo,
  mover,
}: {
  etiqueta: EtiquetaConUso;
  conColor: boolean;
  otras: EtiquetaConUso[];
  primero: boolean;
  ultimo: boolean;
  mover: (d: number) => void;
}) {
  const router = useRouter();
  const [valor, setValor] = useState(e.valor);
  const [color, setColor] = useState(e.colorHex ?? "");
  const [pendiente, iniciar] = useTransition();
  const cambio = valor.trim() !== e.valor || (color || null) !== e.colorHex;

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3">
      <TextField aria-label={`Nombre de ${e.valor}`} value={valor} onChange={setValor} maxLength={60} className="basis-full sm:min-w-48 sm:flex-1 sm:basis-auto">
        <Input />
      </TextField>
      {conColor && <SelectorColor valor={color || null} onChange={(c) => setColor(c ?? "")} etiqueta={`Color de ${e.valor}`} />}
      <span className="min-w-28 flex-1 text-sm text-muted sm:w-36 sm:flex-none">{enUso(e)}</span>
      {cambio && (
        <Button
          size="sm"
          isPending={pendiente}
          onPress={() =>
            iniciar(async () => {
              const r = await guardarEtiqueta(e.id, valor, color || null);
              if (!r.ok) return void toast.danger(r.error);
              toast("Guardado");
              router.refresh();
            })
          }
        >
          Guardar
        </Button>
      )}
      <div className="ml-auto flex">
        <Button isIconOnly variant="ghost" aria-label={`Subir ${e.valor}`} isDisabled={primero} onPress={() => mover(-1)}>
          <ArrowUp />
        </Button>
        <Button isIconOnly variant="ghost" aria-label={`Bajar ${e.valor}`} isDisabled={ultimo} onPress={() => mover(1)}>
          <ArrowDown />
        </Button>
        <Borrar etiqueta={e} otras={otras} />
      </div>
    </li>
  );
}

const enUso = (e: EtiquetaConUso) => (e.usos ? `En ${e.usos} ${e.usos === 1 ? "producto" : "productos"}` : "Sin usar");

/** Para una opción repetida ("Imán" e "Iman"): sus productos pasan a la otra. */
function Unir({ etiqueta: e, otras, cerrar }: { etiqueta: EtiquetaConUso; otras: EtiquetaConUso[]; cerrar: () => void }) {
  const router = useRouter();
  const [destino, setDestino] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const nombreDestino = otras.find((o) => o.id === destino)?.valor;
  return (
      <AlertDialog.Backdrop isOpen onOpenChange={(abierto) => !abierto && cerrar()}>
        <AlertDialog.Container>
          <AlertDialog.Dialog>
            <AlertDialog.Header>
              <AlertDialog.Icon status="accent" />
              <AlertDialog.Heading>Unir «{e.valor}» con otra</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="flex flex-col gap-4">
              <p>
                Los productos que tienen «{e.valor}» pasan a tener la que elijas, y «{e.valor}» se borra. No se puede
                deshacer.
              </p>
              <Select value={destino} onChange={(v) => setDestino(typeof v === "string" ? v : null)} placeholder="Elegí una">
                <Label>¿Con cuál?</Label>
                <Select.Trigger>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox>
                    {otras.map((o) => (
                      <ListBox.Item key={o.id} id={o.id} textValue={o.valor}>
                        {o.valor}
                        <ListBox.ItemIndicator />
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="ghost" onPress={cerrar}>
                Cancelar
              </Button>
              <Button
                isDisabled={!destino}
                isPending={pendiente}
                onPress={() =>
                  destino &&
                  iniciar(async () => {
                    const r = await fusionarEtiquetas(e.id, destino);
                    if (!r.ok) return void toast.danger(r.error);
                    toast(`Listo: ahora es todo «${nombreDestino}»`);
                    cerrar();
                    router.refresh();
                  })
                }
              >
                Unir
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
  );
}

function Borrar({ etiqueta: e, otras }: { etiqueta: EtiquetaConUso; otras: EtiquetaConUso[] }) {
  const router = useRouter();
  const [uniendo, setUniendo] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [pendiente, iniciar] = useTransition();
  return (
    <>
      <Button isIconOnly variant="ghost" aria-label={`Borrar ${e.valor}`} onPress={() => setAbierto(true)}>
        <TrashBin />
      </Button>
      <AlertDialog.Backdrop isOpen={abierto} onOpenChange={setAbierto}>
        <AlertDialog.Container>
          <AlertDialog.Dialog>
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>¿Borrar «{e.valor}»?</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="flex flex-col gap-3">
              <p>
                {e.usos
                  ? `La ${e.usos === 1 ? "tiene 1 producto" : `tienen ${e.usos} productos`}: se les saca. Si es una base que algún producto ofrece, primero hay que dejar de ofrecerla ahí.`
                  : "No la usa ningún producto."}
              </p>
              {e.usos > 0 && otras.length > 0 && (
                <>
                  <p>¿Está repetida con otro nombre? Mejor unilas: los productos no pierden el dato.</p>
                  <Button
                    variant="outline"
                    className="self-start"
                    onPress={() => {
                      setAbierto(false);
                      setUniendo(true);
                    }}
                  >
                    Unir con otra
                  </Button>
                </>
              )}
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="ghost" onPress={() => setAbierto(false)}>
                Cancelar
              </Button>
              <Button
                variant="danger"
                isPending={pendiente}
                onPress={() =>
                  iniciar(async () => {
                    const r = await borrarEtiqueta(e.id);
                    if (!r.ok) return void toast.danger(r.error);
                    toast("Opción borrada");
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
      {uniendo && <Unir etiqueta={e} otras={otras} cerrar={() => setUniendo(false)} />}
    </>
  );
}

function NuevoValor({ grupoId, conColor }: { grupoId: string; conColor: boolean }) {
  const router = useRouter();
  const [valor, setValor] = useState("");
  const [color, setColor] = useState("");
  const [pendiente, iniciar] = useTransition();
  return (
    <Form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        iniciar(async () => {
          const r = await crearEtiquetaEnGrupo(grupoId, valor, color || null);
          if (!r.ok) return void toast.danger(r.error);
          setValor("");
          setColor("");
          router.refresh();
        });
      }}
    >
      <TextField isRequired value={valor} onChange={setValor} maxLength={60} className="min-w-48 flex-1">
        <Label>Agregar una opción</Label>
        <Input placeholder="Escribila acá" />
      </TextField>
      {conColor && <SelectorColor valor={color || null} onChange={(c) => setColor(c ?? "")} etiqueta="Color de la opción nueva" />}
      <Button type="submit" variant="outline" isPending={pendiente}>
        Agregar
      </Button>
    </Form>
  );
}
