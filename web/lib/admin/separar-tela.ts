// Corrige el recorte del modelo cuando la foto está sobre una tela lisa DE COLOR.
// La tela en sombra es el mismo color con menos luz: en RGB lineal, la misma dirección con
// otro largo. Lo que se aparta de esa dirección es la pieza; lo que no, es tela o sombra.
// Sobre gris o blanco no sirve (la plata es gris): ahí no toca nada.
// Ver claude/web/editor-de-fotos.md#fondo-de-color

/** Los radios están medidos sobre fotos de 1600 px de lado; se escalan con la foto. */
const LADO_REFERENCIA = 1600;

/** Ancho de la franja del borde que se limpia de tinte. */
const FRANJA = 5;
/** Hasta dónde se busca tela a la vista en el calado de un encaje. */
const CALADO = 45;

const LINEAL = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const aByte = (l: number) => 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);

/** Promedio móvil en una dirección; tres pasadas aproximan un desenfoque gaussiano. */
function cajas(v: Float32Array, w: number, h: number, sigma: number) {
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
function distancia(cumple: (i: number) => boolean | number, w: number, h: number): Uint16Array {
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
function manchas(cumple: (i: number) => boolean | number, w: number, h: number) {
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

/** Mínimos cuadrados de 6 términos (ecuaciones normales, eliminación con pivote). */
function resolver6(M: Float64Array[], b: number[]): number[] {
  const A = M.map((f, i) => [...f, b[i]]);
  for (let c = 0; c < 6; c++) {
    let p = c;
    for (let f = c + 1; f < 6; f++) if (Math.abs(A[f][c]) > Math.abs(A[p][c])) p = f;
    [A[c], A[p]] = [A[p], A[c]];
    const div = A[c][c] || 1e-12;
    for (let f = 0; f < 6; f++) {
      if (f === c) continue;
      const q = A[f][c] / div;
      for (let k = c; k < 7; k++) A[f][k] -= q * A[c][k];
    }
  }
  return A.map((f, i) => f[6] / (f[i] || 1e-12));
}

/** Cuánto color tiene (croma Lab): 0 = gris. */
function croma([r, g, b]: number[]): number {
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return Math.hypot(500 * (x - y), 200 * (y - z));
}

const percentil = (v: number[], p: number) => v.sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))] ?? 0;

/**
 * `px`: RGBA con el color original de la foto y, en el alfa, el recorte del modelo. Si el
 * fondo es una tela lisa de color, reescribe el alfa (recupera lo que el modelo borró, saca
 * la sombra) y limpia el tinte de los bordes. Devuelve si lo hizo.
 */
