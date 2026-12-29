// football-data.co.uk: córners, tarjetas, faltas y tiros. Permiso concedido a Previa con estas condiciones:
// dos descargas por semana como máximo, citar con enlace y no redistribuir sus archivos ni las cuotas.
// Por eso los partidos solo se guardan en .cache (fuera de Git) y a la web van únicamente medias calculadas.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ajustarJuego, esperado, superar, AJUSTE, PREVISTAS } from '../public/js/modelo-juego.js';

export const ARCHIVOS = { PL: 'E0', PD: 'SP1', BL1: 'D1', SA: 'I1', FL1: 'F1', PPL: 'P1', DED: 'N1' };
export const COLUMNAS = { tiros: ['HS', 'AS'], puerta: ['HST', 'AST'], corners: ['HC', 'AC'], faltas: ['HF', 'AF'], tarjetas: ['HY', 'AY', 'HR', 'AR'] };
const cache = fileURLToPath(new URL('../.cache/', import.meta.url));

/** Paradas de cada equipo: tiros a puerta que recibió menos goles que encajó. */
export const conParadas = m => ({ ...m, paradas: m.puerta && [Math.max(0, m.puerta[1] - m.g[1]), Math.max(0, m.puerta[0] - m.g[0])] });

/** Lee un CSV y se queda solo con equipos, fecha y estadísticas. Las cuotas se descartan aquí. */
export function leerCsv(texto, comp, temporada) {
  const [cab, ...filas] = texto.replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(l => l.split(','));
  const i = n => cab.indexOf(n), n = (f, c) => { const v = f[i(c)]; return i(c) < 0 || v === '' || v == null || !Number.isFinite(+v) ? null : +v; };
  return filas.filter(f => f[i('HomeTeam')] && n(f, 'FTHG') != null).map(f => {
    const [d, m, a] = f[i('Date')].split('/'), r = { c: comp, t: temporada, s: 'fin', d: `${a.length === 2 ? `20${a}` : a}-${m}-${d}T12:00:00.000Z`, h: f[i('HomeTeam')], a: f[i('AwayTeam')], g: [n(f, 'FTHG'), n(f, 'FTAG')] };
    for (const [k, [h, v, h2, v2]] of Object.entries(COLUMNAS)) {
      const x = [n(f, h), n(f, v)];
      r[k] = x.includes(null) ? null : h2 ? [x[0] + (n(f, h2) ?? 0), x[1] + (n(f, v2) ?? 0)] : x;
    }
    return conParadas(r);
  });
}

