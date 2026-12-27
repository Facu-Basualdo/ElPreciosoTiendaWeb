// Corrige el recorte del modelo cuando la foto está sobre una mesa lisa gris o blanca. Ahí el
// modelo confunde con el fondo cintas y encajes enteros y los borra. La mesa se puede medir
// (color parejo, sin trama): lo que se aparta de ella y toca lo que el modelo sí vio es pieza.
// Sólo agrega; la sombra que el modelo dejó, queda: es gris y lisa, igual que la plata.
// Ver claude/web/editor-de-fotos.md#fondo-gris-o-blanco
import { LADO_REFERENCIA, LINEAL, cajas, distancia, manchas, percentil, resolver } from "./pixeles";

/** Las distancias de color son del espacio Lab: 1 es lo mínimo que distingue el ojo. */
const raiz = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
/** Un fondo más claro que esto es blanco: el modelo anda bien y su sombra celeste engaña. */
const BLANCO = 88;

/** Lo mismo que `reforzarRecorte` con el refuerzo inicial (editor-foto.ts). */
const reforzar = (m: number) => (m < 13 ? 0 : Math.min(1, (m * 4.15) / 255));

/** Lado en que se busca la pieza: más grande no cambia el resultado y en el celular demora. */
const LADO_BUSQUEDA = 1200;

/**
 * `px`: RGBA con el color original de la foto y, en el alfa, el recorte del modelo. Reescribe
 * el alfa con lo recuperado y el resto ya reforzado. Devuelve si lo hizo: si el fondo no es
 * liso y neutro, no toca nada.
 */