export function separarTela(px: Uint8ClampedArray, w: number, h: number): boolean {
  const N = w * h;
  const e = Math.max(w, h) / LADO_REFERENCIA;
  const radio = (r: number) => Math.round(3 * Math.max(1, r * e)); // en tercios, como `distancia`

  const S = [0, 1, 2].map((c) => {
    const v = new Float32Array(N);
    for (let i = 0; i < N; i++) v[i] = LINEAL[px[i * 4 + c]];
    cajas(v, w, h, 1.2 * e);
    return v;
  });

  // 1. El color de la tela en cada punto (la luz nunca es pareja): superficie cuadrática.
  const base = (i: number) => {
    const x = ((i % w) / w) * 2 - 1;
    const y = (Math.floor(i / w) / h) * 2 - 1;
    return [1, x, y, x * x, x * y, y * y];
  };
  const paso = Math.max(1, Math.round(8 * e));
  const muestra: { p: number[]; b: number[]; f: number[]; d: number }[] = [];
  for (let y = 0; y < h; y += paso)
    for (let x = 0; x < w; x += paso) {
      const i = y * w + x;
      if (px[i * 4 + 3] < 13) muestra.push({ p: [S[0][i], S[1][i], S[2][i]], b: base(i), f: [], d: 0 });
    }
  if (muestra.length < 500) return false;
  const mediana = [0, 1, 2].map((c) => percentil(muestra.map((m) => m.p[c]), 0.5));
  for (const m of muestra) m.f = mediana;

  // Cuánto se aparta `p` del color `f` a cualquier luz (d) y con cuánta luz lo tiene (k).
  let k = 0;
  const apartar = (r: number, g: number, b: number, f0: number, f1: number, f2: number) => {
    k = (r * f0 + g * f1 + b * f2) / Math.max(f0 * f0 + f1 * f1 + f2 * f2, 1e-8);
    const t = Math.min(1.6, Math.max(0, k));
    return Math.hypot(r - t * f0, g - t * f1, b - t * f2) / Math.sqrt(Math.hypot(r, g, b) + 0.01);
  };
  let coef: number[][] = [];
  let tela = muestra;
  for (let vez = 0; vez < 5; vez++) {
    const medir = (m: (typeof muestra)[number]) => {
      m.d = apartar(m.p[0], m.p[1], m.p[2], m.f[0], m.f[1], m.f[2]);
      return k;
    };
    const luz = muestra.map(medir);
    const limite = Math.max(0.05, 3 * percentil(tela.map((m) => m.d), 0.5));
    tela = muestra.filter((m, j) => m.d < limite && luz[j] > 0.45 && luz[j] < 1.8);
    if (tela.length < 300) return false;
    const M = Array.from({ length: 6 }, () => new Float64Array(6));
    for (const { b } of tela) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) M[i][j] += b[i] * b[j];
    coef = [0, 1, 2].map((c) => resolver6(M, [0, 1, 2, 3, 4, 5].map((i) => tela.reduce((s, m) => s + m.b[i] * m.p[c], 0))));
    for (const m of muestra) m.f = coef.map((q) => Math.max(1e-4, q.reduce((s, v, i) => s + v * m.b[i], 0)));
  }
  const ruido = percentil(tela.map((m) => apartar(m.p[0], m.p[1], m.p[2], m.f[0], m.f[1], m.f[2])), 0.99);
  const color = [0, 1, 2].map((c) => percentil(tela.map((m) => m.f[c]), 0.5));
  if (croma(color) < 15 || ruido > 0.12) return false;
  const t = Math.max(0.07, ruido * 1.25);

  const d = new Float32Array(N);
  const luz = new Float32Array(N);
  let marco = 0;
  let marcoTela = 0;
  const margen = Math.round(0.04 * w);
  for (let y = 0, i = 0; y < h; y++) {
    const yy = (y / h) * 2 - 1;
    for (let x = 0; x < w; x++, i++) {
      const xx = (x / w) * 2 - 1;
      const f = (q: number[]) => Math.max(1e-4, q[0] + q[1] * xx + q[2] * yy + q[3] * xx * xx + q[4] * xx * yy + q[5] * yy * yy);
      d[i] = apartar(S[0][i], S[1][i], S[2][i], f(coef[0]), f(coef[1]), f(coef[2]));
      luz[i] = k;
      if (x < margen || y < margen || x >= w - margen || y >= h - margen) {
        marco++;
        if (d[i] < t) marcoTela++;
      }
    }
  }
  S.length = 0;
  // Si alrededor no hay tela (mesa con cosas, dos fondos), no se confía.
  if (marcoTela / marco < 0.6) return false;

  // 2. Pieza: otro color que la tela. Lo apenas distinto vale pegado a algo claro o en bloque
  // (plata que refleja la tela); suelto es una mota de la trama.
  const aFuerte = distancia((i) => d[i] > 1.9 * t, w, h);
  const aTela = distancia((i) => d[i] <= t, w, h);
  const aBloque = distancia((i) => aTela[i] > radio(2), w, h);
  const pieza = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (d[i] > t && (aFuerte[i] <= radio(1) || aBloque[i] <= radio(3))) pieza[i] = 1;
  const modelo = (i: number) => px[i * 4 + 3] / 255;
  const seVeTela = (i: number) => !pieza[i] && luz[i] > 0.3;

  // 3. Afuera: tela y sombra que se alcanzan desde el borde, sin colarse por rendijas.
  const aPieza = distancia((i) => pieza[i], w, h);
  const abierto = manchas((i) => aPieza[i] > radio(3), w, h);
  const llega = new Uint8Array(abierto.n + 1);
  for (let x = 0; x < w; x++) for (const i of [x, (h - 1) * w + x]) llega[abierto.etiqueta[i]] = 1;
  for (let y = 0; y < h; y++) for (const i of [y * w, y * w + w - 1]) llega[abierto.etiqueta[i]] = 1;
  llega[0] = 0;
  const aAbierto = distancia((i) => llega[abierto.etiqueta[i]], w, h);
  const fuera = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (!pieza[i] && aAbierto[i] <= radio(4)) fuera[i] = 1;

  // Pliegue oscuro de la propia pieza: el promedio de alrededor no llega a ser color de tela.
  const suma = new Float32Array(N);
  const peso = new Float32Array(N);
  for (let i = 0; i < N; i++) if (!pieza[i]) [suma[i], peso[i]] = [d[i], 1];
  cajas(suma, w, h, 6 * e);
  cajas(peso, w, h, 6 * e);
  const oscuro = (i: number) => !pieza[i] && luz[i] < 0.3 && modelo(i) > 0.9;
  const aClaro = distancia((i) => !(oscuro(i) && suma[i] / Math.max(peso[i], 1e-3) > 0.5 * t), w, h);
  const aPliegue = distancia((i) => aClaro[i] > radio(6), w, h);
  const relleno = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (aPliegue[i] <= radio(11) && oscuro(i)) [relleno[i], fuera[i]] = [1, 0];

  // El tono de la tela, medido en la foto sin suavizar. Ni el marrón de la arpillera (se va para
  // otro lado) ni un rojo (más claro) lo tienen.
  const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const lumTela = lum(color[0], color[1], color[2]);
  const tinte = color.map((c) => c - lumTela);
  const fuerza = Math.hypot(tinte[0], tinte[1], tinte[2]);
  for (let c = 0; c < 3; c++) tinte[c] /= fuerza;
  const saturada = fuerza / lumTela;
  const deTela = (r: number, g: number, b: number, l: number) => (r - l) * tinte[0] + (g - l) * tinte[1] + (b - l) * tinte[2];
  const esTono = (i: number) => {
    const p = [LINEAL[px[i * 4]], LINEAL[px[i * 4 + 1]], LINEAL[px[i * 4 + 2]]];
    const l = lum(p[0], p[1], p[2]);
    const suyo = deTela(p[0], p[1], p[2], l);
    const ajeno = Math.hypot(p[0] - l - suyo * tinte[0], p[1] - l - suyo * tinte[1], p[2] - l - suyo * tinte[2]);
    return l > 0.12 * lumTela && l < 1.6 * lumTela && ajeno < 0.4 * suyo && suyo > 0.5 * l * saturada;
  };

  // 4. Lo encerrado es un agujero sólo si se ve la tela con su color justo. Si no, es la
  // pieza (metal que la refleja, rojo, letras negras).
  const encerrado = manchas((i) => !pieza[i] && !fuera[i], w, h);
  const est = Array.from({ length: encerrado.n + 1 }, () => ({ n: 0, d: 0, tela: 0, tono: 0, modelo: 0, muesca: false }));
  const aFuera = distancia((i) => fuera[i], w, h);
  for (let i = 0; i < N; i++) {
    const m = est[encerrado.etiqueta[i]];
    m.n++;
    if (aFuera[i] === 3) m.muesca = true;
    m.d += d[i];
    m.tela += seVeTela(i) ? 1 : 0;
    if (encerrado.etiqueta[i] && esTono(i)) m.tono++;
    m.modelo += modelo(i);
  }
  const hueco = est.map((m, j) => {
    if (!j) return false;
    // Muesca del borde: quedó sin alcanzar por la rendija, no está encerrada.
    if (m.muesca && m.n < 80 * e * e) return true;
    // Todo tela y con su tono justo (el ojo de un alfiler dorado, que la refleja). Si es chico
    // y el modelo está seguro, es un rojo de la pieza.
    if (m.tela > 0.97 * m.n && m.tono > 0.75 * m.n && (m.n > 500 * e * e || m.modelo < 0.9 * m.n)) return true;
    const apartado = m.d / m.n / t;
    const seguro = m.modelo / m.n;
    if (m.tela / m.n > 0.25) return apartado < (seguro > 0.9 ? 0.42 : 0.55);
    // Negro: sombra atrapada entre piezas (da menos de 0,35) o letras y contornos (más de 0,39).
    return apartado < 0.35 && seguro < 0.97;
  });
  const dentro = new Uint8Array(N);
  const agujero = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const j = encerrado.etiqueta[i];
    if (j && hueco[j]) [fuera[i], agujero[i]] = [1, est[j].muesca ? 0 : 1];
    else if (j) relleno[i] = 1;
    if (!fuera[i]) dentro[i] = 1;
  }
  // Alfileres finos cortados por un reflejo oscuro: se unen si el modelo estaba seguro.
  const aDentro = distancia((i) => dentro[i], w, h);
  const aLejos = distancia((i) => aDentro[i] > radio(3), w, h);
  for (let i = 0; i < N; i++) if (fuera[i] && aLejos[i] > radio(3) && modelo(i) > 0.8 && !seVeTela(i)) [dentro[i], fuera[i], relleno[i]] = [1, 0, 1];
  // Pelusas y motas: chicas, o que el modelo no vio en ninguna parte.
  const sueltas = manchas((i) => dentro[i], w, h);
  const tamano = new Uint32Array(sueltas.n + 1);
  const vista = new Uint8Array(sueltas.n + 1);
  for (let i = 0; i < N; i++) {
    tamano[sueltas.etiqueta[i]]++;
    if (modelo(i) > 0.5) vista[sueltas.etiqueta[i]] = 1;
  }
  for (let i = 0; i < N; i++) {
    const j = sueltas.etiqueta[i];
    if (j && tamano[j] < (vista[j] ? 0.0004 : 0.01) * N) dentro[i] = 0;
  }
  devolverMordidas();

  // 5. Borde suave: cuánto de pieza hay en cada punto, contra el color pleno de al lado.
  const aAdentro = distancia((i) => dentro[i], w, h);
  const aAfuera = distancia((i) => !dentro[i], w, h);
  const r = Math.max(1, Math.round(3 * e));
  const alfa = new Float32Array(N);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (aAfuera[i] > radio(2) || (relleno[i] && dentro[i])) alfa[i] = 1;
      else if (aAdentro[i] <= radio(2) && d[i] > t) {
        let tope = 0;
        for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy++)
          for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx++) {
            const j = yy * w + xx;
            if (dentro[j] && d[j] > tope) tope = d[j];
          }
        alfa[i] = Math.min(1, Math.max(0, (d[i] - 0.9 * t) / Math.max(Math.min(tope, 0.5) * 0.8 - 0.9 * t, 1e-3)));
      }
    }

  // 6. Cerca del borde cada punto es mezcla de pieza y tela. Cuánta tela tiene lo dice el tinte
  // que le sobra respecto del color limpio de la pieza ahí al lado. La forma no cambia: el
  // punto toma ese color limpio. Lo rojo de verdad queda, porque su color limpio también lo es.
  const lejos = (i: number) => fuera[i] && aAdentro[i] > radio(2);
  for (let i = 0; i < N; i++) {
    peso[i] = lejos(i) ? 1 : 0;
    suma[i] = peso[i] ? Math.min(1.5, luz[i]) : 0;
  }
  cajas(peso, w, h, 5 * e);
  cajas(suma, w, h, 5 * e);
  const rf = Math.max(2, Math.round(FRANJA * e));
  const aCuerpo = distancia((i) => aAfuera[i] > radio(2.5), w, h);
  const mezcla = new Float32Array(N);
  const calado = new Float32Array(N);
  const nuevo = new Float32Array(3 * N).fill(-1);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (alfa[i] <= 0 || aAfuera[i] > radio(CALADO)) continue;
      const p = [LINEAL[px[i * 4]], LINEAL[px[i * 4 + 1]], LINEAL[px[i * 4 + 2]]];
      const lp = lum(p[0], p[1], p[2]);
      const suyo = deTela(p[0], p[1], p[2], lp);
      if (suyo < 0.02 * fuerza) continue;
      const borde = aAfuera[i] <= radio(FRANJA);
      // Más adentro sólo importa la tela que se ve por el calado de un encaje.
      const conTono = esTono(i);
      if (!borde && !conTono) continue;
      // Color limpio: lo de más adentro y lo más distinto de la tela pesa más.
      let q = 1e-9;
      const F = [0, 0, 0];
      for (let yy = Math.max(0, y - rf); yy <= Math.min(h - 1, y + rf); yy++)
        for (let xx = Math.max(0, x - rf); xx <= Math.min(w - 1, x + rf); xx++) {
          const v = yy * w + xx;
          if (!dentro[v]) continue;
          const a = Math.min(aAfuera[v], radio(FRANJA)) * d[v];
          q += a * a;
          for (let c = 0; c < 3; c++) F[c] += a * a * LINEAL[px[v * 4 + c]];
        }
      for (let c = 0; c < 3; c++) F[c] /= q;
      const lf = Math.max(1e-4, lum(F[0], F[1], F[2]));
      const suyoF = deTela(F[0], F[1], F[2], lf);
      if (!borde && (suyoF > 0.3 * lf * saturada || lf < 4 * lp)) continue;
      // Un blanco apenas rosado es encaje teñido, no una pieza rosada.
      const quita = Math.max(0, Math.min(suyoF, 0.12 * lf * saturada));
      for (let c = 0; c < 3; c++) F[c] = Math.max(0, F[c] - quita * tinte[c]);
      const k0 = peso[i] > 0.01 ? Math.max(0.25, suma[i] / peso[i]) : 1;
      const f = Math.min(1, Math.max(0, suyo - ((suyoF - quita) / lf) * Math.min(lp, lf)) / (fuerza * k0));
      // Un pelo teñido no tiene al lado con qué compararse: lo delata su propio tono.
      const pelo = borde && aCuerpo[i] > radio(2.5) && suyo > 0.22 * lp * saturada && lp < 2.5 * lumTela;
      mezcla[i] = pelo ? 2 : f;
      if (conTono && f > 0.2 && lf > 4 * lp) calado[i] = 1;
      // La luz también vuelve: si no, en vez de una línea bordó queda una oscura.
      const mucha = Math.min(1, f / 0.25);
      const brillo = Math.min(1, Math.max(lp, Math.min(1, 1.4 * f) * 0.75 * lf) / lf);
      for (let c = 0; c < 3; c++) nuevo[i * 3 + c] = (1 - mucha) * Math.max(0, p[c] - f * k0 * color[c]) + mucha * F[c] * brillo;
    }
  for (let i = 0; i < N; i++) if (nuevo[i * 3] >= 0) for (let c = 0; c < 3; c++) px[i * 4 + c] = aByte(Math.min(1, nuevo[i * 3 + c]));
  // Lo teñido vale pegado a algo limpio de la pieza; suelto es una mota o un pelo de la tela.
  const aLimpio = distancia((i) => dentro[i] && mezcla[i] < 0.25, w, h);
  cajas(calado, w, h, 1.2 * e);
  for (let i = 0; i < N; i++) {
    if (mezcla[i] > 0.35 && aLimpio[i] > radio(2) && (mezcla[i] > 1 || d[i] < 2.2 * t)) alfa[i] = 0;
    alfa[i] *= Math.min(1, Math.max(0, (0.65 - calado[i]) / 0.3));
  }

  // Hilos sueltos de un encaje: tan finos que todo lo de al lado también está teñido. Toman el
  // color claro que haya un poco más lejos, salvo que cerca haya rojo de verdad. Una punta que
  // no tiene nada claro cerca se borra.
  const claro = [0, 1, 2].map((c) => nuevo.subarray(c * N, (c + 1) * N));
  const medir = (i: number) => {
    const p = [LINEAL[px[i * 4]], LINEAL[px[i * 4 + 1]], LINEAL[px[i * 4 + 2]]];
    const l = lum(p[0], p[1], p[2]);
    return { p, l, tono: deTela(p[0], p[1], p[2], l) };
  };
  for (let i = 0; i < N; i++) {
    const { p, l, tono } = medir(i);
    const visto = alfa[i] > 0.5;
    peso[i] = visto && l > lumTela && Math.abs(tono) < 0.15 * l * saturada ? 1 : 0;
    suma[i] = visto && l > 1.6 * lumTela && tono > 0.5 * l * saturada ? 1 : 0;
    for (let c = 0; c < 3; c++) claro[c][i] = p[c] * peso[i];
  }
  for (const v of [peso, suma, ...claro]) cajas(v, w, h, 6 * e);
  for (let i = 0; i < N; i++) {
    const borde = aAfuera[i] <= radio(FRANJA);
    if (alfa[i] <= 0 || aAfuera[i] > radio(3 * FRANJA) || suma[i] > (borde ? 0.02 : 0.005)) continue;
    const { p, l, tono } = medir(i);
    if (l > 2.5 * lumTela || tono < (borde ? 0.12 : 0.3) * l * saturada) continue;
    const ajeno = Math.hypot(p[0] - l - tono * tinte[0], p[1] - l - tono * tinte[1], p[2] - l - tono * tinte[2]);
    if (ajeno > 0.8 * tono) continue;
    if (peso[i] < 0.03) {
      if (borde && tono > 0.2 * l * saturada) alfa[i] = 0;
      continue;
    }
    const C = claro.map((v) => v[i] / peso[i]);
    const lc = lum(C[0], C[1], C[2]);
    if (lc < 3 * lumTela) continue;
    const brillo = (borde && l > 0.2 * lumTela ? Math.max(l, 0.5 * lc) : l) / lc;
    for (let c = 0; c < 3; c++) px[i * 4 + c] = aByte(Math.min(1, Math.max(0, C[c] * brillo)));
  }

  const unidas = manchas((i) => alfa[i] > 0.1, w, h);
  const cuerpo = new Uint32Array(unidas.n + 1);
  for (let i = 0; i < N; i++) if (alfa[i] > 0.5) cuerpo[unidas.etiqueta[i]]++;
  cuerpo[0] = 0;
  for (let i = 0; i < N; i++) px[i * 4 + 3] = cuerpo[unidas.etiqueta[i]] > 120 * e * e ? 255 * alfa[i] : 0;
  return true;

  // Mordida: parte casi negra de la pieza que se fue con la sombra. El modelo la vio y la
  // pieza la rodea casi entera; una sombra verdadera no pasa de 0,7 del contorno. Se prueba
  // de más a menos seguridad del modelo y vale la primera: al aflojar, se suma sombra.
  function devolverMordidas() {
    const antes = dentro.slice();
    for (const seguro of [0.8, 0.75, 0.7, 0.65]) {
      const { etiqueta, n } = manchas((i) => !antes[i] && !agujero[i] && modelo(i) > seguro, w, h);
      const zonas = Array.from({ length: n + 1 }, () => ({ n: 0, contorno: 0, pieza: 0, resuelta: false }));
      for (let i = 0; i < N; i++) {
        const j = etiqueta[i];
        if (!j) continue;
        const m = zonas[j];
        const x = i % w;
        m.n++;
        if (dentro[i]) m.resuelta = true;
        for (const v of [x ? i - 1 : i, x < w - 1 ? i + 1 : i, i >= w ? i - w : i, i < N - w ? i + w : i]) {
          if (etiqueta[v] === j) continue;
          m.contorno++;
          m.pieza += antes[v];
        }
      }
      const vuelve = zonas.map((m, j) => j > 0 && !m.resuelta && m.n > 800 * e * e && m.pieza > 0.76 * m.contorno);
      for (let i = 0; i < N; i++) if (vuelve[etiqueta[i]]) [dentro[i], fuera[i], relleno[i]] = [1, 0, 1];
    }
  }
}
