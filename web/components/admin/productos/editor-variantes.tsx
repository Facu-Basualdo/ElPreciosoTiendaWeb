"use client";

import { Plus, Xmark } from "@gravity-ui/icons";
import {
  Alert,
  AlertDialog,
  Button,
  Label,
  ListBox,
  NumberField,
  Select,
  Switch,
  toast,
} from "@heroui/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { guardarVariantes, type FilaVariante } from "@/app/admin/(panel)/productos/acciones";
import { precioEfectivo } from "@/lib/admin/completar";
import type { EtiquetaAdmin, GrupoAdmin, VarianteAdmin } from "@/lib/admin/productos";
import { SITIO } from "@/lib/sitio";
import { ComoFunciona } from "../como-funciona";
import { Seccion } from "../seccion";
import { AvisoCategoria, useGruposPermitidos } from "./categoria-producto";
import { usePrecioEnVivo, useSeccionGuardable } from "./guardado";
import { SelectorEtiquetas } from "./selector-etiquetas";

// Reglas: claude/web/variantes-y-stock.md#dashboard
// - máximo 3 grupos y 100 combinaciones
// - sin grupos = variante única (el monitor sin opciones)
// - guardar manda TODAS las filas a guardar_variantes (un solo RPC)
// - si se pierden combinaciones con stock, se confirma antes
// - cada fila manda el stock que se leyó al abrir (stock_original): si se confirmó un
//   pedido en el medio, la base no lo pisa

const MAX_GRUPOS = 3;
const MAX_COMBINACIONES = 100;
const formatoPrecio = { style: "currency", currency: SITIO.moneda, maximumFractionDigits: 0 } as const;

type Valores = { sku: string; precio: number | null; stock: number; activa: boolean };
const VACIO: Valores = { sku: "", precio: null, stock: 0, activa: true };
const claveDe = (ids: string[]) => [...ids].sort().join("|");
// Sin SKU ni costo a la vista (El Precioso no los usa): el SKU que ya tenga una variante
// se reenvía tal cual y el costo no se manda, así guardar no borra ninguno de los dos.
const COLUMNAS = "grid grid-cols-[1.6fr_1fr_0.7fr_auto] gap-3";
// A pedido son tres columnas angostas: entran en el celular sin deslizar.
const COLUMNAS_A_PEDIDO = "grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-3";

