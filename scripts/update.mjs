// Descarga datos reales y guarda pronósticos. Sin clave, ese deporte se queda como está.
import { existsSync } from 'node:fs';
import { detalles } from './detalle.mjs';
import { juego } from './juego.mjs';
import { leer, guardar, pronosticar, validar } from './almacen.mjs';
import { COMPETICIONES, partidoFutbol, partidoNba, jugador } from './fuentes.mjs';

if (existsSync('.env')) process.loadEnvFile('.env');
const espera = ms => new Promise(r => setTimeout(r, ms));

/** Pide respetando el límite: usa las cabeceras del proveedor si las envía y, si no, una pausa fija. */
function cliente(headers, pausa) {
  let libre = 0;
  return async function pedir(url, reintento = true) {
    await espera(Math.max(0, libre - Date.now()));
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
    const quedan = r.headers?.get('x-requests-available-minute'), reinicio = Number(r.headers?.get('x-requestcounter-reset'));
    if (quedan == null) libre = Date.now() + pausa;
    else libre = Number(quedan) > 0 ? 0 : Date.now() + ((reinicio || 60) + 1) * 1000;
    if (r.status === 429 && reintento) { await espera(61000); return pedir(url, false); }
    if (!r.ok) throw new Error(`respuesta ${r.status}`);
    return r.json();
  };
}
const vacio = () => ({ mode: 'real', competitions: [], teams: {}, matches: [], predictions: {} });
const base = dep => { const d = leer(dep); return d?.mode === 'real' ? d : vacio(); }; // nunca mezcla ejemplo y real

const API = 'https://api.football-data.org/v4/competitions';
const dias = (desde, n) => !desde || Date.now() - new Date(desde) > n * 864e5;

async function futbol(clave) {
  const pedir = cliente({ 'X-Auth-Token': clave }, 6500);
  const datos = base('futbol');
  const jug = leer('jugadores') ?? { players: {}, stats: {}, plantillas: {} };
  const previa = leer('temporada-anterior') ?? { season: {}, matches: [] };
  let bien = 0;
  const equipo = t => { datos.teams[`f${t.id}`] = { n: t.shortName ?? t.name, k: t.tla ?? t.name.slice(0, 3).toUpperCase() }; };
  for (const [id, info] of Object.entries(COMPETICIONES)) {
    try {
      const { matches } = await pedir(`${API}/${id}/matches`);
      const nuevos = [];
      for (const x of matches) {
        const m = partidoFutbol(x, id);
        if (!m) continue;
        nuevos.push(m); equipo(x.homeTeam); equipo(x.awayTeam);
      }
      if (!nuevos.length) throw new Error('sin partidos');
      const ids = new Set(nuevos.map(m => m.id));
      // Conserva partidos anteriores que tengan pronóstico, para no perder el historial.
      datos.matches = [...datos.matches.filter(m => !ids.has(m.id) && (m.c !== id || (m.s === 'fin' && datos.predictions[m.id]))), ...nuevos];
      bien++;
      const temporada = Number(matches[0].season?.startDate?.slice(0, 4));
      if (temporada && previa.season[id] !== temporada - 1) {
        // Solo se descarga una vez por temporada.
        const ant = await pedir(`${API}/${id}/matches?season=${temporada - 1}`);
        const xs = ant.matches.map(x => { const m = partidoFutbol(x, id); if (m && !datos.teams[m.h]) equipo(x.homeTeam); if (m && !datos.teams[m.a]) equipo(x.awayTeam); return m; }).filter(m => m?.s === 'fin');
        previa.matches = [...previa.matches.filter(m => m.c !== id), ...xs];
        previa.season[id] = temporada - 1;
      }
      console.log(`  ${info.n}: ${nuevos.length} partidos`);
    } catch (e) { console.error(`  ${info.n}: no se pudo actualizar (${e.message}); se conserva lo anterior`); }
    try { await jugadores(pedir, id, jug); }
    catch (e) { console.error(`  ${info.n}: jugadores sin actualizar (${e.message})`); }
  }
  if (!bien) throw new Error('ninguna competición respondió');
  const con = new Set(datos.matches.map(m => m.c));
  datos.competitions = Object.entries(COMPETICIONES).filter(([id]) => con.has(id)).map(([id, x]) => ({ id, ...x }));
  datos.matches = datos.matches.filter(m => COMPETICIONES[m.c]);
  const quedan = new Set(datos.matches.map(m => m.id));
  for (const id in datos.predictions) if (!quedan.has(id)) delete datos.predictions[id];
  jug.updatedAt = new Date().toISOString();
  guardar('jugadores', jug);
  guardar('temporada-anterior', previa);
  datos.validacion = validar(datos, previa.matches);
  return datos;
}