export async function descargar(temporadas) {
  mkdirSync(cache, { recursive: true });
  const todos = [];
  for (const t of temporadas) for (const [c, f] of Object.entries(ARCHIVOS)) {
    const r = await fetch(`https://www.football-data.co.uk/mmz4281/${String(t).slice(2)}${String(t + 1).slice(2)}/${f}.csv`, { headers: { 'User-Agent': 'Previa' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`${c} ${t}: respuesta ${r.status}`);
    todos.push(...leerCsv(await r.text(), c, t));
    await new Promise(s => setTimeout(s, 700));
  }
  writeFileSync(`${cache}juego.json`, JSON.stringify({ at: new Date().toISOString(), partidos: todos }));
  return todos;
}
export const guardado = () => (existsSync(`${cache}juego.json`) ? JSON.parse(readFileSync(`${cache}juego.json`, 'utf8')) : null);

/** Relaciona los nombres del CSV con nuestros equipos por sus resultados: misma liga, fecha y marcador. */
export function relacionar(csv, nuestros) {
  const votos = {}, dia = d => Math.floor(+new Date(d) / 864e5), ind = {};
  for (const m of nuestros) if (m.s === 'fin') (ind[`${m.c}${m.hg}-${m.ag}`] ??= []).push(m);
  for (const x of csv) for (const m of ind[`${x.c}${x.g[0]}-${x.g[1]}`] ?? []) {
    if (Math.abs(dia(m.d) - dia(x.d)) > 1) continue;
    for (const [n, id] of [[x.h, m.h], [x.a, m.a]]) { const v = votos[`${x.c}|${n}`] ??= {}; v[id] = (v[id] ?? 0) + 1; }
  }
  const r = {};
  for (const [k, v] of Object.entries(votos)) {
    const [a, b] = Object.entries(v).sort((x, y) => y[1] - x[1]);
    if (a[1] >= 3 && a[1] >= 2 * (b?.[1] ?? 0)) r[k] = a[0]; // solo si no hay duda
  }
  return r;
}

const red = (x, n = 4) => Math.round(x * 10 ** n) / 10 ** n;
const LINEA = { corners: 9.5, tarjetas: 3.5, faltas: 23.5, paradas: 2.5 };
// Las paradas se publican por portería, así que se comprueban por portería y no por partido.
const POR_EQUIPO = new Set(['paradas']);
/** Repite dos temporadas sin mirar al futuro: la anterior mide la dispersión y la actual, el acierto. */
function comprobar(porLiga, k, actual) {
  const correr = t => Object.values(porLiga).flatMap(ms => {
    const ca = {};
    return ms.filter(m => m.t === t && m[k]).map(m => {
      const d = m.d.slice(0, 10), [a, b] = ca[d] ??= [ajustarJuego(ms, k, d, AJUSTE[k]), ajustarJuego(ms, k, d, { ...AJUSTE[k], freno: 1e9 })];
      return a && [esperado(a, m.h, m.a), [b.mh, b.ma], m[k]];
    }).filter(Boolean);
  });
  const fi = (r, i) => { let a = 0, b = 0, c = 0; for (const x of r) { const [h, v] = x[i], [y, z] = x[2]; a += (y + z - h - v) ** 2; b += (y - h) ** 2 + (z - v) ** 2; c += h + v; } return [a / c, b / c]; };
  const antes = correr(actual - 1), hoy = correr(actual), f = fi(antes, 0), fb = fi(antes, 1), l = LINEA[k];
  const ll = (p, y) => -Math.log(Math.min(0.999, Math.max(0.001, y ? p : 1 - p)));
  let e = 0, eb = 0; const tr = {};
  const uno = POR_EQUIPO.has(k), i = uno ? 1 : 0, casos = uno ? hoy.flatMap(([x, b, y]) => [0, 1].map(j => [x[j], b[j], y[j]])) : hoy.map(c => c.map(([h, v]) => h + v));
  for (const [x, b, y] of casos) {
    const o = y > l, p = superar(x, f[i], l);
    e += ll(p, o); eb += ll(superar(b, fb[i], l), o);
    const q = tr[p < 0.4 ? 0 : p < 0.5 ? 1 : p < 0.6 ? 2 : 3] ??= [0, 0, 0]; q[0]++; q[1] += p; q[2] += o;
  }
  const n = casos.length;
  return { fi: f.map(x => red(x)), val: n && { n, l, error: red(e / n), base: red(eb / n), tramos: [0, 1, 2, 3].map(i => (tr[i] ? [tr[i][0], red(tr[i][1] / tr[i][0]), red(tr[i][2] / tr[i][0])] : [0, null, null])) } };
}

/** Lo único que se publica: fuerza y medias por equipo. Ningún partido ni ninguna cuota. */
export function resumir(csv, datos, ahora = new Date()) {
  const actual = Math.max(...csv.map(m => m.t)), ids = relacionar(csv.filter(m => m.t === actual), datos.matches), porLiga = {};
  for (const m of csv) (porLiga[m.c] ??= []).push(m);
  const r = { hasta: csv.map(m => m.d).sort().at(-1), fi: {}, validacion: {}, ligas: {}, equipos: {} };
  for (const k of PREVISTAS) { const x = comprobar(porLiga, k, actual); r.fi[k] = x.fi; r.validacion[k] = x.val; }
  for (const [c, ms] of Object.entries(porLiga)) {
    r.ligas[c] = {};
    for (const k of Object.keys(AJUSTE)) {
      const a = ajustarJuego(ms, k, ahora, AJUSTE[k]);
      r.ligas[c][k] = { mh: red(a.mh), ma: red(a.ma), eq: Object.fromEntries(Object.entries(a.eq).filter(([n]) => ids[`${c}|${n}`]).map(([n, e]) => [ids[`${c}|${n}`], [red(e[0]), red(e[1]), e[2]]])) };
    }
    const hoy = ms.filter(m => m.t === actual);
    for (const n of new Set(hoy.flatMap(m => [m.h, m.a]))) {
      const id = ids[`${c}|${n}`];
      if (!id) { console.log(`  sin relacionar: ${n} (${c})`); continue; }
      const med = xs => (xs.length ? red(xs.reduce((a, b) => a + b) / xs.length, 2) : null), e = { c };
      for (const k of [...Object.keys(COLUMNAS), 'paradas']) {
        const L = hoy.filter(m => m.h === n && m[k]).map(m => m[k]), V = hoy.filter(m => m.a === n && m[k]).map(m => m[k]);
        e.n = Math.max(e.n ?? 0, L.length + V.length);
        e[k] = [med([...L.map(x => x[0]), ...V.map(x => x[1])]), med([...L.map(x => x[1]), ...V.map(x => x[0])]), med(L.map(x => x[0])), med(V.map(x => x[1]))]; // a favor, en contra, en casa, fuera
      }
      r.equipos[id] = e;
    }
  }
  return r;
}

const PAUSA = 84 * 36e5; // 3 días y medio: nunca más de dos descargas en una semana
export async function juego(datos, antes, ahora = new Date()) {
  if (antes?.at && +ahora - new Date(antes.at) < PAUSA) { console.log('  al día; se descarga dos veces por semana como máximo'); return antes; }
  const t = ahora.getUTCMonth() >= 7 ? ahora.getUTCFullYear() : ahora.getUTCFullYear() - 1;
  // El intento cuenta aunque falle, para no repetir la descarga cada hora.
  try { return { at: ahora.toISOString(), ...resumir(await descargar([t - 2, t - 1, t]), datos, ahora) }; }
  catch (e) { return { ...antes, at: ahora.toISOString(), fallo: e.message }; }
}