export function recuperarPieza(px: Uint8ClampedArray, w: number, h: number): boolean {
  const factor = Math.min(1, LADO_BUSQUEDA / Math.max(w, h));
  const cw = Math.round(w * factor);
  const ch = Math.round(h * factor);
  const zonas = buscar(factor < 1 ? achicarFoto(px, w, h, cw, ch) : px, cw, ch);
  if (!zonas) return false;

  // Lo recuperado más lo del modelo, sin las manchas tenues que dejó sobre la mesa.
  const N = w * h;
  const alfa = new Float32Array(N);
  for (let y = 0, i = 0; y < h; y++) {
    const fy = Math.min(ch - 1, Math.max(0, ((y + 0.5) * ch) / h - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(ch - 1, y0 + 1);
    for (let x = 0; x < w; x++, i++) {
      const fx = Math.min(cw - 1, Math.max(0, ((x + 0.5) * cw) / w - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(cw - 1, x0 + 1);
      const leer = (v: Float32Array) =>
        (v[y0 * cw + x0] * (x0 + 1 - fx) + v[y0 * cw + x1] * (fx - x0)) * (y0 + 1 - fy) + (v[y1 * cw + x0] * (x0 + 1 - fx) + v[y1 * cw + x1] * (fx - x0)) * (fy - y0);
      const suyo = Math.min(1, Math.max(0, (leer(zonas.forma) - 0.35) / 0.5));
      alfa[i] = Math.max(reforzar(px[i * 4 + 3]) * (1 - leer(zonas.limpia)), suyo);
    }
  }
  const sueltas = manchas((i) => alfa[i] > 0.1, w, h);
  const tamano = new Uint32Array(sueltas.n + 1);
  for (let i = 0; i < N; i++) tamano[sueltas.etiqueta[i]]++;
  tamano[0] = 0;
  const minimo = 400 * (Math.max(w, h) / LADO_REFERENCIA) ** 2;
  for (let i = 0; i < N; i++) px[i * 4 + 3] = tamano[sueltas.etiqueta[i]] > minimo ? 255 * alfa[i] : 0;
  return true;
}

/** Promedio de los píxeles que caen en cada uno de los nuevos. */
function achicarFoto(px: Uint8ClampedArray, w: number, h: number, cw: number, ch: number): Uint8ClampedArray {
  const suma = new Uint32Array(cw * ch * 4);
  const n = new Uint32Array(cw * ch);
  for (let y = 0, i = 0; y < h; y++) {
    const fila = Math.floor((y * ch) / h) * cw;
    for (let x = 0; x < w; x++, i++) {
      const j = fila + Math.floor((x * cw) / w);
      n[j]++;
      for (let c = 0; c < 4; c++) suma[j * 4 + c] += px[i * 4 + c];
    }
  }
  const chica = new Uint8ClampedArray(cw * ch * 4);
  for (let j = 0; j < chica.length; j++) chica[j] = suma[j] / n[j >> 2];
  return chica;
}

/** Dónde hay pieza (`forma`) y dónde es mesa a la vista (`limpia`). `null`: no hay una mesa lisa. */
function buscar(px: Uint8ClampedArray, w: number, h: number): { forma: Float32Array; limpia: Float32Array } | null {
  const N = w * h;
  const e = Math.max(w, h) / LADO_REFERENCIA;
  const tercios = (r: number) => 3 * Math.max(1, Math.round(r * e)); // como mide `distancia`
  type Mapa = Uint8Array;
  const mapa = (cumple: (i: number) => boolean | number): Mapa => {
    const m = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (cumple(i)) m[i] = 1;
    return m;
  };
  const agrandar = (m: Mapa, r: number) => {
    const D = distancia((i) => m[i], w, h);
    return mapa((i) => D[i] <= tercios(r));
  };
  const achicar = (m: Mapa, r: number) => {
    const D = distancia((i) => !m[i], w, h);
    return mapa((i) => D[i] > tercios(r));
  };
  /** Saca lo más fino que 2r. */
  const abrir = (m: Mapa, r: number) => agrandar(achicar(m, r), r);
  /** Tapa huecos más finos que 2r. */
  const cerrar = (m: Mapa, r: number) => achicar(agrandar(m, r), r);
  const suave = (valor: (i: number) => number, sigma: number) => {
    const v = new Float32Array(N);
    for (let i = 0; i < N; i++) v[i] = valor(i);
    cajas(v, w, h, sigma * e);
    return v;
  };

  // 1. Color de la foto en Lab, apenas suavizado.
  const dL = new Float32Array(N);
  const da = new Float32Array(N);
  const db = new Float32Array(N);
  {
    const [r, g, b] = [0, 1, 2].map((c) => suave((i) => LINEAL[px[i * 4 + c]], 1.2));
    for (let i = 0; i < N; i++) {
      const x = raiz((0.4124 * r[i] + 0.3576 * g[i] + 0.1805 * b[i]) / 0.9505);
      const y = raiz(0.2126 * r[i] + 0.7152 * g[i] + 0.0722 * b[i]);
      const z = raiz((0.0193 * r[i] + 0.1192 * g[i] + 0.9505 * b[i]) / 1.089);
      dL[i] = 116 * y - 16;
      da[i] = 500 * (x - y);
      db[i] = 200 * (y - z);
    }
  }

  // 2. La mesa: superficie cúbica (la luz nunca es pareja) ajustada a lo que el modelo dio por
  // fondo, descartando de a poco lo que se aparta: sombra y pieza borrada.
  const base = (x: number, y: number) => [1, x, y, x * x, x * y, y * y, x * x * x, x * x * y, x * y * y, y * y * y];
  const paso = Math.max(1, Math.round(8 * e));
  const muestra: { b: number[]; p: number[]; dl: number; dc: number }[] = [];
  for (let y = 0; y < h; y += paso)
    for (let x = 0; x < w; x += paso) {
      const i = y * w + x;
      if (px[i * 4 + 3] < 13) muestra.push({ b: base((x / w) * 2 - 1, (y / h) * 2 - 1), p: [dL[i], da[i], db[i]], dl: 0, dc: 0 });
    }
  if (muestra.length < 500) return null;
  const centro = [0, 1, 2].map((c) => percentil(muestra.map((m) => m.p[c]), 0.5));
  if (Math.hypot(centro[1], centro[2]) > 15) return null;
  const medir = (color: (b: number[]) => number[]) => {
    for (const m of muestra) {
      const f = color(m.b);
      m.dl = Math.abs(m.p[0] - f[0]);
      m.dc = Math.hypot(m.p[1] - f[1], m.p[2] - f[2]);
    }
  };
  medir(() => centro);
  let mesa = muestra.filter((m) => m.dl < 25 && m.dc < 6);
  let coef: number[][] = [];
  let ruido = 0;
  for (let vez = 0; vez < 8; vez++) {
    if (mesa.length < 0.35 * muestra.length) return null;
    const M = Array.from({ length: 10 }, () => new Float64Array(10));
    for (const { b } of mesa) for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) M[i][j] += b[i] * b[j];
    coef = [0, 1, 2].map((c) => resolver(M, Array.from({ length: 10 }, (_, i) => mesa.reduce((s, m) => s + m.b[i] * m.p[c], 0))));
    medir((b) => coef.map((q) => q.reduce((s, v, i) => s + v * b[i], 0)));
    ruido = 1.48 * percentil(mesa.map((m) => m.dl), 0.5);
    const tinte = percentil(mesa.map((m) => m.dc), 0.5);
    mesa = muestra.filter((m) => m.dl < Math.max(2, 2.5 * ruido) && m.dc < Math.max(1.2, 3 * tinte));
  }
  // Madera, tela con dibujo, dos fondos: no hay una mesa contra la que comparar.
  if (ruido > 2.5 || mesa.length < 0.35 * muestra.length) return null;

  /** Cuánto se aparta el tono. Una sombra apenas lo cambia, y más cuanto más oscura es. */
  const dc = new Float32Array(N);
  const blanca = new Uint8Array(N);
  const minimo = new Float32Array(N);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const b = base((x / w) * 2 - 1, (y / h) * 2 - 1);
      const f = [0, 0, 0];
      for (let c = 0; c < 3; c++) for (let j = 0; j < 10; j++) f[c] += coef[c][j] * b[j];
      dL[i] -= f[0];
      da[i] -= f[1];
      db[i] -= f[2];
      dc[i] = Math.hypot(da[i], db[i]);
      blanca[i] = f[0] > BLANCO ? 1 : 0;
      minimo[i] = 4.5 + 0.6 * Math.max(0, f[0] - 80);
    }
  // Trama: cuánto varía la luz ahí nomás. La mesa y su sombra son lisas; una tela no.
  const trama = (() => {
    const L = new Float32Array(N);
    for (let i = 0; i < N; i++) L[i] = 116 * raiz(0.2126 * LINEAL[px[i * 4]] + 0.7152 * LINEAL[px[i * 4 + 1]] + 0.0722 * LINEAL[px[i * 4 + 2]]) - 16;
    const media = suave((i) => L[i], 3);
    const cuadrado = suave((i) => L[i] * L[i], 3);
    for (let i = 0; i < N; i++) L[i] = Math.sqrt(Math.max(0, cuadrado[i] - media[i] * media[i]));
    return L;
  })();
  const modelo = (i: number) => px[i * 4 + 3];
  const seguro = mapa((i) => modelo(i) > 127);

  // 3a. Por el tono: cintas, hilos, cuentas.
  const tono = abrir(mapa((i) => dc[i] > minimo[i] + 0.3 * Math.min(20, Math.max(0, -dL[i])) || (dc[i] > minimo[i] + 2.5 && trama[i] > 1 && !blanca[i])), 2);

  // 3b. Por más claro que la mesa: encaje. El brillo de una mesa lustrada también es claro,
  // pero alrededor sigue chispeando; un encaje termina de golpe.
  const claro = mapa((i) => dL[i] > 6);
  const macizo = abrir(cerrar(claro, 3), 4);
  const visto = agrandar(mapa((i) => tono[i] || modelo(i) > 76 || macizo[i]), 9);
  const libre = (i: number) => (!visto[i] && dL[i] > -3 ? 1 : 0);
  const chispa = (i: number) => (libre(i) ? Math.min(4, trama[i]) : 0);
  const [cerca, pesoCerca, lejos, pesoLejos] = [suave(chispa, 12), suave(libre, 12), suave(chispa, 40), suave(libre, 40)];
  const encaje = (i: number) =>
    claro[i] && (pesoCerca[i] <= 0.02 || cerca[i] < 1.3 * pesoCerca[i]) && pesoLejos[i] > 0.01 && lejos[i] < 1.3 * pesoLejos[i];

  // 3c. Por la trama con algo de tono: encaje en sombra. El filo de una sombra dura también
  // varía, pero es una línea fina.
  const a3 = suave((i) => da[i], 3);
  const b3 = suave((i) => db[i], 3);
  const tono3 = (i: number) => Math.hypot(a3[i], b3[i]);
  const trama4 = suave((i) => trama[i] * trama[i], 4);
  const junto = agrandar(seguro, 9);
  const tejido = abrir(cerrar(mapa((i) => trama4[i] > 1.7 * 1.7 && tono3(i) > 2.5 && !junto[i]), 3), 13);

  // 3d. Las franjas blancas de una cinta casi no se apartan de la mesa: valen entre dos partes
  // con tono, si algo de tono o de trama tienen.
  const entre = cerrar(tono, 60);
  const franja = abrir(mapa((i) => dc[i] > 2.6 && (trama[i] > 0.8 || dc[i] > 5)), 2);

  let pieza = cerrar(mapa((i) => tono[i] || encaje(i) || (!blanca[i] && (tejido[i] || (franja[i] && entre[i])))), 5);
  {
    const conModelo = cerrar(mapa((i) => pieza[i] || seguro[i]), 5);
    const juntoATejido = agrandar(tejido, 12);
    pieza = abrir(mapa((i) => pieza[i] || (conModelo[i] && juntoATejido[i] && tono3(i) > 2.5)), 2);
  }
  for (let i = 0; i < N; i++) if (seguro[i]) pieza[i] = 1;

  // 4. Huecos encerrados: se rellenan los chicos, los del calado de un encaje y lo que ni es
  // color de mesa ni el modelo dudó. El interior de un alfiler queda abierto.
  const encerrado = manchas((i) => !pieza[i], w, h);
  const huecos = Array.from({ length: encerrado.n + 1 }, () => ({ n: 0, mesa: 0, modelo: 0, trama: 0, borde: 0, bordeModelo: 0, afuera: false }));
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (pieza[i]) continue;
      const m = huecos[encerrado.etiqueta[i]];
      m.n++;
      if (Math.abs(dL[i]) < 5 && dc[i] < 4) m.mesa++;
      m.modelo += modelo(i) / 255;
      if (trama[i] > 2.2) m.trama++;
      if (!x || !y || x === w - 1 || y === h - 1) {
        m.afuera = true;
        continue;
      }
      const vecinos = [i - 1, i + 1, i - w, i + w];
      if (vecinos.some((v) => pieza[v])) m.borde++;
      if (vecinos.some((v) => seguro[v])) m.bordeModelo++;
    }
  const lleno = huecos.map((m, j) => {
    if (!j || m.afuera) return false;
    if (m.n < 500 * e * e || (m.n < 6000 * e * e && m.bordeModelo < 0.2 * m.borde)) return true;
    return m.mesa < 0.5 * m.n && (m.modelo > 0.5 * m.n || (m.trama > 0.6 * m.n && m.n < 1500 * e * e));
  });
  for (let i = 0; i < N; i++) if (lleno[encerrado.etiqueta[i]]) pieza[i] = 1;

  // 5. Vale lo que toca algo que el modelo vio con seguridad: otra cosa sobre la mesa, no.
  const partes = manchas((i) => pieza[i], w, h);
  const vistos = new Uint32Array(partes.n + 1);
  for (let i = 0; i < N; i++) if (modelo(i) > 178) vistos[partes.etiqueta[i]]++;
  vistos[0] = 0;
  const forma = suave((i) => (vistos[partes.etiqueta[i]] > 200 * e * e ? 1 : 0), 1);

  const mesaLimpia = agrandar(abrir(mapa((i) => Math.abs(dL[i]) < 3 && dc[i] < 2.5 && modelo(i) < 153), 2), 1);
  return { forma, limpia: Float32Array.from(mesaLimpia) };
}
