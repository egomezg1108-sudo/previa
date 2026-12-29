// Datos de EJEMPLO: equipos inventados y resultados simulados. Nunca sustituye datos reales.
import { fileURLToPath } from 'node:url';
import { leer, guardar, pronosticar } from './almacen.mjs';
import { ajustarFutbol, predecirFutbol } from '../public/js/modelo-futbol.js';
import { ajustarNba, predecirNba } from '../public/js/modelo-nba.js';

const DIA = 864e5;
function azar(semilla) {
  const u = () => { semilla = (semilla + 0x6d2b79f5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const g = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  const pois = l => { let k = 0, p = u(); const L = Math.exp(-l); while (p > L) { k++; p *= u(); } return k; };
  return { u, g, pois };
}
const LIGAS = [
  ['D1', 'Liga Ejemplo Norte', 'Atlético Ribera|CD Montealto|Puerto Azul|Unión Valdemar|Deportivo Almenara|Peñaclara CF|Real Encinar|Sporting Marisma|Villa del Faro|CF Tresolmos|Olímpico Lagar|Rápido de Brañas'],
  ['D2', 'Liga Ejemplo Sur', 'Northbridge Town|Ashcombe United|Kelford Rovers|Marlow Vale|Eastmere City|Harrowgate FC|Stonewick|Bramley Park|Oakhurst Albion|Westerby|Redmoor Athletic|Thornbury Vale'],
];
const NBA = 'Boreal Bay Tides|Lakehurst Lanterns|Port Arden Anchors|Granite City Rams|Hollis Harbor Gulls|Maple Falls Millers|Dunmore Drifters|Ironwood Forge|Mesa Verde Scouts|Silver Pass Lynx|Redwood Coast Waves|Cactus Flats Heatwave|Sierra Alta Condors|Prairie Junction Express|Juniper Valley Foxes|Coral Desert Suns'.split('|');
const sigla = n => n.replace(/^(CD|CF|FC|Real|Atlético|Deportivo|Unión|Sporting|Olímpico|Rápido de) /, '').normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();

export function demoFutbol(ahora) {
  const z = azar(11), hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const datos = { mode: 'ejemplo', updatedAt: ahora.toISOString(), competitions: [], teams: {}, matches: [], predictions: {} };
  LIGAS.forEach(([c, n, lista], li) => {
    datos.competitions.push({ id: c, n });
    const ids = lista.split('|').map((nombre, i) => { const id = `${c}-${i}`; datos.teams[id] = { n: nombre, k: sigla(nombre) }; return id; });
    const fz = Object.fromEntries(ids.map(id => [id, { a: Math.exp(z.g() * 0.28), d: Math.exp(z.g() * 0.24) }]));
    const N = ids.length;
    for (let r = 0; r < 2 * (N - 1); r++) for (let k = 0; k < N / 2; k++) {
      const q = r % (N - 1);
      const x = k === 0 ? N - 1 : (q + k) % (N - 1), y = (q + N - 1 - k) % (N - 1);
      let [h, a] = (k + q) % 2 ? [ids[x], ids[y]] : [ids[y], ids[x]];
      if (r >= N - 1) [h, a] = [a, h];
      const d = new Date(hoy); d.setDate(d.getDate() + (r - 15) * 6 + li * 3 + Math.floor(k / 2)); d.setHours(k % 2 ? 21 : 18, k % 2 ? 0 : 30);
      const hg = z.pois(1.5 * fz[h].a * fz[a].d), ag = z.pois(1.15 * fz[a].a * fz[h].d);
      const fin = +d + 2 * 36e5 < +ahora, vivo = !fin && d <= ahora;
      datos.matches.push({ id: `${c}-${r}-${k}`, c, d: d.toISOString(), h, a, r: r + 1, lg: true, s: fin ? 'fin' : vivo ? 'vivo' : 'prog', ...(fin && { hg, ag }) });
    }
  });
  return conPasado('futbol', datos, ahora);
}

export function demoNba(ahora) {
  const z = azar(23), hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const datos = { mode: 'ejemplo', updatedAt: ahora.toISOString(), competitions: [{ id: 'NBA', n: 'NBA' }], teams: {}, matches: [], predictions: {} };
  const ids = NBA.map((n, i) => { const id = `N-${i}`; datos.teams[id] = { n, k: sigla(n), z: i < 8 ? 'Este' : 'Oeste' }; return id; });
  const fz = Object.fromEntries(ids.map(id => [id, { a: z.g() * 3.8, d: z.g() * 3.4 }]));
  for (let dia = -66; dia <= 10; dia++) {
    const orden = [...ids].map(id => [z.u(), id]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
    for (let k = 0; k < 4; k++) {
      const h = orden[2 * k], a = orden[2 * k + 1];
      const d = new Date(hoy); d.setDate(d.getDate() + dia); d.setHours(19 + k, k % 2 ? 30 : 0);
      const hg = Math.round(115.2 + fz[h].a - fz[a].d + z.g() * 11), ag0 = Math.round(112.8 + fz[a].a - fz[h].d + z.g() * 11);
      const ag = ag0 === hg ? ag0 - 1 : ag0;
      const fin = +d + 2.5 * 36e5 < +ahora, vivo = !fin && d <= ahora;
      datos.matches.push({ id: `N${dia + 66}-${k}`, c: 'NBA', d: d.toISOString(), h, a, lg: true, s: fin ? 'fin' : vivo ? 'vivo' : 'prog', ...(fin && { hg, ag }) });
    }
  }
  return conPasado('nba', datos, ahora);
}

// Pronósticos pasados simulados: cada uno solo ve partidos terminados hasta la víspera.
function conPasado(dep, datos, ahora) {
  const inicio = Math.min(...datos.matches.map(m => +new Date(m.d))) + 24 * DIA;
  for (const m of datos.matches) {
    const d = +new Date(m.d);
    if (m.s === 'prog' || d < inicio) continue;
    const antes = new Date(d - 12 * 36e5);
    const pr = dep === 'futbol' ? predecirFutbol(ajustarFutbol(datos.matches, m.c, antes), m.h, m.a) : predecirNba(ajustarNba(datos.matches, antes), m.h, m.a);
    datos.predictions[m.id] = { at: antes.toISOString(), ...pr };
  }
  return pronosticar(dep, datos, ahora);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ahora = new Date(), siHaceFalta = process.argv.includes('--si-hace-falta');
  const real = ['futbol', 'nba'].filter(d => leer(d)?.mode === 'real');
  if (real.length) console.log(`Hay datos reales (${real.join(', ')}): no se crean ejemplos`);
  else for (const [dep, crear] of [['futbol', demoFutbol], ['nba', demoNba]]) {
    const previo = leer(dep);
    if (siHaceFalta && previo && new Date(previo.updatedAt).toDateString() === ahora.toDateString()) continue;
    guardar(dep, crear(ahora));
    console.log(`${dep}: datos de ejemplo creados`);
  }
}
