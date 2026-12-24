"use client";

import { Button, Form, Input, Label, Switch, TextField, toast } from "@heroui/react";
import { parseDate, type CalendarDate } from "@internationalized/date";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { guardarBanner } from "@/app/admin/(panel)/banners/acciones";
import { DiapositivaBanner } from "@/components/tienda/diapositiva-banner";
import { urlPublica } from "@/lib/supabase/storage";
import { Seccion } from "../seccion";
import { SelectorFecha } from "../selector-fecha";
import { SubidaImagen } from "../subida-imagen";
import { DestinoBanner, type CategoriaDestino } from "./destino-banner";

export type BannerAdmin = {
  id: string;
  titulo: string | null;
  subtitulo: string | null;
  textoBoton: string | null;
  enlace: string | null;
  imagenPath: string;
  imagenMobilePath: string | null;
  textoClaro: boolean;
  activo: boolean;
  desde: string | null;
  hasta: string | null;
};

function Interruptor({ valor, onChange, titulo, ayuda }: { valor: boolean; onChange: (v: boolean) => void; titulo: string; ayuda: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Switch isSelected={valor} onChange={onChange}>
        <Switch.Content>
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Label>{titulo}</Label>
        </Switch.Content>
      </Switch>
      <p className="text-sm text-muted">{ayuda}</p>
    </div>
  );
}

/**
 * Alta (`nuevo`, con un id que ya generó la página) y edición. Las imágenes suben a
 * `banners/{id}/` al elegirlas; el banner se guarda recién con "Guardar". Ver claude/web/banners.md
 */
