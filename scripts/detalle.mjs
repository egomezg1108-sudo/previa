// API-Football: estadísticas, alineaciones y jugadores de cada partido terminado.
// El plan gratuito solo deja ver ayer, hoy y mañana (100 consultas al día), así que cada partido se guarda para siempre.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EQUIPO, JUGADOR, sumas } from '../public/js/detalle.js';

export const LIGAS = { PL: 39, PD: 140, BL1: 78, SA: 135, FL1: 61, CL: 2, PPL: 94, DED: 88 };
const API = 'https://v3.football.api-sports.io', RESERVA = 8;
const dir = fileURLToPath(new URL('../public/data/', import.meta.url));
const llano = t => (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/[^a-z0-9 ]+/g, ' ').trim();
const trozos = t => llano(t).split(' ').filter(x => x.length > 2);
const parecido = (a, b) => { const A = trozos(a), B = trozos(b); return A.filter(x => B.some(y => y.startsWith(x) || x.startsWith(y))).length; };

/** Une un partido de la API con el nuestro: misma liga, hora y marcador, y al menos un equipo reconocible. */
export function emparejar(x, partidos, teams, eq = {}) {
  const t = +new Date(x.fixture.date), g = x.score.fulltime;
  const cs = partidos.filter(m => LIGAS[m.c] === x.league.id && Math.abs(+new Date(m.d) - t) < 6 * 36e5 && m.hg === g.home && m.ag === g.away)
    .map(m => {
      const p = (lado, id) => (eq[x.teams[lado].id] ? (eq[x.teams[lado].id] === id ? 9 : -99) : parecido(x.teams[lado].name, teams[id]?.n));
      return [p('home', m.h) + p('away', m.a), m];
    }).filter(([p]) => p > 0).sort((a, b) => b[0] - a[0]);
  return cs.length && cs[0][0] !== cs[1]?.[0] ? cs[0][1] : null;
}

/** Busca a un jugador en la plantilla. Si hay dudas entre varios, no lo enlaza. */
export function buscarJugador(nombre, plantilla) {
  const n = llano(nombre), p = n.split(' '), ap = p.at(-1), exacto = plantilla.filter(x => x.k === n);
  if (exacto.length === 1) return exacto[0].id;
  const xs = plantilla.filter(x => {
    const q = x.k.split(' ');
    return p.length === 1 ? q.includes(ap) : p[0].length === 1 ? q.slice(1).includes(ap) && q[0][0] === p[0] : p.every(w => q.includes(w)) || q.every(w => p.includes(w)) || (q.at(-1) === ap && q[0] === p[0]);
  });
  return xs.length === 1 ? xs[0].id : null;
}

