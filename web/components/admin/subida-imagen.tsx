"use client";

import { CloudArrowUpIn } from "@gravity-ui/icons";
import { Button, Modal, Slider, Spinner, toast } from "@heroui/react";
import { useCallback, useState } from "react";
import Cropper from "react-easy-crop";
import { useDropzone, type FileRejection } from "react-dropzone";
import {
  cargarImagen,
  esChica,
  exportarWebp,
  FORMATOS,
  necesitaRecorte,
  type Formato,
  type Recorte,
} from "@/lib/admin/imagenes";
import { subirWebp } from "@/lib/admin/subir-imagen";

export type ImagenSubida = { path: string; ancho: number; alto: number };

type Props = {
  formato: Formato;
  /** Carpeta en el bucket: `productos/{id}`, `banners/{id}`… */
  carpeta: string;
  onSubida: (imagen: ImagenSubida) => void | Promise<void>;
  multiple?: boolean;
  etiqueta?: string;
};

const AYUDA_FORMATO: Record<Formato, string> = {
  producto: "Foto parada, como las del celular. Si tiene otra forma, elegís qué parte se ve.",
  bannerDesktop: "Tres veces más ancha que alta. Si tiene otra forma, elegís qué parte se ve.",
  bannerMobile: "Apenas más alta que ancha. Si tiene otra forma, elegís qué parte se ve.",
};

// Subida con relación de aspecto FIJA. Si la imagen no coincide, se abre el recorte y
// no se puede subir sin recortar. Sube directo del navegador a Storage (los Server
// Actions cortan en 1 MB). Ver claude/web/imagenes.md#recorte-obligatorio
export function SubidaImagen({ formato, carpeta, onSubida, multiple = false, etiqueta }: Props) {
  const { ancho, alto } = FORMATOS[formato];
  const [cola, setCola] = useState<HTMLImageElement[]>([]);
  const [abriendo, setAbriendo] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const ocupado = abriendo || subiendo;
  const actual = cola[0];

  const subir = useCallback(
    async (img: HTMLImageElement, recorte?: Recorte) => {
      setSubiendo(true);
      try {
        const blob = await exportarWebp(img, formato, recorte);
        const path = await subirWebp(carpeta, blob);
        await onSubida({ path, ancho, alto });
      } catch (e) {
        toast.danger(`No se pudo subir la imagen: ${e instanceof Error ? e.message : "error desconocido"}`);
      } finally {
        URL.revokeObjectURL(img.src);
        setSubiendo(false);
      }
    },
    [carpeta, formato, ancho, alto, onSubida],
  );

  const onDrop = useCallback(
    async (aceptados: File[], rechazados: FileRejection[]) => {
      // El filtro mira el tipo que declara el celular, que a veces viene vacío: se prueban
      // todos y decide si la foto abre o no.
      const archivos = [...aceptados, ...rechazados.map((r) => r.file)];
      const pendientes: HTMLImageElement[] = [];
      setAbriendo(true);
      for (const archivo of multiple ? archivos : archivos.slice(0, 1)) {
        try {
          const img = await cargarImagen(archivo);
          if (esChica(img, formato)) {
            toast(`"${archivo.name}" es muy chica: se va a ver borrosa. Si podés, usá la foto original.`);
          }
          if (necesitaRecorte(img, formato)) pendientes.push(img);
          else await subir(img);
        } catch {
          toast.danger(`"${archivo.name}" no se pudo abrir. Probá con otra foto.`);
        }
      }
      setAbriendo(false);
      if (pendientes.length) setCola((c) => [...c, ...pendientes]);
    },
    [formato, multiple, subir],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple,
    accept: { "image/*": [".heic", ".heif"], "image/heic": [], "image/heif": [] },
    disabled: ocupado,
  });

  return (
    <>
      <div
        {...getRootProps()}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-tarjeta border-2 border-dashed p-6 text-center transition-colors ${
          isDragActive ? "border-foreground bg-surface-secondary" : "border-border hover:border-muted"
        }`}
      >
        {/* El input lo crea react-dropzone y queda oculto: es el mecanismo del file picker, no UI. */}
        <input {...getInputProps()} aria-label={etiqueta ?? "Subir imagen"} />
        {ocupado ? <Spinner size="sm" color="current" /> : <CloudArrowUpIn className="size-6 text-muted" aria-hidden />}
        <p className="text-sm font-medium">{etiqueta ?? (multiple ? "Tocá para elegir las fotos" : "Tocá para elegir la imagen")}</p>
        <p className="text-xs text-muted">
          {AYUDA_FORMATO[formato]}
        </p>
      </div>

      {actual && (
        <DialogoRecorte
          key={actual.src}
          img={actual}
          aspecto={ancho / alto}
          subiendo={subiendo}
          onConfirmar={async (recorte) => {
            await subir(actual, recorte);
            setCola((c) => c.slice(1));
          }}
          onCancelar={() => {
            URL.revokeObjectURL(actual.src);
            setCola((c) => c.slice(1));
          }}
        />
      )}
    </>
  );
}

function DialogoRecorte({
  img,
  aspecto,
  subiendo,
  onConfirmar,
  onCancelar,
}: {
  img: HTMLImageElement;
  aspecto: number;
  subiendo: boolean;
  onConfirmar: (recorte: Recorte) => void;
  onCancelar: () => void;
}) {
  const [posicion, setPosicion] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [recorte, setRecorte] = useState<Recorte | null>(null);

  return (
    <Modal.Backdrop isOpen isDismissable={false} onOpenChange={(abierto) => !abierto && onCancelar()}>
      <Modal.Container size="lg">
        <Modal.Dialog>
          <Modal.Header>
            <Modal.Heading>Elegí qué parte se ve</Modal.Heading>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              La imagen no tiene la forma del recuadro. Arrastrala para acomodarla y usá la barra de abajo para agrandarla.
            </p>
            <div className="relative h-[55vh] min-h-72 overflow-hidden rounded-xl bg-black">
              <Cropper
                image={img.src}
                crop={posicion}
                zoom={zoom}
                aspect={aspecto}
                onCropChange={setPosicion}
                onZoomChange={setZoom}
                onCropComplete={(_, pixeles) => setRecorte(pixeles)}
                objectFit="contain"
                showGrid
              />
            </div>
            <Slider aria-label="Agrandar" minValue={1} maxValue={4} step={0.05} value={zoom} onChange={(v) => setZoom(v as number)}>
              <Slider.Track>
                <Slider.Fill />
                <Slider.Thumb />
              </Slider.Track>
            </Slider>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="ghost" onPress={onCancelar} isDisabled={subiendo}>
              Cancelar
            </Button>
            <Button isPending={subiendo} isDisabled={!recorte} onPress={() => recorte && onConfirmar(recorte)}>
              Listo, subirla
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