/** Goleadores en cada descarga; plantillas, una vez por semana. */
async function jugadores(pedir, comp, jug) {
  const { scorers, season } = await pedir(`${API}/${comp}/scorers?limit=300`);
  const hoy = new Date().toISOString().slice(0, 10), antes = jug.stats[comp]?.season === season?.id ? jug.stats[comp].de : {}, de = {};
  for (const s of scorers) {
    const id = `j${s.player.id}`, eq = `f${s.team.id}`;
    jug.players[id] = { ...jug.players[id], ...jugador(s.player, eq) };
    const v = [s.playedMatches ?? null, s.goals ?? 0, s.assists ?? null, s.penalties ?? null];
    // Historial propio: se añade un punto solo cuando cambia algún dato.
    const h = antes[id]?.h ?? [], u = h.at(-1);
    if (!u || v.some((x, i) => x !== u[i + 1])) { if (u?.[0] === hoy) h.pop(); h.push([hoy, ...v]); }
    de[id] = { t: eq, v, h };
  }
  jug.stats[comp] = { season: season?.id, de };
  if (dias(jug.plantillas[comp], 7)) {
    const { teams } = await pedir(`${API}/${comp}/teams`);
    for (const t of teams) for (const p of t.squad ?? []) jug.players[`j${p.id}`] = { ...jug.players[`j${p.id}`], ...jugador(p, `f${t.id}`) };
    jug.plantillas[comp] = new Date().toISOString();
  }
}

async function nba(clave) {
  const pedir = cliente({ Authorization: clave }, 12500);
  const datos = base('nba');
  const hoy = new Date(), dia = n => new Date(+hoy + n * 864e5).toISOString().slice(0, 10);
  const temporada = hoy.getUTCMonth() >= 8 ? hoy.getUTCFullYear() : hoy.getUTCFullYear() - 1;
  // La primera vez baja la temporada entera; después, solo desde poco antes de la última descarga.
  const seguir = datos.season === temporada && datos.updatedAt;
  const q = new URLSearchParams({ per_page: '100', 'seasons[]': temporada });
  if (seguir) {
    q.set('start_date', new Date(+new Date(datos.updatedAt) - 4 * 864e5).toISOString().slice(0, 10));
    q.set('end_date', dia(30));
  }
  const nuevos = new Map();
  let cursor;
  do {
    if (cursor) q.set('cursor', cursor);
    const r = await pedir(`https://api.balldontlie.io/v1/games?${q}`);
    for (const x of r.data) {
      const m = partidoNba(x);
      if (!m) continue;
      nuevos.set(m.id, m);
      for (const t of [x.home_team, x.visitor_team]) datos.teams[`n${t.id}`] = { n: t.full_name, k: t.abbreviation, z: t.conference === 'East' ? 'Este' : 'Oeste' };
    }
    cursor = r.meta?.next_cursor;
  } while (cursor);
  if (!nuevos.size && !seguir) throw new Error(`no hay partidos de la temporada ${temporada}`);
  datos.matches = [...datos.matches.filter(m => !nuevos.has(m.id)), ...nuevos.values()];
  datos.competitions = [{ id: 'NBA', n: 'NBA' }];
  datos.season = temporada;
  console.log(`  NBA: ${nuevos.size} partidos`);
  return datos;
}

let fallo = false;
for (const [dep, variable, bajar] of [['futbol', 'FOOTBALL_DATA_KEY', futbol], ['nba', 'BALLDONTLIE_KEY', nba]]) {
  const clave = process.env[variable]?.trim();
  if (!clave) { console.log(`${dep}: falta ${variable} en .env, no se actualiza`); continue; }
  console.log(`${dep}: descargando…`);
  try {
    const datos = await bajar(clave), ahora = new Date();
    datos.updatedAt = ahora.toISOString();
    if (dep === 'futbol') {
      console.log('córners, tarjetas y faltas:');
      const j = await juego(datos, leer('juego'), ahora);
      if (j.fallo && j.at === ahora.toISOString()) console.error(`  no se pudo descargar (${j.fallo}); se conserva lo anterior`);
      guardar('juego', j);
    }
    guardar(dep, pronosticar(dep, datos, ahora, leer('temporada-anterior')?.matches, dep === 'futbol' ? leer('juego') : null));
  } catch (e) { fallo = true; console.error(`${dep}: error, ${e.message}. Se conservan los datos anteriores.`); }
}
const detalle = process.env.API_FOOTBALL_KEY?.trim();
if (detalle && leer('futbol')?.mode === 'real') {
  console.log('estadísticas de partidos: descargando…');
  try { await detalles(detalle, leer('futbol'), leer('jugadores')?.players ?? {}); }
  catch (e) { fallo = true; console.error(`estadísticas de partidos: ${e.message}. Se conserva lo guardado.`); }
}
if (fallo) process.exitCode = 1;
