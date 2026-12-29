// Modelo de goles: Poisson con fuerza de ataque y defensa por equipo.
// Se usa igual en el servidor (pronósticos guardados) y en el navegador (comparador).
const DIA = 864e5;
const VIDA_MEDIA = 150;   // días: un partido de hace 150 días pesa la mitad
const FRENO = 7;          // goles "neutros" que acercan a la media a equipos con pocos partidos
const PREVIO = { local: 1.5, visitante: 1.2, partidos: 20 };
const RHO = -0.06;        // corrección Dixon-Coles para marcadores bajos
const MAX = 10;

/** Ajusta una competición usando solo partidos terminados que empezaron antes de `hasta`. */
export function ajustarFutbol(partidos, comp, hasta) {
  const t = +new Date(hasta);
  const js = [];
  for (const m of partidos) {
    const d = +new Date(m.d);
    if (m.c === comp && m.s === 'fin' && d < t) js.push({ ...m, w: 0.5 ** ((t - d) / DIA / VIDA_MEDIA) });
  }
  let W = PREVIO.partidos, gl = PREVIO.local * W, gv = PREVIO.visitante * W;
  for (const m of js) { W += m.w; gl += m.w * m.hg; gv += m.w * m.ag; }
  const mh = gl / W, ma = gv / W;

  const eq = {};
  const de = id => (eq[id] ??= { at: 1, df: 1, n: 0 });
  for (const m of js) { de(m.h).n++; de(m.a).n++; }
  for (let i = 0; i < 12; i++) {
    const s = {};
    for (const id in eq) s[id] = { gf: FRENO, ef: FRENO, gc: FRENO, ec: FRENO };
    for (const m of js) {
      const H = eq[m.h], A = eq[m.a], h = s[m.h], a = s[m.a];
      h.gf += m.w * m.hg; h.ef += m.w * mh * A.df;
      h.gc += m.w * m.ag; h.ec += m.w * ma * A.at;
      a.gf += m.w * m.ag; a.ef += m.w * ma * H.df;
      a.gc += m.w * m.hg; a.ec += m.w * mh * H.at;
    }
    for (const id in eq) { eq[id].at = s[id].gf / s[id].ef; eq[id].df = s[id].gc / s[id].ec; }
  }
  return { mh, ma, eq };
}

const poisson = l => {
  const p = [Math.exp(-l)];
  for (let k = 1; k <= MAX; k++) p.push(p[k - 1] * l / k);
  return p;
};

/** Probabilidad de cada marcador: matriz[golesLocal][golesVisitante]. */
export function marcadores(lh, la) {
  const H = poisson(lh), A = poisson(la);
  const m = H.map(x => A.map(y => x * y));
  m[0][0] *= 1 - lh * la * RHO;
  m[0][1] *= 1 + lh * RHO;
  m[1][0] *= 1 + la * RHO;
  m[1][1] *= 1 - RHO;
  const total = m.flat().reduce((a, b) => a + b, 0);
  return m.map(f => f.map(x => x / total));
}

export function predecirFutbol(aj, h, a) {
  const neutro = { at: 1, df: 1, n: 0 };
  const H = aj.eq[h] ?? neutro, A = aj.eq[a] ?? neutro;
  const lh = aj.mh * H.at * A.df, la = aj.ma * A.at * H.df;
  const p = [0, 0, 0];
  let o15 = 0, o25 = 0, btts = 0;
  marcadores(lh, la).forEach((f, i) => f.forEach((x, j) => {
    p[i > j ? 0 : i === j ? 1 : 2] += x;
    if (i + j > 1) o15 += x;
    if (i + j > 2) o25 += x;
    if (i && j) btts += x;
  }));
  const r = x => Math.round(x * 1e4) / 1e4;
  return {
    p: p.map(r), xg: [r(lh), r(la)], o15: r(o15), o25: r(o25), btts: r(btts),
    f: { mh: r(aj.mh), ma: r(aj.ma), ah: r(H.at), dh: r(H.df), aa: r(A.at), da: r(A.df) },
    n: [H.n, A.n],
  };
}

/** Probabilidades derivadas de los goles esperados. `mt`: parte de los goles que cae en la primera mitad. */
export function mercados(xg, mt) {
  const M = marcadores(...xg), suma = (N, f) => N.reduce((t, fila, i) => t + fila.reduce((s, x, j) => s + (f(i, j) ? x : 0), 0), 0);
  const D = marcadores(xg[0] * mt, xg[1] * mt);
  return {
    M,
    total: [0, 1, 2, 3, 4, 5].map(k => suma(M, (i, j) => i + j === k)).concat(suma(M, (i, j) => i + j > 5)),
    mas: l => suma(M, (i, j) => i + j > l),
    local: l => suma(M, i => i > l), visita: l => suma(M, (i, j) => j > l),
    btts: suma(M, (i, j) => i && j),
    cero: [suma(M, (i, j) => j === 0), suma(M, i => i === 0)],
    dos: [suma(M, (i, j) => i - j > 1), suma(M, (i, j) => j - i > 1)],
    uno: suma(M, (i, j) => i > j), equis: suma(M, (i, j) => i === j),
    descanso: { r: [suma(D, (i, j) => i > j), suma(D, (i, j) => i === j), suma(D, (i, j) => i < j)], mas: l => suma(D, (i, j) => i + j > l) },
  };
}
