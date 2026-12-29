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

/** Parte de los goles marcada antes del descanso, con un punto de partida del 44%. */
export function parteMitad(ms, comp) {
  let a = 44, b = 100;
  for (const m of ms) if (m.c === comp && m.s === 'fin' && m.h1 != null) { a += m.h1 + m.a1; b += m.hg + m.ag; }
  return a / b;
}

export function resumenEquipo(ms, id) {
  const xs = jugados(ms, id), n = xs.length, casa = xs.filter(m => m.h === id), fuera = xs.filter(m => m.a === id);
  const med = f => (n ? xs.reduce((t, m) => t + f(m, m.h === id), 0) / n : 0);
  const bal = l => ['G', 'E', 'P'].map(k => l.filter(m => signo(m, id) === k).length);
  return {
    xs, n, casa: bal(casa), fuera: bal(fuera), bal: bal(xs),
    gf: med((m, c) => (c ? m.hg : m.ag)), gc: med((m, c) => (c ? m.ag : m.hg)),
    cero: med((m, c) => +((c ? m.ag : m.hg) === 0)), sin: med((m, c) => +((c ? m.hg : m.ag) === 0)),
    btts: med(m => +(m.hg > 0 && m.ag > 0)), o25: med(m => +(m.hg + m.ag > 2)),
    g1: med((m, c) => (c ? m.h1 : m.a1) ?? 0),
  };
}

/** Puntos acumulados partido a partido. */
export function acumulado(ms, id) {
  let t = 0;
  return jugados(ms.filter(m => m.lg), id).reverse().map(m => (t += { G: 3, E: 1, P: 0 }[signo(m, id)]));
}

/**
 * Probabilidad de que un jugador marque (o asista) SI JUEGA. Su media se acerca a un valor bajo
 * cuando ha jugado poco y se ajusta a los goles que esperamos de su equipo.
 */
export function probJugador(cantidad, partidos, xgEquipo, mediaEquipo) {
  if (!partidos || partidos < 5 || cantidad == null || !mediaEquipo) return null;
  const media = (cantidad + 6 * 0.12) / (partidos + 6);
  return 1 - Math.exp(-media * Math.min(2, Math.max(0.5, xgEquipo / mediaEquipo)));
}
