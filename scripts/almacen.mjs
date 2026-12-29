import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ajustarFutbol, predecirFutbol } from '../public/js/modelo-futbol.js';
import { ajustarNba, predecirNba } from '../public/js/modelo-nba.js';

const dir = fileURLToPath(new URL('../public/data/', import.meta.url));
export const leer = dep => {
  try { return JSON.parse(readFileSync(`${dir}${dep}.json`, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; } // un archivo dañado no se sobrescribe en silencio
};
export function guardar(dep, datos) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}${dep}.json.tmp`, JSON.stringify(datos));
  renameSync(`${dir}${dep}.json.tmp`, `${dir}${dep}.json`);
  // Lista de deportes que la web debe mostrar. En cuanto uno es real, los de ejemplo se ocultan.
  const hay = ['futbol', 'nba'].filter(d => leer(d)), reales = hay.filter(d => leer(d).mode === 'real');
  writeFileSync(`${dir}deportes.json`, JSON.stringify(reales.length ? reales : hay));
}

const HORIZONTE = 8 * 864e5;
/** Crea o renueva pronósticos de partidos por jugar. Los ya empezados no se tocan nunca. */
export function pronosticar(dep, datos, ahora = new Date()) {
  const t = +ahora, at = ahora.toISOString(), ajustes = {};
  for (const m of datos.matches) {
    const d = +new Date(m.d);
    if (m.s !== 'prog' || d <= t || d > t + HORIZONTE) continue;
    const pr = dep === 'futbol'
      ? predecirFutbol(ajustes[m.c] ??= ajustarFutbol(datos.matches, m.c, ahora), m.h, m.a)
      : predecirNba(ajustes.nba ??= ajustarNba(datos.matches, ahora), m.h, m.a);
    datos.predictions[m.id] = { at, ...pr };
  }
  return datos;
}
