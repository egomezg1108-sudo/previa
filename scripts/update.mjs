// Descarga datos reales y guarda pronósticos. Sin clave, ese deporte se queda como está.
import { existsSync } from 'node:fs';
import { leer, guardar, pronosticar } from './almacen.mjs';
import { COMPETICIONES, partidoFutbol, partidoNba } from './fuentes.mjs';

if (existsSync('.env')) process.loadEnvFile('.env');
const espera = ms => new Promise(r => setTimeout(r, ms));

function cliente(headers, pausa) {
  let ultima = 0;
  return async function pedir(url, reintento = true) {
    await espera(Math.max(0, ultima + pausa - Date.now()));
    ultima = Date.now();
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
    if (r.status === 429 && reintento) { await espera(61000); return pedir(url, false); }
    if (!r.ok) throw new Error(`respuesta ${r.status}`);
    return r.json();
  };
}
const vacio = () => ({ mode: 'real', competitions: [], teams: {}, matches: [], predictions: {} });
const base = dep => { const d = leer(dep); return d?.mode === 'real' ? d : vacio(); }; // nunca mezcla ejemplo y real

async function futbol(clave) {
  const pedir = cliente({ 'X-Auth-Token': clave }, 6500);
  const datos = base('futbol');
  let bien = 0;
  for (const [id, nombre] of Object.entries(COMPETICIONES)) {
    try {
      const { matches } = await pedir(`https://api.football-data.org/v4/competitions/${id}/matches`);
      const nuevos = [];
      for (const x of matches) {
        const m = partidoFutbol(x, id);
        if (!m) continue;
        nuevos.push(m);
        for (const t of [x.homeTeam, x.awayTeam]) datos.teams[`f${t.id}`] = { n: t.shortName ?? t.name, k: t.tla ?? t.name.slice(0, 3).toUpperCase() };
      }
      if (!nuevos.length) throw new Error('sin partidos');
      const ids = new Set(nuevos.map(m => m.id));
      // Conserva partidos anteriores que tengan pronóstico, para no perder el historial.
      datos.matches = [...datos.matches.filter(m => !ids.has(m.id) && (m.c !== id || (m.s === 'fin' && datos.predictions[m.id]))), ...nuevos];
      if (!datos.competitions.some(c => c.id === id)) datos.competitions.push({ id, n: nombre });
      bien++;
      console.log(`  ${nombre}: ${nuevos.length} partidos`);
    } catch (e) { console.error(`  ${nombre}: no se pudo actualizar (${e.message}); se conserva lo anterior`); }
  }
  if (!bien) throw new Error('ninguna competición respondió');
  return datos;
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
    guardar(dep, pronosticar(dep, datos, ahora));
  } catch (e) { fallo = true; console.error(`${dep}: error, ${e.message}. Se conservan los datos anteriores.`); }
}
if (fallo) process.exitCode = 1;