export function EditorVariantes({
  productoId,
  precioBase,
  aPedido,
  grupos: todos,
  variantes,
}: {
  productoId: string;
  precioBase: number;
  /** A pedido: sin columna de stock (la base lo ignora y lo deja en 9999). */
  aPedido: boolean;
  grupos: GrupoAdmin[];
  variantes: VarianteAdmin[];
}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const { precio: precioEnVivo, fijarEnBases } = usePrecioEnVivo();
  const precioDeArriba = precioEnVivo ?? precioBase;
  const [grupos, setGrupos] = useState(todos.filter((g) => g.esVariante));

  // Con un solo grupo de variante (El Precioso: "Base") no hay nada que "agregar": el
  // selector aparece directo y no se puede quitar.
  const deVariante = todos.filter((g) => g.esVariante);
  const grupoUnico = deVariante.length === 1 ? deVariante[0] : null;

  // Valores elegidos por grupo, reconstruidos desde las variantes existentes.
  const [elegidos, setElegidos] = useState<Record<string, string[]>>(() => {
    const r: Record<string, string[]> = {};
    for (const g of deVariante) {
      const usados = g.etiquetas.filter((e) => variantes.some((v) => v.etiquetas.includes(e.id))).map((e) => e.id);
      if (usados.length) r[g.id] = usados;
    }
    if (grupoUnico && !(grupoUnico.id in r)) r[grupoUnico.id] = [];
    return r;
  });
  const [valores, setValores] = useState<Record<string, Valores>>(() =>
    Object.fromEntries(
      variantes.map((v) => [
        claveDe(v.etiquetas),
        { sku: v.sku ?? "", precio: v.precio, stock: v.stock, activa: v.activa },
      ]),
    ),
  );
  // Stock leído de la base por combinación existente. La página remonta el editor
  // (key con clave:stock) cuando el stock cambia, así que esto siempre es lo último leído.
  const stockLeido = useMemo(() => new Map(variantes.map((v) => [claveDe(v.etiquetas), v.stock])), [variantes]);
  const [stockMasivo, setStockMasivo] = useState(0);
  const [confirmar, setConfirmar] = useState<{ perdidas: string[] } | null>(null);

  const activos = grupos.filter((g) => g.id in elegidos).sort((a, b) => a.orden - b.orden);
  const etiquetaPorId = useMemo(() => new Map(grupos.flatMap((g) => g.etiquetas.map((e) => [e.id, e] as const))), [grupos]);

  // Producto cartesiano de los valores elegidos (en el orden del grupo).
  const combinaciones = useMemo(() => {
    const ejes = activos.map((g) => (elegidos[g.id] ?? []).filter(Boolean)).filter((v) => v.length);
    if (!ejes.length) return [[]] as string[][];
    return ejes.reduce<string[][]>((acc, eje) => acc.flatMap((c) => eje.map((v) => [...c, v])), [[]]);
  }, [activos, elegidos]);

  const demasiadas = combinaciones.length > MAX_COMBINACIONES;
  const nombreDe = (ids: string[]) => (ids.length ? ids.map((id) => etiquetaPorId.get(id)?.valor ?? "?").join(" / ") : "Variante única");
  const valoresDe = (ids: string[]) => valores[claveDe(ids)] ?? VACIO;
  const fijar = (ids: string[], cambio: Partial<Valores>) =>
    setValores((v) => ({ ...v, [claveDe(ids)]: { ...(v[claveDe(ids)] ?? VACIO), ...cambio } }));

  const filas: FilaVariante[] = combinaciones.map((ids) => {
    const v = valoresDe(ids);
    return {
      etiquetas: ids,
      sku: v.sku.trim() || null,
      precio: v.precio,
      stock: v.stock,
      stock_original: stockLeido.get(claveDe(ids)) ?? null,
      activa: v.activa,
    };
  });

  // Datos lo usa para saber si al producto le falta el precio.
  const todasConPrecio = precioEfectivo(0, filas) > 0;
  useEffect(() => fijarEnBases(todasConPrecio), [todasConPrecio, fijarEnBases]);

  // Cambios contra lo guardado (las props): qué combinaciones hay y su precio, stock y si se ofrecen.
  const huella = (xs: { clave: string; precio: number | null; stock: number; activa: boolean }[]) =>
    JSON.stringify(xs.map((x) => [x.clave, x.precio, aPedido ? 0 : x.stock, x.activa]).sort());
  const guardadas = variantes.length
    ? variantes.map((v) => ({ clave: claveDe(v.etiquetas), precio: v.precio, stock: v.stock, activa: v.activa }))
    : [{ clave: "", ...VACIO }];
  const sucio = !demasiadas && huella(filas.map((f) => ({ ...f, clave: claveDe(f.etiquetas) }))) !== huella(guardadas);

  /** Devuelve si guardó. Si se pierden combinaciones con stock, pide confirmación y devuelve false. */
  async function guardar(forzar = false): Promise<boolean> {
    if (demasiadas) return false;
    const actuales = new Set(combinaciones.map(claveDe));
    const perdidas = aPedido ? [] : variantes.filter((v) => !actuales.has(claveDe(v.etiquetas)) && v.stock > 0);
    if (perdidas.length && !forzar) {
      setConfirmar({ perdidas: perdidas.map((v) => `${nombreDe(v.etiquetas)} (${v.stock} u.)`) });
      return false;
    }
    const r = await guardarVariantes(productoId, filas);
    if (!r.ok) {
      toast.danger(r.error);
      return false;
    }
    setConfirmar(null);
    return true;
  }
  const conGuardadoUnico = useSeccionGuardable("bases", 2, sucio, () => guardar());
  // Sin guardado único (pantallas que no lo tienen), el botón propio de siempre.
  const guardarConBoton = (forzar = false) =>
    iniciar(async () => {
      if (await guardar(forzar)) {
        toast(aPedido ? "Bases guardadas" : "Variantes y stock guardados");
        router.refresh();
      }
    });
  const sinBases = combinaciones.length === 1 && combinaciones[0].length === 0;

  const permitidos = useGruposPermitidos();
  // Para agregar, sólo los grupos de variante de la categoría; los ya usados siguen arriba.
  const disponibles = grupos.filter((g) => !(g.id in elegidos) && (!permitidos || permitidos.has(g.id)));
  const agregarEtiqueta = (grupoId: string, e: EtiquetaAdmin) =>
    setGrupos((gs) => gs.map((g) => (g.id === grupoId ? { ...g, etiquetas: [...g.etiquetas, e] } : g)));

  return (
    <Seccion
      id="variantes"
      titulo={aPedido ? "Cómo se prende (opcional)" : "Variantes y stock"}
      descripcion={
        aPedido
          ? "Tocá las bases que ofrecés para este modelo: el cliente elige una. Si alguna cuesta distinto, escribile su precio; si no, vale el de arriba."
          : "Sin grupos, el producto tiene una variante única. Elegí talles, colores… y se genera una fila por combinación."
      }
      acciones={
        conGuardadoUnico ? undefined : (
          <Button isPending={pendiente} isDisabled={demasiadas} onPress={() => guardarConBoton()}>
            Guardar variantes
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        {!aPedido && <AvisoCategoria que="las opciones" />}
        {activos.map((g) => (
          <div key={g.id} className="flex items-start gap-2">
            <div className="flex-1">
              <SelectorEtiquetas
                grupo={g}
                seleccionadas={elegidos[g.id] ?? []}
                onChange={(ids) => setElegidos((e) => ({ ...e, [g.id]: ids }))}
                onEtiquetaCreada={agregarEtiqueta}
              />
            </div>
            {!grupoUnico && (
              <Button
                isIconOnly
                size="sm"
                variant="ghost"
                aria-label={`Quitar ${g.nombre}`}
                onPress={() => setElegidos((e) => Object.fromEntries(Object.entries(e).filter(([id]) => id !== g.id)))}
              >
                <Xmark />
              </Button>
            )}
          </div>
        ))}

        {activos.length < MAX_GRUPOS && disponibles.length > 0 && (
          <Select
            aria-label="Agregar grupo de variante"
            placeholder="Agregar talle, color, memoria…"
            value={null}
            onChange={(v) => typeof v === "string" && setElegidos((e) => ({ ...e, [v]: [] }))}
            className="sm:w-72"
          >
            <Label className="sr-only">Agregar grupo de variante</Label>
            <Select.Trigger>
              <Plus className="size-4" />
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {disponibles.map((g) => (
                  <ListBox.Item key={g.id} id={g.id} textValue={g.nombre}>
                    {g.nombre}
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        )}
      </div>

      {demasiadas ? (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>
              Son {combinaciones.length} combinaciones: el máximo es {MAX_COMBINACIONES}. Quitá valores o grupos.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : aPedido && sinBases ? null : (
        <>
          {!aPedido && combinaciones.length > 1 && (
            <div className="flex flex-wrap items-end gap-2">
              <NumberField value={stockMasivo} onChange={(v) => setStockMasivo(v ?? 0)} minValue={0} className="w-32">
                <Label className="text-xs">Stock para todas</Label>
                <NumberField.Group>
                  <NumberField.Input />
                </NumberField.Group>
              </NumberField>
              <Button
                variant="outline"
                size="sm"
                onPress={() => combinaciones.forEach((ids) => fijar(ids, { stock: stockMasivo }))}
              >
                Aplicar a todas
              </Button>
            </div>
          )}

          {/* Grilla y no Table: la Table de HeroUI es un grid de React Aria que captura
              flechas y espacio, y pelea con los campos editables de adentro. */}
          <div className="overflow-x-auto scrollbar-thin">
            <div role="list" className={`flex flex-col divide-y divide-separator rounded-xl border border-border ${aPedido ? "" : "min-w-[420px]"}`}>
              <div className={`${aPedido ? COLUMNAS_A_PEDIDO : COLUMNAS} bg-surface-secondary px-3 py-2 text-xs font-medium text-muted`}>
                <span>{activos.length === 1 ? activos[0].nombre : "Combinación"}</span>
                <span>Precio</span>
                {!aPedido && <span>Stock</span>}
                <span>{aPedido ? "Se ofrece" : "Activa"}</span>
              </div>
              {combinaciones.map((ids) => {
                const v = valoresDe(ids);
                const nombre = nombreDe(ids);
                return (
                  <div role="listitem" key={claveDe(ids) || "unica"} className={`${aPedido ? COLUMNAS_A_PEDIDO : COLUMNAS} items-center px-3 py-2`}>
                    <span className="text-sm font-medium">{nombre}</span>
                    <NumberField
                      aria-label={`Precio de ${nombre}`}
                      value={v.precio ?? Number.NaN}
                      onChange={(p) => fijar(ids, { precio: p === undefined || Number.isNaN(p) ? null : Math.round(p) })}
                      minValue={0}
                      formatOptions={formatoPrecio}
                    >
                      <NumberField.Group>
                        <NumberField.Input placeholder={new Intl.NumberFormat(SITIO.locale, formatoPrecio).format(precioDeArriba)} />
                      </NumberField.Group>
                    </NumberField>
                    {!aPedido && (
                      <NumberField
                        aria-label={`Stock de ${nombre}`}
                        value={v.stock}
                        onChange={(s) => fijar(ids, { stock: Math.max(0, Math.round(s ?? 0)) })}
                        minValue={0}
                      >
                        <NumberField.Group>
                          <NumberField.Input />
                        </NumberField.Group>
                      </NumberField>
                    )}
                    <Switch aria-label={aPedido ? `Se ofrece: ${nombre}` : `${nombre} activa`} isSelected={v.activa} onChange={(activa) => fijar(ids, { activa })}>
                      <Switch.Content>
                        <Switch.Control>
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch.Content>
                    </Switch>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
      {aPedido && <ComoFunciona tema="bases" titulo="¿Qué son las bases?" />}

      <AlertDialog.Backdrop isOpen={!!confirmar} onOpenChange={(abierto) => !abierto && setConfirmar(null)}>
        <AlertDialog.Container>
          <AlertDialog.Dialog>
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>Se borran combinaciones con stock</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body className="flex flex-col gap-2">
              <p>Al guardar se eliminan estas variantes y su stock:</p>
              <ul className="list-inside list-disc text-sm">
                {confirmar?.perdidas.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button variant="ghost" onPress={() => setConfirmar(null)}>
                Cancelar
              </Button>
              <Button variant="danger" isPending={pendiente} onPress={() => guardarConBoton(true)}>
                Guardar igual
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </Seccion>
  );
}
