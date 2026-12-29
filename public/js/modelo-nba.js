// Modelo de puntos: cada equipo suma o resta respecto a la media en ataque y en defensa.
const DIA = 864e5;
const VIDA_MEDIA = 60;
const FRENO = 4;                       // partidos "neutros" por equipo
const PREVIO = { media: 114, casa: 2.4, partidos: 40 };
export const DESV_MARGEN = 13.5;       // supuestos fijos: variación habitual de un partido
export const DESV_TOTAL = 19;

export function ajustarNba(partidos, hasta) {
  const t = +new Date(hasta);
  const js = [];
  for (const m of partidos) {
    const d = +new Date(m.d);
    if (m.s === 'fin' && d < t) js.push({ ...m, w: 0.5 ** ((t - d) / DIA / VIDA_MEDIA) });
  }
  let W = PREVIO.partidos, suma = PREVIO.media * W, dif = PREVIO.casa * W;
  for (const m of js) { W += m.w; suma += m.w * (m.hg + m.ag) / 2; dif += m.w * (m.hg - m.ag); }
  const media = suma / W, casa = dif / W;
  const eq = {};
  const de = id => (eq[id] ??= { at: 0, df: 0, n: 0 });
  for (const m of js) { de(m.h).n++; de(m.a).n++; }
  for (let i = 0; i < 25; i++) {
    const s = {};
    for (const id in eq) s[id] = { at: 0, df: 0, w: FRENO };
    for (const m of js) {
      const H = eq[m.h], A = eq[m.a], bh = media + casa / 2, ba = media - casa / 2;
      const h = s[m.h], a = s[m.a];
      h.w += m.w; a.w += m.w;
      h.at += m.w * (m.hg - bh + A.df); h.df += m.w * (ba + A.at - m.ag);
      a.at += m.w * (m.ag - ba + H.df); a.df += m.w * (bh + H.at - m.hg);
    }
    for (const id in eq) { eq[id].at = s[id].at / s[id].w; eq[id].df = s[id].df / s[id].w; }
  }
  return { media, casa, eq };
}

// Distribución normal acumulada (Abramowitz-Stegun 7.1.26)
export function normal(z) {
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

export function predecirNba(aj, h, a) {
  const neutro = { at: 0, df: 0, n: 0 };
  const H = aj.eq[h] ?? neutro, A = aj.eq[a] ?? neutro;
  const ph = aj.media + aj.casa / 2 + H.at - A.df;
  const pa = aj.media - aj.casa / 2 + A.at - H.df;
  const p = normal((ph - pa) / DESV_MARGEN);
  const r = (x, k = 100) => Math.round(x * k) / k;
  return {
    p: [r(p, 1e4), r(1 - p, 1e4)], pts: [r(ph), r(pa)],
    f: { media: r(aj.media), casa: r(aj.casa), ah: r(H.at), dh: r(H.df), aa: r(A.at), da: r(A.df) },
    n: [H.n, A.n],
  };
}
