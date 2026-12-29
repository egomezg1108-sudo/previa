// Cálculos compartidos: clasificación, forma, aciertos.
export const jugados = (ms, id) => ms.filter(m => m.s === 'fin' && (m.h === id || m.a === id)).sort((x, y) => y.d.localeCompare(x.d));

/** Resultado visto desde un equipo: G, E o P. */
export const signo = (m, id) => {
  const d = (m.hg - m.ag) * (m.h === id ? 1 : -1);
  return d > 0 ? 'G' : d < 0 ? 'P' : 'E';
};

export function clasificacion(ms, filtro, futbol) {
  const t = {};
  const f = id => (t[id] ??= { id, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 });
  for (const m of ms) {
    if (m.s !== 'fin' || !m.lg) continue;
    for (const id of [m.h, m.a]) {
      if (!filtro(m, id)) continue;
      const x = f(id), s = signo(m, id), casa = m.h === id;
      x.pj++; x.gf += casa ? m.hg : m.ag; x.gc += casa ? m.ag : m.hg;
      if (s === 'G') { x.g++; x.pts += 3; } else if (s === 'E') { x.e++; x.pts++; } else x.p++;
    }
  }
  const dif = x => x.gf - x.gc;
  return Object.values(t).sort(futbol
    ? (a, b) => b.pts - a.pts || dif(b) - dif(a) || b.gf - a.gf
    : (a, b) => b.g / b.pj - a.g / a.pj || dif(b) - dif(a));
}

/** Índice del resultado real dentro de `p` (fútbol: 1/X/2; NBA: 1/2). */
export const real = (m, n) => (n === 3 ? (m.hg > m.ag ? 0 : m.hg === m.ag ? 1 : 2) : m.hg > m.ag ? 0 : 1);
export const favorito = p => p.indexOf(Math.max(...p));

/** Solo cuenta pronósticos guardados antes de la hora de inicio. */
export function historial(datos) {
  return datos.matches
    .filter(m => m.s === 'fin' && datos.predictions[m.id] && datos.predictions[m.id].at < m.d)
    .map(m => {
      const pr = datos.predictions[m.id], fav = favorito(pr.p), res = real(m, pr.p.length);
      return { m, pr, fav, res, ok: fav === res, prob: pr.p[fav] };
    })
    .sort((x, y) => y.m.d.localeCompare(x.m.d));
}

export function tramos(hist, cortes) {
  return cortes.slice(0, -1).map((min, i) => {
    const max = cortes[i + 1], xs = hist.filter(x => x.prob >= min && x.prob < max);
    const med = f => xs.reduce((a, x) => a + f(x), 0) / xs.length;
    return { min, max, n: xs.length, previsto: xs.length ? med(x => x.prob) : null, real: xs.length ? med(x => +x.ok) : null };
  });
}
