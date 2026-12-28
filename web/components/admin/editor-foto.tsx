"use client";

import { ArrowRotateLeft, ArrowUpRightFromSquare, Camera, Picture, Scissors } from "@gravity-ui/icons";
import { Button, Disclosure, Label, Modal, ProgressBar, Slider, Switch, toast, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import Image from "next/image";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { FileTrigger } from "react-aria-components";
import {
  aplicarAjustes,
  cargarImagenUrl,
  dibujar,
  exportar,
  FONDOS,
  LIENZO,
  pasarAFondo,
  prepararFoto,
  quitarFondo,
  recortarTransparencia,
  REFUERZO_INICIAL,
  reforzarRecorte,
  SIN_AJUSTES,
  transformacionInicial,
  yaRecortada,
  type Ajustes,
  type FondoCargado,
  type Transformacion,
} from "@/lib/admin/editor-foto";
import { cargarImagen, FOTOS_ACEPTADAS } from "@/lib/admin/imagenes";
import { subirWebp } from "@/lib/admin/subir-imagen";
import { SITIO } from "@/lib/sitio";
import type { ImagenSubida } from "./subida-imagen";

/** Recorta mejor que el editor; su API es paga, así que se usa a mano. Ver la nota. */
const URL_PHOTOROOM = "https://www.photoroom.com/es/tools/background-remover";

// Se recuerda el último fondo elegido: lo normal es cargar varias fotos seguidas iguales.
const CLAVE_FONDO = "el-precioso:fondo-foto";
function fondoRecordado(): string {
  try {
    const id = localStorage.getItem(CLAVE_FONDO);
    if (FONDOS.some((f) => f.id === id)) return id!;
  } catch {
    // Sin localStorage (modo privado): el de siempre.
  }
  return FONDOS[0].id;
}

/** Un recorte que hay que agrandar más que esto para llenar el fondo se ve borroso. */
const AGRANDADO_MAXIMO = 1.6;

/**
 * Foto del celular → sin fondo → sobre un fondo de la marca, como las del catálogo.
 * Guarda un WebP 1080×1920 en la galería del producto. Ver claude/web/editor-de-fotos.md
 */
export function EditorFoto({
  carpeta,
  onGuardada,
  destacado = false,
}: {
  carpeta: string;
  onGuardada: (imagen: ImagenSubida) => Promise<void>;
  /** Botón principal (dorado y ancho): cuando el producto todavía no tiene fotos. */
  destacado?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button variant={destacado ? "primary" : "outline"} size={destacado ? "lg" : "md"} fullWidth={destacado} onPress={() => setAbierto(true)}>
        <Picture />
        Foto con fondo de {SITIO.nombre}
      </Button>
      {abierto && <Dialogo carpeta={carpeta} onGuardada={onGuardada} onCerrar={() => setAbierto(false)} />}
    </>
  );
}

/**
 * `refuerzo`: con el que arranca esta foto (nada si se recortó por color: ya sale justo).
 * `conFondo`: null si la foto ya vino recortada (no hay fondo al que volver).
 */
type Bases =
  | { sinFondo: HTMLCanvasElement | null; conFondo: HTMLCanvasElement; refuerzo: number }
  | { sinFondo: HTMLCanvasElement; conFondo: null; refuerzo: number };

function Dialogo({
  carpeta,
  onGuardada,
  onCerrar,
}: {
  carpeta: string;
  onGuardada: (imagen: ImagenSubida) => Promise<void>;
  onCerrar: () => void;
}) {
  const [fondoId, setFondoId] = useState(fondoRecordado);
  const [imagenes, setImagenes] = useState<Record<string, HTMLImageElement>>({});
  const [procesando, setProcesando] = useState(false);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [bases, setBases] = useState<Bases | null>(null);
  const [usarSinFondo, setUsarSinFondo] = useState(true);
  const [ajustes, setAjustes] = useState<Ajustes>(SIN_AJUSTES);
  const [refuerzo, setRefuerzo] = useState(REFUERZO_INICIAL);
  const [t, setT] = useState<Transformacion | null>(null);
  const [sombra, setSombra] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    // Todos de entrada: así cambiar de fondo es instantáneo.
    for (const f of FONDOS) {
      cargarImagenUrl(f.archivo).then(
        (img) => setImagenes((i) => ({ ...i, [f.id]: img })),
        () => toast.danger(`No se pudo cargar el fondo «${f.nombre}».`),
      );
    }
  }, []);
  const fondo = FONDOS.find((f) => f.id === fondoId) ?? FONDOS[0];
  const imagenFondo = imagenes[fondo.id];
  const fondoCargado = useMemo(() => (imagenFondo ? { fondo, imagen: imagenFondo } : null), [fondo, imagenFondo]);

  const base = bases ? ((usarSinFondo ? bases.sinFondo : null) ?? bases.conFondo ?? bases.sinFondo) : null;
  const sinFondo = !!base && base === bases?.sinFondo;
  // Refuerzo y ajustes recorren cada píxel: se calculan con el valor diferido para no trabar el slider.
  const ajustesDiferidos = useDeferredValue(ajustes);
  const refuerzoDiferido = useDeferredValue(refuerzo);
  const reforzada = useMemo(() => (base && sinFondo ? reforzarRecorte(base, refuerzoDiferido) : base), [base, sinFondo, refuerzoDiferido]);
  const objeto = useMemo(() => (reforzada ? aplicarAjustes(reforzada, ajustesDiferidos) : null), [reforzada, ajustesDiferidos]);
  // El slider de tamaño es relativo a "entra justo en la zona libre" (100%).
  const escalaBase = useMemo(() => (base ? transformacionInicial(base, fondo).escala : 1), [base, fondo]);

  function elegirFondo(id: string) {
    const nuevo = FONDOS.find((f) => f.id === id);
    if (!nuevo || nuevo === fondo) return;
    if (base && t) setT(pasarAFondo(t, base, fondo, nuevo));
    setFondoId(nuevo.id);
    try {
      localStorage.setItem(CLAVE_FONDO, nuevo.id);
    } catch {
      // Sin localStorage no se recuerda, nada más.
    }
  }

  function empezar(nuevas: Bases) {
    setBases(nuevas);
    setUsarSinFondo(!!nuevas.sinFondo);
    setAjustes(SIN_AJUSTES);
    setRefuerzo(nuevas.refuerzo);
    const objeto = nuevas.sinFondo ?? nuevas.conFondo;
    if (objeto) setT(transformacionInicial(objeto, fondo));
  }

  /** `recortada`: eligió "Ya la tengo recortada", así que tiene que venir sin fondo. */
  async function procesar(archivos: FileList | null, recortada = false) {
    const archivo = archivos?.[0];
    if (!archivo) return;
    // La recortada no espera al modelo: sin el cartel de "Recortando…".
    setProcesando(!recortada);
    setProgreso(null);
    try {
      const img = await cargarImagen(archivo);
      const foto = prepararFoto(img);
      URL.revokeObjectURL(img.src);
      if (yaRecortada(foto)) {
        const sinFondo = recortarTransparencia(foto);
        if (transformacionInicial(sinFondo, fondo).escala > AGRANDADO_MAXIMO) {
          toast("Esa foto es muy chica: se va a ver borrosa. Si podés, bajala más grande.");
        }
        empezar({ sinFondo, conFondo: null, refuerzo: 0 });
        return;
      }
      if (recortada) {
        toast.danger("Esa foto todavía tiene fondo. Bajala de Photoroom como PNG, con el fondo transparente (a cuadritos), y elegila de nuevo.");
        return;
      }
      const conFondo = recortarTransparencia(foto);
      let sinFondo: HTMLCanvasElement | null = null;
      let refuerzo = REFUERZO_INICIAL;
      try {
        const { lienzo, porColor } = await quitarFondo(foto, setProgreso);
        sinFondo = recortarTransparencia(lienzo);
        if (porColor) refuerzo = 0;
      } catch (e) {
        console.error("Quitar fondo:", e);
        toast.danger("No se pudo quitar el fondo. Fijate que haya internet y volvé a elegir la foto, o seguí con la foto entera.");
      }
      empezar({ sinFondo, conFondo, refuerzo });
    } catch {
      toast.danger("Esa foto no se pudo abrir. Probá con otra.");
    } finally {
      setProcesando(false);
    }
  }

  async function guardar() {
    if (!fondoCargado || !objeto || !t) return;
    setGuardando(true);
    try {
      const blob = await exportar(fondoCargado, objeto, t, sombra);
      const path = await subirWebp(carpeta, blob);
      await onGuardada({ path, ancho: LIENZO.ancho, alto: LIENZO.alto });
      toast.success("Listo: la foto ya está en el producto");
      onCerrar();
    } catch (e) {
      toast.danger(`No se pudo guardar la foto: ${e instanceof Error ? e.message : "error desconocido"}`);
    } finally {
      setGuardando(false);
    }
  }

  const listo = !!(fondoCargado && objeto && t);
  const editando = !!bases && !procesando;

  return (
    <Modal.Backdrop isOpen isDismissable={false} onOpenChange={(abierto) => !abierto && onCerrar()}>
      <Modal.Container size="full">
        <Modal.Dialog className="p-4 sm:p-6">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{editando ? "Acomodá la foto" : "Foto del producto"}</Modal.Heading>
          </Modal.Header>
          <Modal.Body>
            {!editando ? (
              <PasoElegir procesando={procesando} progreso={progreso} onElegir={procesar} />
            ) : (
              <div className="grid gap-4 md:grid-cols-[auto_minmax(0,26rem)] md:justify-center md:gap-10">
                {/* En el celular la foto queda fija arriba: se ve el efecto de cada control. */}
                <div className="sticky top-0 z-10 bg-overlay pb-3 md:static md:pb-0">
                  <div className="mx-auto flex w-fit gap-3 sm:gap-4">
                    {listo ? (
                      <Lienzo fondo={fondoCargado} objeto={objeto} t={t} sombra={sombra} onCambiar={setT} />
                    ) : (
                      <div className={`${TAMANO_LIENZO} animate-pulse rounded-xl bg-surface-secondary`} />
                    )}
                    <SelectorFondo elegido={fondo.id} onElegir={elegirFondo} />
                  </div>
                  <p className="mt-2 text-center text-sm text-muted">Arrastrá el prendedor para moverlo. Con dos dedos lo agrandás y lo girás.</p>
                </div>

                <div className="flex w-full flex-col gap-5 pb-2 text-foreground">
                  {t && (
                    <>
                      <Control
                        etiqueta="Tamaño"
                        valor={Math.min(3, Math.max(0.2, t.escala / escalaBase))}
                        min={0.2}
                        max={3}
                        paso={0.01}
                        onCambiar={(relativa) => setT({ ...t, escala: relativa * escalaBase })}
                      />
                      <Control
                        etiqueta="Girar"
                        valor={t.angulo}
                        min={-180}
                        max={180}
                        paso={1}
                        formato={(v) => `${Math.round(v)}°`}
                        onCambiar={(angulo) => setT({ ...t, angulo })}
                      />
                    </>
                  )}
                  <Control
                    etiqueta="Más claro o más oscuro"
                    valor={ajustes.brillo}
                    min={0.5}
                    max={1.6}
                    paso={0.01}
                    onCambiar={(brillo) => setAjustes((a) => ({ ...a, brillo }))}
                  />

                  <Disclosure className="rounded-xl border border-border">
                    <Disclosure.Heading>
                      <Disclosure.Trigger className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-medium">
                        Más ajustes
                        <Disclosure.Indicator />
                      </Disclosure.Trigger>
                    </Disclosure.Heading>
                    <Disclosure.Content>
                      <Disclosure.Body className="flex flex-col gap-5 px-4 pb-4">
                        {sinFondo && (
                          <div className="flex flex-col gap-1">
                            <Control
                              etiqueta="Reforzar cintas claras"
                              valor={refuerzo}
                              min={0}
                              max={1}
                              paso={0.01}
                              onCambiar={setRefuerzo}
                            />
                            <p className="text-xs text-muted">Subilo si alguna cinta o tela se ve lavada o transparente.</p>
                          </div>
                        )}
                        <Control
                          etiqueta="Contraste"
                          valor={ajustes.contraste}
                          min={0.5}
                          max={1.6}
                          paso={0.01}
                          onCambiar={(contraste) => setAjustes((a) => ({ ...a, contraste }))}
                        />
                        <Control
                          etiqueta="Fuerza de los colores"
                          valor={ajustes.saturacion}
                          min={0}
                          max={2}
                          paso={0.01}
                          onCambiar={(saturacion) => setAjustes((a) => ({ ...a, saturacion }))}
                        />
                        <Interruptor valor={sombra} onCambiar={setSombra} etiqueta="Sombra suave" />
                        {bases.conFondo && (
                          <Interruptor
                            valor={sinFondo}
                            deshabilitado={!bases.sinFondo}
                            onCambiar={(v) => {
                              setUsarSinFondo(v);
                              setT(transformacionInicial(v && bases.sinFondo ? bases.sinFondo : bases.conFondo, fondo));
                            }}
                            etiqueta="Quitar lo que hay detrás del prendedor"
                          />
                        )}
                      </Disclosure.Body>
                    </Disclosure.Content>
                  </Disclosure>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onPress={() => {
                        setAjustes(SIN_AJUSTES);
                        setRefuerzo(bases.refuerzo);
                        if (base) setT(transformacionInicial(base, fondo));
                      }}
                    >
                      <ArrowRotateLeft />
                      Deshacer ajustes
                    </Button>
                    <Button variant="ghost" onPress={() => setBases(null)}>
                      Usar otra foto
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Modal.Body>
          {editando && (
            <Modal.Footer>
              <Button variant="ghost" onPress={onCerrar} isDisabled={guardando}>
                Cancelar
              </Button>
              <Button isPending={guardando} isDisabled={!listo} onPress={guardar} className="flex-1 sm:flex-none">
                Guardar foto
              </Button>
            </Modal.Footer>
          )}
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function SelectorFondo({ elegido, onElegir }: { elegido: string; onElegir: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2 text-foreground">
      <p id="titulo-fondo" className="text-sm font-medium">
        Fondo
      </p>
      <ToggleButtonGroup
        aria-labelledby="titulo-fondo"
        orientation="vertical"
        selectionMode="single"
        disallowEmptySelection
        isDetached
        selectedKeys={[elegido]}
        onSelectionChange={(k) => onElegir(String([...k][0]))}
        className="flex flex-col gap-2"
      >
        {FONDOS.map((f) => (
          <ToggleButton key={f.id} id={f.id} className="h-auto w-full flex-col gap-1 rounded-xl p-1.5 text-xs md:h-auto">
            <Image src={f.archivo} alt="" width={63} height={112} sizes="64px" className="h-16 w-auto rounded-md sm:h-24" />
            {f.nombre}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

function PasoElegir({
  procesando,
  progreso,
  onElegir,
}: {
  procesando: boolean;
  progreso: number | null;
  onElegir: (archivos: FileList | null, recortada?: boolean) => void;
}) {
  if (procesando) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-3 py-16 text-center">
        <p className="text-base font-medium text-foreground">Recortando el prendedor…</p>
        <ProgressBar
          aria-label="Recortando el prendedor"
          isIndeterminate={progreso === null || progreso >= 1}
          value={progreso === null ? undefined : Math.round(progreso * 100)}
        >
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
        <p className="text-sm text-muted">
          Puede tardar un ratito: no cierres esta pantalla. La primera vez se baja el programa que recorta (unos 100 MB), así
          que conviene estar con Wi-Fi. Después es mucho más rápido.
        </p>
      </div>
    );
  }
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 py-6 sm:py-10">
      <ol className="flex flex-col gap-3 text-base text-foreground">
        {[
          "Apoyá el prendedor sobre una tela lisa bordó, con buena luz. Dejá tela libre alrededor.",
          "Que no sea blanca, gris ni celeste: se confunde con las cintas y el metal. Si el prendedor es rojo o bordó, usá una tela verde.",
          `Sacá la foto: lo de atrás se borra solo y elegís el fondo de ${SITIO.nombre}.`,
        ].map((texto, n) => (
          <li key={texto} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-noche text-sm font-semibold text-marfil">{n + 1}</span>
            <span className="pt-0.5">{texto}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-3">
        <FileTrigger acceptedFileTypes={["image/*"]} defaultCamera="environment" onSelect={(a) => onElegir(a)}>
          <Button size="lg" fullWidth>
            <Camera />
            Sacar la foto ahora
          </Button>
        </FileTrigger>
        <FileTrigger acceptedFileTypes={FOTOS_ACEPTADAS} onSelect={(a) => onElegir(a)}>
          <Button size="lg" variant="outline" fullWidth>
            <Picture />
            Usar una que ya saqué
          </Button>
        </FileTrigger>
      </div>
      <section aria-labelledby="titulo-recortada" className="flex flex-col gap-3 rounded-xl border border-border p-4 text-foreground">
        <h3 id="titulo-recortada" className="text-base font-medium">
          ¿No la recorta bien?
        </h3>
        <p className="text-sm text-muted">
          Recortala en Photoroom, bajala como PNG con el fondo transparente y elegila acá: sólo le ponemos el fondo de {SITIO.nombre}.
        </p>
        <a href={URL_PHOTOROOM} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "ghost", fullWidth: true })}>
          <ArrowUpRightFromSquare />
          Abrir Photoroom
        </a>
        <FileTrigger acceptedFileTypes={FOTOS_ACEPTADAS} onSelect={(a) => onElegir(a, true)}>
          <Button variant="outline" fullWidth>
            <Scissors />
            Ya la tengo recortada
          </Button>
        </FileTrigger>
      </section>
    </div>
  );
}

function Interruptor({
  etiqueta,
  valor,
  deshabilitado,
  onCambiar,
}: {
  etiqueta: string;
  valor: boolean;
  deshabilitado?: boolean;
  onCambiar: (v: boolean) => void;
}) {
  return (
    <Switch isSelected={valor} isDisabled={deshabilitado} onChange={onCambiar}>
      <Switch.Content>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        <Label>{etiqueta}</Label>
      </Switch.Content>
    </Switch>
  );
}

function Control({
  etiqueta,
  valor,
  min,
  max,
  paso,
  formato = (v) => `${Math.round(v * 100)}%`,
  onCambiar,
}: {
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  paso: number;
  formato?: (v: number) => string;
  onCambiar: (v: number) => void;
}) {
  return (
    <Slider minValue={min} maxValue={max} step={paso} value={valor} onChange={(v) => onCambiar(v as number)}>
      <div className="flex justify-between">
        <Label>{etiqueta}</Label>
        <Slider.Output>{formato(valor)}</Slider.Output>
      </div>
      <Slider.Track>
        <Slider.Fill />
        <Slider.Thumb />
      </Slider.Track>
    </Slider>
  );
}

// Se mide por el alto de la pantalla: en el celular entran la foto y los controles.
const TAMANO_LIENZO = "aspect-[9/16] h-[44dvh] md:h-[min(64dvh,38rem)]";

/**
 * Vista previa a escala del lienzo 1080×1920. Un dedo mueve; dos dedos escalan y giran.
 * Con teclado: flechas mueven, + y − cambian el tamaño, [ y ] giran.
 */
function Lienzo({
  fondo,
  objeto,
  t,
  sombra,
  onCambiar,
}: {
  fondo: FondoCargado;
  objeto: HTMLCanvasElement;
  t: Transformacion;
  sombra: boolean;
  onCambiar: (t: Transformacion) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const punteros = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<{ t: Transformacion; distancia: number; angulo: number } | null>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const id = requestAnimationFrame(() => dibujar(ctx, fondo, objeto, t, sombra));
    return () => cancelAnimationFrame(id);
  }, [fondo, objeto, t, sombra]);

  // Puntos de la pantalla → px del lienzo.
  const aLienzo = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * LIENZO.ancho, y: ((e.clientY - r.top) / r.height) * LIENZO.alto };
  };
  const medir = () => {
    const [a, b] = [...punteros.current.values()];
    return { distancia: Math.hypot(b.x - a.x, b.y - a.y), angulo: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
  };

  return (
    <canvas
      ref={ref}
      width={LIENZO.ancho}
      height={LIENZO.alto}
      tabIndex={0}
      role="img"
      aria-label="Vista previa de la foto. Flechas para mover, más y menos para el tamaño, corchetes para girar."
      className={`${TAMANO_LIENZO} touch-none select-none rounded-xl border border-border outline-none focus-visible:ring-2 focus-visible:ring-focus`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        punteros.current.set(e.pointerId, aLienzo(e));
        if (punteros.current.size === 2) gesto.current = { t, ...medir() };
      }}
      onPointerMove={(e) => {
        const antes = punteros.current.get(e.pointerId);
        if (!antes) return;
        const ahora = aLienzo(e);
        punteros.current.set(e.pointerId, ahora);
        if (punteros.current.size === 1) {
          onCambiar({ ...t, cx: t.cx + ahora.x - antes.x, cy: t.cy + ahora.y - antes.y });
        } else if (punteros.current.size === 2 && gesto.current) {
          const { distancia, angulo } = medir();
          const g = gesto.current;
          onCambiar({ ...t, escala: g.t.escala * (distancia / g.distancia), angulo: g.t.angulo + angulo - g.angulo });
        }
      }}
      onPointerUp={(e) => {
        punteros.current.delete(e.pointerId);
        gesto.current = null;
      }}
      onPointerCancel={(e) => {
        punteros.current.delete(e.pointerId);
        gesto.current = null;
      }}
      onKeyDown={(e) => {
        const paso = e.shiftKey ? 60 : 15;
        const cambios: Record<string, Partial<Transformacion>> = {
          ArrowLeft: { cx: t.cx - paso },
          ArrowRight: { cx: t.cx + paso },
          ArrowUp: { cy: t.cy - paso },
          ArrowDown: { cy: t.cy + paso },
          "+": { escala: t.escala * 1.05 },
          "-": { escala: t.escala / 1.05 },
          "[": { angulo: t.angulo - 5 },
          "]": { angulo: t.angulo + 5 },
        };
        const cambio = cambios[e.key];
        if (!cambio) return;
        e.preventDefault();
        onCambiar({ ...t, ...cambio });
      }}
    />
  );
}