const numero = v => { if (v == null) return null; const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const TIPOS = { subst: 'cambio', Card: 'tarjeta', Goal: 'gol' };

export function traducir(x, players) {
  const lado = t => (t.id === x.teams.home.id ? 'h' : 'a'), r = { at: new Date().toISOString(), sede: x.fixture.venue?.name ?? null };
  return function con(m) {
    for (const [k, equipo, id] of [['h', x.teams.home, m.h], ['a', x.teams.away, m.a]]) {
      const st = x.statistics.find(s => s.team.id === equipo.id)?.statistics ?? [], al = x.lineups.find(l => l.team.id === equipo.id), ps = x.players.find(p => p.team.id === equipo.id)?.players ?? [];
      const plantilla = Object.entries(players).filter(([, p]) => p.t === id).map(([pid, p]) => ({ id: pid, k: llano(p.n) }));
      const leer = (p, ruta) => ruta.split('.').reduce((o, w) => o?.[w], p.statistics[0]) ?? null;
      const jugo = ps.filter(p => leer(p, 'games.minutes') > 0);
      // La API deja vacío un cero individual. Solo se lee como cero si de ese dato sí informó para otro compañero.
      const informa = JUGADOR.map(([ruta]) => jugo.some(p => leer(p, ruta) != null));
      const titular = Object.fromEntries((al?.startXI ?? []).map(({ player: p }) => [p.id, p]));
      const nombres = Object.fromEntries([...(al?.startXI ?? []), ...(al?.substitutes ?? [])].map(({ player: p }) => [p.id, p]));
      const todos = new Map([...Object.values(nombres), ...ps.map(p => p.player)].map(p => [p.id, p]));
      r[k] = {
        f: al?.formation ?? null, dt: al?.coach?.name ?? null, st: EQUIPO.map(([c]) => numero(st.find(s => s.type === c)?.value)),
        j: [...todos].map(([pid, p]) => {
          const e = jugo.find(y => y.player.id === pid), nid = buscarJugador(p.name, plantilla) ?? buscarJugador(nombres[pid]?.name ?? '', plantilla);
          return { n: p.name, ...(nid && { id: nid }), num: nombres[pid]?.number ?? null, ...(titular[pid] && { xi: titular[pid].grid ?? '' }), ...(e && { v: JUGADOR.map(([ruta], i) => leer(e, ruta) ?? (informa[i] ? 0 : null)) }) };
        }),
      };
    }
    r.ev = x.events.filter(e => TIPOS[e.type] && !/missed/i.test(e.detail)).map(e => {
      const k = lado(e.team), tipo = TIPOS[e.type];
      let a = e.player.name, b = e.assist?.name ?? null;
      // En un cambio, `a` sale y `b` entra.
      if (tipo === 'cambio' && r[k].j.some(p => p.n === b && p.xi != null) && !r[k].j.some(p => p.n === a && p.xi != null)) [a, b] = [b, a];
      return { m: e.time.elapsed, ...(e.time.extra && { x: e.time.extra }), l: k, t: tipo === 'tarjeta' ? (/red/i.test(e.detail) ? 'roja' : 'amarilla') : tipo === 'gol' ? (/own/i.test(e.detail) ? 'propia' : /penalty/i.test(e.detail) ? 'penalti' : 'gol') : tipo, a, ...(b && { b }) };
    });
    return r;
  };
}

/** Totales por jugador para la clasificación: [equipo, partidos, sumas]. */
export const totales = eq => Object.fromEntries(Object.entries(eq).flatMap(([t, e]) => Object.entries(e.j).map(([id, xs]) => [id, [t, xs.length, sumas(xs.map(x => x[2]))]])));

/** Un archivo por equipo con lo necesario para su ficha y las de sus jugadores. */
export function agrupar(ids, por, leerPartido) {
  const eq = {};
  for (const id of ids) {
    const m = por[id], d = m && leerPartido(id);
    if (!d) continue;
    for (const [k, o, t] of [['h', 'a', m.h], ['a', 'h', m.a]]) {
      const e = eq[t] ??= { p: [], j: {} };
      e.p.push([id, d[k].st, d[o].st]);
      for (const p of d[k].j) if (p.id && p.v) (e.j[p.id] ??= []).push([id, p.xi != null ? 1 : 0, p.v]);
    }
  }
  return eq;
}

const json = (f, x) => writeFileSync(`${dir}${f}.json`, JSON.stringify(x));
const abrir = f => (existsSync(`${dir}${f}.json`) ? JSON.parse(readFileSync(`${dir}${f}.json`, 'utf8')) : null);

export async function detalles(clave, datos, players, ahora = new Date()) {
  const ind = abrir('detalles') ?? { desde: null, ids: [], eq: {} }, ya = new Set(ind.ids);
  const ayer = new Date(+ahora - 864e5).toISOString().slice(0, 10);
  const faltan = datos.matches.filter(m => m.s === 'fin' && LIGAS[m.c] && m.d.slice(0, 10) >= ayer && !ya.has(m.id));
  if (!faltan.length) { console.log('  nada nuevo que guardar'); return; }
  let libre = 0, quedan = Infinity;
  const pedir = async ruta => {
    if (quedan <= RESERVA) throw new Error('se acabaron las consultas de hoy');
    await new Promise(r => setTimeout(r, Math.max(0, libre - Date.now())));
    const r = await fetch(API + ruta, { headers: { 'x-apisports-key': clave }, signal: AbortSignal.timeout(30000) });
    libre = Date.now() + 6500; quedan = Number(r.headers.get('x-ratelimit-requests-remaining') ?? quedan);
    if (!r.ok) throw new Error(`respuesta ${r.status}`);
    const j = await r.json(), e = Object.values(j.errors ?? {});
    if (e.length) throw new Error(e.join(' '));
    return j.response;
  };
  mkdirSync(`${dir}partidos`, { recursive: true }); mkdirSync(`${dir}equipos`, { recursive: true });
  try {
    for (const dia of new Set(faltan.map(m => m.d.slice(0, 10)))) {
      const xs = (await pedir(`/fixtures?date=${dia}`)).filter(x => ['FT', 'AET', 'PEN'].includes(x.fixture.status.short) && Object.values(LIGAS).includes(x.league.id));
      for (const x of xs) {
        const m = emparejar(x, faltan, datos.teams, ind.eq);
        if (!m) { if (!datos.matches.some(y => ya.has(y.id) && ind.eq[x.teams.home.id] === y.h && y.d.slice(0, 10) === dia)) console.log(`  sin emparejar: ${x.teams.home.name} - ${x.teams.away.name}`); continue; }
        const [y] = await pedir(`/fixtures?id=${x.fixture.id}`);
        if (y?.statistics?.length !== 2 || y.players?.length !== 2) { console.log(`  ${datos.teams[m.h].n} - ${datos.teams[m.a].n}: aún sin estadísticas`); continue; }
        json(`partidos/${m.id}`, traducir(y, players)(m));
        ind.eq[x.teams.home.id] = m.h; ind.eq[x.teams.away.id] = m.a;
        ind.ids.push(m.id); ya.add(m.id); ind.desde ??= m.d;
        if (m.d < ind.desde) ind.desde = m.d;
        console.log(`  ${datos.teams[m.h].n} - ${datos.teams[m.a].n}: guardado`);
      }
    }
  } finally { // lo ya descargado se conserva aunque algo falle a mitad
    const por = Object.fromEntries(datos.matches.map(m => [m.id, m]));
    const eq = agrupar(ind.ids, por, id => abrir(`partidos/${id}`));
    for (const [t, e] of Object.entries(eq)) json(`equipos/${t}`, e);
    json('rendimiento', totales(eq));
    ind.updatedAt = ahora.toISOString(); json('detalles', ind);
  }
}
