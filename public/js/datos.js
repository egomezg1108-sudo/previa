// Carga de datos con memoria: cada archivo se pide una vez y se renueva solo si cambia.
const memoria = new Map();
async function json(f) {
  const r = await fetch(`data/${f}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${f}: ${r.status}`);
  return r.json();
}
const una = (k, f) => { if (!memoria.has(k)) memoria.set(k, f().catch(e => { memoria.delete(k); throw e; })); return memoria.get(k); };

export const NOMBRES = { futbol: 'Fútbol', nba: 'NBA' };
export const deportes = () => una('deportes', async () => (await json('deportes')).filter(d => Object.hasOwn(NOMBRES, d)));

function preparar(d, dep) {
  d.dep = dep;
  d.matches.sort((a, b) => a.d.localeCompare(b.d));
  d.por = Object.fromEntries(d.matches.map(m => [m.id, m]));
  d.comp = Object.fromEntries(d.competitions.map(c => [c.id, c]));
  return d;
}
export const cargar = dep => una(dep, async () => preparar(await json(dep), dep));
/** Temporada anterior: alimenta el modelo del comparador y el historial entre equipos. */
export const anterior = () => una('anterior', async () => { try { return (await json('temporada-anterior')).matches; } catch { return []; } });
export const jugadores = () => una('jugadores', async () => {
  let d; try { d = await json('jugadores'); } catch { return { players: {}, stats: {}, lista: [], vacio: true }; }
  // Una fila por jugador y competición con estadísticas publicadas.
  d.lista = Object.entries(d.stats).flatMap(([c, s]) => Object.entries(s.de).map(([id, x]) => ({ id, c, t: x.t, pj: x.v[0], g: x.v[1], a: x.v[2], pen: x.v[3], h: x.h, j: d.players[id] })));
  return d;
});

/** Córners, tarjetas, faltas y tiros: fuerza y medias por equipo (football-data.co.uk). */
export const juego = () => una('juego', async () => { try { return await json('juego'); } catch { return {}; } });

/** Partidos con estadísticas detalladas guardadas. */
export const detalles = () => una('detalles', async () => { try { const d = await json('detalles'); return { desde: d.desde, ids: new Set(d.ids), equipos: new Set(Object.values(d.eq)) }; } catch { return { desde: null, ids: new Set(), equipos: new Set() }; } });
/** Totales por jugador de los partidos guardados. */
export const rendimientos = () => una('rendimiento', async () => { try { return await json('rendimiento'); } catch { return {}; } });
export const detallePartido = async id => ((await detalles()).ids.has(id) ? una(`partidos/${id}`, () => json(`partidos/${id}`)) : null);
export const detalleEquipo = async id => ((await detalles()).equipos.has(id) ? una(`equipos/${id}`, () => json(`equipos/${id}`)) : null);

/** Devuelve true si hay datos nuevos y ya están en memoria. */
export async function renovar(dep) {
  const viejo = await cargar(dep), nuevo = preparar(await json(dep), dep);
  if (nuevo.updatedAt === viejo.updatedAt) return false;
  memoria.set(dep, Promise.resolve(nuevo));
  for (const k of memoria.keys()) if (k === 'jugadores' || k === 'detalles' || k === 'juego' || k === 'rendimiento' || k.startsWith('equipos/')) memoria.delete(k);
  return true;
}
