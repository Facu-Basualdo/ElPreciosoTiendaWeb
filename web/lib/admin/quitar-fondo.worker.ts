// Quita el fondo en segundo plano, para que la pantalla no se trabe mientras tanto.
// Lo usa `quitarFondo` (editor-foto.ts). Ver claude/web/editor-de-fotos.md
import { removeBackground } from "@imgly/background-removal";
import { recuperarPieza } from "./recuperar-pieza";
import { separarTela } from "./separar-tela";

/** `porColor`: el fondo era liso y el recorte ya salió corregido por color. */
export type Recorte = { pixeles: ArrayBuffer; porColor: boolean };
/** Píxeles RGBA de la foto. `placa`: si se puede intentar con la placa de video. */
export type PedidoRecorte = { pixeles: ArrayBuffer; ancho: number; alto: number; placa: boolean };
export type RespuestaRecorte = { progreso: number } | Recorte | { error: string };

/** El modelo es de 16 bits: sin `shader-f16` la placa no lo corre. */
async function hayPlaca(): Promise<boolean> {
  try {
    type Gpu = { requestAdapter(): Promise<{ features: ReadonlySet<string> } | null> };
    const { gpu } = navigator as Navigator & { gpu?: Gpu };
    return !!(await gpu?.requestAdapter())?.features.has("shader-f16");
  } catch {
    return false;
  }
}

self.onmessage = async ({ data }: MessageEvent<PedidoRecorte>) => {
  const responder = (r: RespuestaRecorte, transfer: Transferable[] = []) => self.postMessage(r, { transfer });
  try {
    const descargas = new Map<string, number>();
    // Píxeles y no el archivo: la librería sólo abre JPG, PNG y WebP, y se guía por el tipo
    // declarado (HEIC, AVIF o un JPG sin tipo la hacen fallar).
    const foto = new Blob([data.pixeles], { type: `image/x-rgba8;width=${data.ancho};height=${data.alto}` });
    const sinFondo = await removeBackground(foto, {
      model: "isnet_fp16",
      device: data.placa && (await hayPlaca()) ? "gpu" : "cpu",
      output: { format: "image/x-rgba8" },
      progress: (clave, actual, total) => {
        if (!clave.startsWith("fetch:") || !total) return;
        descargas.set(clave, actual / total);
        const valores = [...descargas.values()];
        responder({ progreso: valores.reduce((a, b) => a + b, 0) / valores.length });
      },
    });
    const pixeles = await sinFondo.arrayBuffer();
    const px = new Uint8ClampedArray(pixeles);
    const porColor = separarTela(px, data.ancho, data.alto) || recuperarPieza(px, data.ancho, data.alto);
    responder({ pixeles, porColor }, [pixeles]);
  } catch (e) {
    responder({ error: e instanceof Error ? e.message : String(e) });
  }
};
