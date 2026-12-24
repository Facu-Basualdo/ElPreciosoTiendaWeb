"use client";

import {
  Button,
  Checkbox,
  CheckboxGroup,
  Description,
  Disclosure,
  Form,
  Input,
  Label,
  TextField,
  toast,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { crearGrupo, guardarGrupo } from "@/app/admin/(panel)/etiquetas/acciones";
import type { GrupoListado } from "@/lib/admin/etiquetas";
import { ICONOS_GRUPO, IconoGrupo } from "@/lib/iconos";
import { Seccion } from "../seccion";

type Grupo = Omit<GrupoListado, "etiquetas"> & { categoriaIds: string[] };
const SIN_ICONO = "sin-icono";

function Casilla({
  valor,
  onChange,
  titulo,
  ayuda,
  isDisabled,
}: {
  valor: boolean;
  onChange: (v: boolean) => void;
  titulo: string;
  ayuda: string;
  isDisabled?: boolean;
}) {
  return (
    <Checkbox isSelected={valor} onChange={onChange} isDisabled={isDisabled}>
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <span className="flex flex-col">
          <span className="text-sm font-medium">{titulo}</span>
          <span className="text-xs text-muted">{ayuda}</span>
        </span>
      </Checkbox.Content>
    </Checkbox>
  );
}

/** Alta (`grupo` null) y edición de un grupo. Ver claude/web/etiquetas.md#en-el-dashboard */
export function FormularioGrupo({
  grupo,
  enUso = false,
  categorias,
}: {
  grupo: Grupo | null;
  enUso?: boolean;
  categorias: { id: string; nombre: string; conElegidas: boolean }[];
}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [nombre, setNombre] = useState(grupo?.nombre ?? "");
  const [icono, setIcono] = useState<string | null>(grupo?.icono ?? null);
  const [visibleEnFiltros, setVisibleEnFiltros] = useState(grupo?.visibleEnFiltros ?? true);
  const [visibleEnFicha, setVisibleEnFicha] = useState(grupo?.visibleEnFicha ?? true);
  const [esVariante, setEsVariante] = useState(grupo?.esVariante ?? false);
  const [esMarca, setEsMarca] = useState(grupo?.esMarca ?? false);
  const [conColor, setConColor] = useState(grupo?.conColor ?? false);
  const [categoriaIds, setCategoriaIds] = useState(
    // Nueva: en todas las que ya eligen sus listas; si no, no aparecería al cargar sus productos.
    grupo?.categoriaIds ?? categorias.filter((c) => c.conElegidas).map((c) => c.id),
  );

  function guardar() {
    iniciar(async () => {
      const datos = { nombre, icono, visibleEnFiltros, visibleEnFicha, esVariante, esMarca, conColor, categoriaIds };
      if (grupo) {
        const r = await guardarGrupo(grupo.id, datos);
        if (!r.ok) return void toast.danger(r.error);
        toast("Lista guardada");
        router.refresh();
      } else {
        const r = await crearGrupo(datos);
        if (!r.ok) return void toast.danger(r.error);
        toast("Lista creada: ahora agregale las opciones");
        router.replace(`/admin/etiquetas/${r.datos.id}`);
      }
    });
  }

  return (
    <Seccion
      titulo={grupo ? "La lista" : "¿Qué lista querés armar?"}
      descripcion="Algo que tienen varios productos y que la gente puede elegir en la tienda: el dije, la fecha patria, el color…"
    >
      <Form
        className="grid gap-5 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        <TextField
          isRequired
          value={nombre}
          maxLength={40}
          onChange={setNombre}
          className="md:col-span-2"
        >
          <Label>Nombre</Label>
          <Input placeholder="Por ejemplo: Tipo de cinta" />
        </TextField>
        <Disclosure className="rounded-xl border border-border md:col-span-2">
          <Disclosure.Heading>
            <Disclosure.Trigger className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium">
              <span>
                Más opciones <span className="font-normal text-muted">(casi nunca hace falta tocarlas)</span>
              </span>
              <Disclosure.Indicator />
            </Disclosure.Trigger>
          </Disclosure.Heading>
          <Disclosure.Content>
            <Disclosure.Body className="grid gap-5 px-4 pb-4 pt-1 md:grid-cols-2">
        <div className="flex flex-col gap-2 md:col-span-2">
          <Label className="text-sm font-medium">Dibujito al lado del nombre</Label>
          <ToggleButtonGroup
            aria-label="Ícono"
            selectionMode="single"
            disallowEmptySelection
            isDetached
            selectedKeys={[icono ?? SIN_ICONO]}
            onSelectionChange={(claves) => {
              const [k] = [...claves];
              setIcono(k === SIN_ICONO || typeof k !== "string" ? null : k);
            }}
            className="flex flex-wrap gap-2"
          >
            <ToggleButton id={SIN_ICONO} aria-label="Sin ícono">
              Ninguno
            </ToggleButton>
            {Object.keys(ICONOS_GRUPO).map((nombreIcono) => (
              <ToggleButton key={nombreIcono} id={nombreIcono} isIconOnly aria-label={nombreIcono}>
                <IconoGrupo nombre={nombreIcono} className="size-4" />
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </div>

        <div className="flex flex-col gap-3 md:col-span-2 md:grid md:grid-cols-2">
          <Casilla valor={visibleEnFiltros} onChange={setVisibleEnFiltros} titulo="Se puede filtrar" ayuda="La gente la usa para buscar en la tienda." />
          <Casilla valor={visibleEnFicha} onChange={setVisibleEnFicha} titulo="Se ve en el producto" ayuda="Aparece en los datos de cada producto." />
          <Casilla
            valor={esVariante}
            onChange={setEsVariante}
            isDisabled={enUso || esMarca}
            titulo="Con precio propio"
            ayuda={enUso ? "No se puede cambiar: ya hay productos que la usan." : "Como la base: el cliente elige una y cada una puede tener su precio."}
          />
          <Casilla
            valor={esMarca}
            onChange={setEsMarca}
            isDisabled={esVariante}
            titulo="Es la marca"
            ayuda="Va primera de todas. Puede haber una sola."
          />
          <Casilla
            valor={conColor}
            onChange={setConColor}
            titulo="Son colores"
            ayuda={grupo?.conColor && !conColor ? "Al guardar se borran los colores ya cargados." : "Cada opción lleva un circulito de color."}
          />
        </div>

        {!esMarca && (
          <CheckboxGroup value={categoriaIds} onChange={setCategoriaIds} className="flex flex-col gap-2 md:col-span-2">
            <Label>En qué categorías se usa</Label>
            <Description>Al cargar un producto de estas categorías, aparece esta lista.</Description>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {categorias.map((c) => (
                <Checkbox key={c.id} value={c.id}>
                  <Checkbox.Content>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    {c.nombre}
                  </Checkbox.Content>
                </Checkbox>
              ))}
            </div>
          </CheckboxGroup>
        )}
            </Disclosure.Body>
          </Disclosure.Content>
        </Disclosure>

        <div className="flex justify-end md:col-span-2">
          <Button type="submit" isPending={pendiente} className="w-full sm:w-auto">
            {grupo ? "Guardar la lista" : "Crear la lista"}
          </Button>
        </div>
      </Form>
    </Seccion>
  );
}
