// Córners, tarjetas, faltas y tiros: fuerza a favor y en contra por equipo y reparto binomial negativo.
const DIA = 864e5, VUELTAS = 6;

/** `clave`: estadística, como [local, visitante]. `vida`: días en que un partido pierde la mitad de peso. `freno`: partidos neutros. */
export function ajustarJuego(partidos, clave, hasta, { vida, freno }) {
  const t = +new Date(hasta), js = [];
  let W = 0, gh = 0, ga = 0;
  for (const m of partidos) {
    const d = +new Date(m.d), x = m[clave];
    if (!x || d >= t) continue;
    const w = 0.5 ** ((t - d) / DIA / vida);
    js.push([m.h, m.a, x[0], x[1], w]); W += w; gh += w * x[0]; ga += w * x[1];
  }
  if (!W) return null;
  const mh = gh / W, ma = ga / W, pr = freno * (mh + ma) / 2, eq = {};
  for (const [h, a] of js) { (eq[h] ??= [1, 1, 0])[2]++; (eq[a] ??= [1, 1, 0])[2]++; }
  for (let i = 0; i < VUELTAS; i++) {
    const s = Object.fromEntries(Object.keys(eq).map(k => [k, [pr, pr, pr, pr]]));
    for (const [h, a, x, y, w] of js) {
      const H = eq[h], A = eq[a], u = s[h], v = s[a];
      u[0] += w * x; u[1] += w * mh * A[1]; u[2] += w * y; u[3] += w * ma * A[0];
      v[0] += w * y; v[1] += w * ma * H[1]; v[2] += w * x; v[3] += w * mh * H[0];
    }
    for (const k in eq) { eq[k][0] = s[k][0] / s[k][1]; eq[k][1] = s[k][2] / s[k][3]; }
  }
  return { mh, ma, eq };
}
const NEUTRO = [1, 1, 0];
export const esperado = (aj, h, a) => { const H = aj.eq[h] ?? NEUTRO, A = aj.eq[a] ?? NEUTRO; return [aj.mh * H[0] * A[1], aj.ma * A[0] * H[1]]; };

/** Probabilidad de superar `linea` (por ejemplo 9,5) con media `m` y varianza `m·fi`. */
export function superar(m, fi, linea) {
  const f = Math.max(fi, 1.0001), r = m / (f - 1), q = 1 - 1 / f;
  let p = (1 / f) ** r, s = 0;
  for (let k = 0; k <= Math.floor(linea); k++) { s += p; p *= q * (k + r) / (k + 1); }
  return Math.min(1, Math.max(0, 1 - s));
}

// Elegidos con la temporada 2025-26 y comprobados con la 2026-27. Los tiros por equipo no se publican, porque el modelo se quedaba corto; su fuerza relativa solo ajusta a los jugadores.
export const AJUSTE = { corners: { vida: 600, freno: 20 }, tarjetas: { vida: 600, freno: 40 }, faltas: { vida: 150, freno: 5 }, paradas: { vida: 600, freno: 20 }, tiros: { vida: 150, freno: 5 }, puerta: { vida: 300, freno: 10 } };
export const PREVISTAS = ['corners', 'tarjetas', 'faltas', 'paradas'];
/** Cuánto sube o baja una estadística de `id` en este partido frente a lo que suele hacer. */
export function factorRival(J, m, id, k) {
  const l = J?.ligas?.[m.c]?.[k], casa = m.h === id, r = l?.eq[casa ? m.a : m.h];
  return r ? (casa ? l.mh : l.ma) / ((l.mh + l.ma) / 2) * r[1] : 1;
}
/** Valores esperados de un partido, o null si falta algún equipo o tiene menos de 5 partidos. */
export function predecirJuego(J, m) {
  const r = {};
  for (const k of PREVISTAS) {
    const l = J?.ligas?.[m.c]?.[k];
    if (!l || !(l.eq[m.h]?.[2] >= 5) || !(l.eq[m.a]?.[2] >= 5)) return null;
    r[k] = esperado(l, m.h, m.a).map(x => Math.round(x * 100) / 100);
  }
  return r;
}
