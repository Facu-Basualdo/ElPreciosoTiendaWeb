"use client";

import { Description, Disclosure, Form, Input, Label, ListBox, NumberField, Select, Switch, TextField, toast } from "@heroui/react";
import { useEffect, useState } from "react";
import { guardarDatos, guardarEtiquetas } from "@/app/admin/(panel)/productos/acciones";
import { enLista, NOMBRE_BORRADOR } from "@/lib/admin/completar";
import type { GrupoAdmin, ProductoAdmin } from "@/lib/admin/productos";
import { SITIO } from "@/lib/sitio";
import { Seccion } from "../seccion";
import { CamposCaracteristicas } from "./campos-caracteristicas";
import { useCategoriaProducto } from "./categoria-producto";
import { usePrecioEnVivo, useSeccionGuardable } from "./guardado";

const SIN_CATEGORIA = "sin-categoria";
const formatoPrecio = { style: "currency", currency: SITIO.moneda, maximumFractionDigits: 0 } as const;
const mismas = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();

export function FormularioDatos({
  producto,
  categorias,
  grupos,
  cantidadFotos,
  precioEnBases,
}: {
  producto: ProductoAdmin;
  categorias: { id: string; nombre: string }[];
  grupos: GrupoAdmin[];
  /** Para avisar qué falta antes de mostrarlo en la tienda. */
  cantidadFotos: number;
  /** Todas las bases que se ofrecen tienen precio propio: entonces el de arriba puede quedar en 0. */
  precioEnBases: boolean;
}) {
  const nombreInicial = producto.nombre === NOMBRE_BORRADOR ? "" : producto.nombre;
  const [nombre, setNombre] = useState(nombreInicial);
  const [precio, setPrecio] = useState(producto.precio);
  const [precioAnterior, setPrecioAnterior] = useState<number | null>(producto.precioAnterior);
  const [categoriaId, setCategoriaId] = useState<string | null>(producto.categoriaId);
  const { setCategoriaId: avisarCategoria } = useCategoriaProducto();
  const [etiquetas, setEtiquetas] = useState(producto.etiquetas);
  const { fijar: avisarPrecio, enBases } = usePrecioEnVivo();
  useEffect(() => avisarPrecio(Math.round(precio || 0)), [precio, avisarPrecio]);

  // Al completarse (nombre, foto y precio) se muestra solo en la tienda. Uno que ya estaba
  // completo y oculto lo ocultó ella: ése no se prende. Lo que toque en el interruptor manda.
  // `leido`: con cada guardado (acá o desde el listado) se vuelve a decidir con lo guardado.
  const estabaIncompleto = !nombreInicial || cantidadFotos === 0 || !(producto.precio > 0 || precioEnBases);
  const [leido, setLeido] = useState(producto.actualizadoEn);
  const [incompleto, setIncompleto] = useState(estabaIncompleto);
  const [elegido, setElegido] = useState<boolean | null>(null);
  if (leido !== producto.actualizadoEn) {
    setLeido(producto.actualizadoEn);
    setIncompleto(estabaIncompleto);
    setElegido(null);
  }
  const faltan = [
    !nombre.trim() && "el nombre",
    cantidadFotos === 0 && "una foto",
    !precio && !(enBases ?? precioEnBases) && "el precio",
  ].filter((x): x is string => !!x);
  const publicado = elegido ?? (producto.publicado || (incompleto && faltan.length === 0));

  // Contra las props (no contra el primer render): después de guardar, el refresh trae
  // los valores nuevos y la sección vuelve a quedar limpia aunque no se remonte.
  const etiquetasCambiaron = !mismas(etiquetas, producto.etiquetas);
  const sucio =
    nombre.trim() !== nombreInicial ||
    Math.round(precio || 0) !== producto.precio ||
    (precioAnterior ?? null) !== producto.precioAnterior ||
    categoriaId !== producto.categoriaId ||
    publicado !== producto.publicado ||
    etiquetasCambiaron;

  async function guardar() {
    if (!nombre.trim()) {
      toast.danger("Ponele un nombre al producto.");
      return false;
    }
    const r = await guardarDatos(producto.id, {
      nombre,
      precio: Math.round(precio || 0),
      precioAnterior: precioAnterior === null || Number.isNaN(precioAnterior) ? null : Math.round(precioAnterior),
      categoriaId,
      // La home de El Precioso muestra los más nuevos, no los destacados: se conserva el valor.
      destacado: producto.destacado,
      publicado,
      // El Precioso no maneja stock: todo es a pedido. Se conserva el valor de la base.
      aPedido: producto.aPedido,
    });
    if (!r.ok) {
      toast.danger(r.error);
      return false;
    }
    if (etiquetasCambiaron) {
      const e = await guardarEtiquetas(producto.id, etiquetas);
      if (!e.ok) {
        toast.danger(e.error);
        return false;
      }
    }
    return true;
  }
  useSeccionGuardable("datos", 1, sucio, guardar);

  // Lo que le falta no bloquea: sólo avisa.
  const listaFaltan = enLista(faltan);
  const estado = publicado
    ? `${producto.publicado ? "La gente lo ve en el catálogo." : "Al guardar, aparece en la tienda."}${listaFaltan && ` Le falta ${listaFaltan}.`}`
    : listaFaltan
      ? `Todavía no se ve en la tienda: le falta ${listaFaltan}. Al completarlo y guardar, aparece solo.`
      : "Oculto: sólo lo ves vos acá.";

  return (
    <Seccion id="datos" titulo="Nombre y precio">
      <Form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
        <TextField isRequired value={nombre} onChange={setNombre} maxLength={120} className="md:col-span-2">
          <Label>Nombre</Label>
          <Input placeholder="Por ejemplo: Escarapela con dije de sol" />
          {/* El slug lo arma el servidor con el nombre: ver claude/web/dashboard.md#slugs */}
          <Description>Es el que ve la gente en la tienda.</Description>
        </TextField>

        {/* En 0 se ve vacío: en el celular, escribir al lado de un "$ 0" daba "$ 05000". */}
        <NumberField value={precio || Number.NaN} onChange={(v) => setPrecio(v || 0)} minValue={0} formatOptions={formatoPrecio}>
          <Label>Precio</Label>
          <NumberField.Group>
            <NumberField.Input placeholder="Por ejemplo: 5000" />
          </NumberField.Group>
          <Description>En pesos, sin centavos. Si lo dejás vacío dice «Precio a consultar» y no se puede agregar al carrito.</Description>
        </NumberField>

        {/* Precio tachado: es una oferta, va con las promociones (SITIO.ventasAvanzadas). */}
        {SITIO.ventasAvanzadas && (
          <NumberField
            value={precioAnterior ?? Number.NaN}
            onChange={(v) => setPrecioAnterior(v === undefined || Number.isNaN(v) ? null : v)}
            minValue={0}
            formatOptions={formatoPrecio}
          >
            <Label>Precio anterior (opcional)</Label>
            <NumberField.Group>
              <NumberField.Input />
            </NumberField.Group>
            <Description>Si es mayor que el precio, se muestra tachado con el ahorro.</Description>
          </NumberField>
        )}

        {categorias.length > 0 && (
          <Select
            value={categoriaId ?? SIN_CATEGORIA}
            onChange={(v) => {
              const id = v === SIN_CATEGORIA || typeof v !== "string" ? null : v;
              setCategoriaId(id);
              avisarCategoria(id);
            }}
          >
            <Label>Categoría</Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={SIN_CATEGORIA} textValue="Sin categoría">
                  Sin categoría
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {categorias.map((c) => (
                  <ListBox.Item key={c.id} id={c.id} textValue={c.nombre}>
                    {c.nombre}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        )}

        {/* Opcional y plegado: abierto si el producto ya tiene alguna característica. */}
        <Disclosure defaultExpanded={producto.etiquetas.length > 0} className="rounded-xl border border-border md:col-span-2">
          <Disclosure.Heading>
            <Disclosure.Trigger className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium">
              <span>
                Fecha patria, tipo de cinta, dije, colores… <span className="font-normal text-muted">(opcional: ayudan a encontrarlo)</span>
              </span>
              <Disclosure.Indicator />
            </Disclosure.Trigger>
          </Disclosure.Heading>
          <Disclosure.Content>
            <Disclosure.Body className="px-4 pb-4">
              <CamposCaracteristicas grupos={grupos} seleccionadas={etiquetas} onChange={setEtiquetas} />
            </Disclosure.Body>
          </Disclosure.Content>
        </Disclosure>

        <div className="flex flex-col gap-2 rounded-xl bg-surface-secondary p-4 md:col-span-2">
          <Switch isSelected={publicado} onChange={setElegido}>
            <Switch.Content>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
              <Label className="font-medium">Mostrar en la tienda</Label>
            </Switch.Content>
          </Switch>
          <p className="text-sm text-muted">{estado}</p>
        </div>
      </Form>
    </Seccion>
  );
}