export function FormularioBanner({
  banner,
  nuevo,
  categorias,
}: {
  banner: BannerAdmin;
  nuevo: boolean;
  categorias: CategoriaDestino[];
}) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [imagenPath, setImagenPath] = useState(banner.imagenPath);
  const [imagenMobilePath, setImagenMobilePath] = useState(banner.imagenMobilePath);
  const [titulo, setTitulo] = useState(banner.titulo ?? "");
  const [subtitulo, setSubtitulo] = useState(banner.subtitulo ?? "");
  const [textoBoton, setTextoBoton] = useState(banner.textoBoton ?? "");
  const [enlace, setEnlace] = useState(banner.enlace ?? "");
  const [textoClaro, setTextoClaro] = useState(banner.textoClaro);
  const [activo, setActivo] = useState(banner.activo);
  const [desde, setDesde] = useState<CalendarDate | null>(banner.desde ? parseDate(banner.desde) : null);
  const [hasta, setHasta] = useState<CalendarDate | null>(banner.hasta ? parseDate(banner.hasta) : null);

  const vista = {
    id: banner.id,
    titulo: titulo.trim() || null,
    subtitulo: subtitulo.trim() || null,
    textoBoton: textoBoton.trim() || null,
    enlace: enlace.trim() || null,
    imagenPath,
    imagenMobilePath,
    textoClaro,
  };

  function guardar() {
    iniciar(async () => {
      const r = await guardarBanner(banner.id, nuevo, {
        imagenPath,
        imagenMobilePath,
        titulo,
        subtitulo,
        // Sin destino no hay botón: no se guarda un texto que no se va a ver.
        textoBoton: enlace.trim() ? textoBoton : "",
        enlace,
        textoClaro,
        activo,
        desde: desde?.toString() ?? null,
        hasta: hasta?.toString() ?? null,
      });
      if (!r.ok) return void toast.danger(r.error);
      toast.success(nuevo ? "Cartel creado" : "Cartel guardado");
      if (nuevo) router.replace(`/admin/banners/${banner.id}`);
      else router.refresh();
    });
  }

  return (
    <Form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      <Seccion titulo="1. La imagen" descripcion="Mejor una sin letras: el título y el botón se escriben abajo y se leen bien en cualquier pantalla.">
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="flex flex-col gap-3">
            <Label className="text-sm font-medium">Acostada, para la computadora (hace falta)</Label>
            {imagenPath && (
              <div className="relative aspect-[3/1] overflow-hidden rounded-xl bg-surface-secondary">
                <Image src={urlPublica(imagenPath)} alt="" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              </div>
            )}
            <SubidaImagen
              formato="bannerDesktop"
              carpeta={`banners/${banner.id}`}
              etiqueta={imagenPath ? "Cambiar esta imagen" : "Tocá para elegir la imagen"}
              onSubida={(img) => setImagenPath(img.path)}
            />
          </div>
          <div className="flex flex-col gap-3">
            <Label className="text-sm font-medium">Parada, para el celular (si querés)</Label>
            {imagenMobilePath && (
              <div className="relative mx-auto aspect-[4/5] w-full max-w-56 overflow-hidden rounded-xl bg-surface-secondary">
                <Image src={urlPublica(imagenMobilePath)} alt="" fill sizes="224px" className="object-cover" />
              </div>
            )}
            <SubidaImagen
              formato="bannerMobile"
              carpeta={`banners/${banner.id}`}
              etiqueta={imagenMobilePath ? "Cambiar esta imagen" : "Tocá para elegir la imagen"}
              onSubida={(img) => setImagenMobilePath(img.path)}
            />
            {imagenMobilePath ? (
              <Button variant="ghost" onPress={() => setImagenMobilePath(null)} className="self-start">
                Sacarla y usar la acostada
              </Button>
            ) : (
              <p className="text-xs text-muted">Si no la subís, el celular muestra el medio de la acostada.</p>
            )}
          </div>
        </div>
      </Seccion>

      <Seccion titulo="2. El texto y el botón" descripcion="Nada de esto es obligatorio: el cartel puede ser sólo la imagen.">
        <div className="grid gap-5 md:grid-cols-2">
          <TextField value={titulo} onChange={setTitulo} maxLength={60}>
            <Label>Título</Label>
            <Input placeholder="Se viene el 25 de Mayo" />
          </TextField>
          <TextField value={subtitulo} onChange={setSubtitulo} maxLength={120}>
            <Label>Texto más chico</Label>
            <Input placeholder="Pedí tu escarapela con tiempo" />
          </TextField>
          <DestinoBanner enlace={enlace} onChange={setEnlace} categorias={categorias} />
          {enlace ? (
            <TextField value={textoBoton} onChange={setTextoBoton} maxLength={30}>
              <Label>Qué dice el botón</Label>
              <Input placeholder="Ver escarapelas" />
            </TextField>
          ) : (
            <div />
          )}
          <Interruptor
            valor={textoClaro}
            onChange={setTextoClaro}
            titulo="Letras blancas"
            ayuda="Si la imagen es oscura. Abajo ves cómo queda."
          />
        </div>
      </Seccion>

      <Seccion titulo="3. Cuándo se ve" descripcion="Con fechas, aparece y desaparece solo.">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <Interruptor valor={activo} onChange={setActivo} titulo="Mostrar en la portada" ayuda="Apagado no se ve, aunque sea la fecha." />
          </div>
          <SelectorFecha etiqueta="Desde" valor={desde} onChange={setDesde} ayuda="Si lo dejás vacío, se ve desde ahora." />
          <SelectorFecha etiqueta="Hasta (ese día todavía se ve)" valor={hasta} onChange={setHasta} ayuda="Si lo dejás vacío, queda hasta que lo saques." />
        </div>
      </Seccion>

      {imagenPath && (
        <Seccion titulo="Así queda" descripcion="Como lo va a ver la gente en la portada.">
          <div className="grid items-start gap-6 lg:grid-cols-[3fr_1fr]">
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted">En la computadora</p>
              <div className="pointer-events-none overflow-hidden rounded-tarjeta">
                <DiapositivaBanner banner={vista} variante="desktop" sizes="60vw" />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted">En el celular</p>
              <div className="pointer-events-none mx-auto w-full max-w-64 overflow-hidden rounded-tarjeta">
                <DiapositivaBanner banner={vista} variante="mobile" sizes="256px" />
              </div>
            </div>
          </div>
        </Seccion>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {!imagenPath && <p className="text-sm text-muted">Primero elegí la imagen acostada.</p>}
        <Button type="submit" isPending={pendiente} isDisabled={!imagenPath} className="w-full sm:w-auto">
          {nuevo ? "Crear cartel" : "Guardar cambios"}
        </Button>
      </div>
    </Form>
  );
}
