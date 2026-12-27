// Operaciones sobre los píxeles de una foto que comparten separar-tela.ts y recuperar-pieza.ts.

/** Los radios están medidos sobre fotos de 1600 px de lado; se escalan con la foto. */
export const LADO_REFERENCIA = 1600;

/** De byte sRGB a luz lineal. */
export const LINEAL = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
export const aByte = (l: number) => 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);

/** Promedio móvil en una dirección; tres pasadas aproximan un desenfoque gaussiano. */
export function cajas(v: Float32Array, w: number, h: number, sigma: number) {
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const linea = new Float32Array(Math.max(w, h));
  const pasar = (inicio: number, paso: number, n: number) => {
    let suma = 0;
    for (let i = 0; i < n; i++) linea[i] = v[inicio + i * paso];
    for (let i = -r; i <= r; i++) suma += linea[Math.min(n - 1, Math.max(0, i))];
    for (let i = 0; i < n; i++) {
      v[inicio + i * paso] = suma / (2 * r + 1);
      suma += linea[Math.min(n - 1, i + r + 1)] - linea[Math.max(0, i - r)];
    }
  };
  for (let vez = 0; vez < 3; vez++) {
    for (let y = 0; y < h; y++) pasar(y * w, 1, w);
    for (let x = 0; x < w; x++) pasar(x, w, h);
  }
}

/** Distancia (en tercios de píxel) de cada punto al más cercano que cumple. */
export function distancia(cumple: (i: number) => boolean | number, w: number, h: number): Uint16Array {
  const D = new Uint16Array(w * h).fill(60000);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (cumple(i)) D[i] = 0;
      else {
        let m = D[i];
        if (x) m = Math.min(m, D[i - 1] + 3);
        if (y) {
          m = Math.min(m, D[i - w] + 3);
          if (x) m = Math.min(m, D[i - w - 1] + 4);
          if (x < w - 1) m = Math.min(m, D[i - w + 1] + 4);
        }
        D[i] = m;
      }
    }
  for (let y = h - 1, i = w * h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--, i--) {
      let m = D[i];
      if (x < w - 1) m = Math.min(m, D[i + 1] + 3);
      if (y < h - 1) {
        m = Math.min(m, D[i + w] + 3);
        if (x) m = Math.min(m, D[i + w - 1] + 4);
        if (x < w - 1) m = Math.min(m, D[i + w + 1] + 4);
      }
      D[i] = m;
    }
  return D;
}

/** Manchas de puntos vecinos que cumplen: etiqueta por punto (0 = no cumple) y cuántas hay. */
export function manchas(cumple: (i: number) => boolean | number, w: number, h: number) {
  const etiqueta = new Int32Array(w * h);
  const pila = new Int32Array(w * h);
  let n = 0;
  for (let s = 0; s < w * h; s++) {
    if (etiqueta[s] || !cumple(s)) continue;
    etiqueta[s] = ++n;
    let tope = 0;
    pila[tope++] = s;
    while (tope) {
      const i = pila[--tope];
      const x = i % w;
      const visitar = (j: number) => {
        if (!etiqueta[j] && cumple(j)) {
          etiqueta[j] = n;
          pila[tope++] = j;
        }
      };
      if (x) visitar(i - 1);
      if (x < w - 1) visitar(i + 1);
      if (i >= w) visitar(i - w);
      if (i < w * (h - 1)) visitar(i + w);
    }
  }
  return { etiqueta, n };
}

/** Mínimos cuadrados (ecuaciones normales, eliminación con pivote). */
export function resolver(M: Float64Array[], b: number[]): number[] {
  const n = b.length;
  const A = M.map((f, i) => [...f, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let f = c + 1; f < n; f++) if (Math.abs(A[f][c]) > Math.abs(A[p][c])) p = f;
    [A[c], A[p]] = [A[p], A[c]];
    const div = A[c][c] || 1e-12;
    for (let f = 0; f < n; f++) {
      if (f === c) continue;
      const q = A[f][c] / div;
      for (let k = c; k <= n; k++) A[f][k] -= q * A[c][k];
    }
  }
  return A.map((f, i) => f[n] / (f[i] || 1e-12));
}

export const percentil = (v: number[], p: number) => v.sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))] ?? 0;
