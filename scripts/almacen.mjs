import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ajustarFutbol, predecirFutbol } from '../public/js/modelo-futbol.js';
import { parteMitad } from '../public/js/analisis.js';
import { predecirJuego } from '../public/js/modelo-juego.js';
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
export function pronosticar(dep, datos, ahora = new Date(), previos = [], juego = null) {
  const base = dep === 'futbol' ? [...previos, ...datos.matches] : datos.matches;
  const t = +ahora, at = ahora.toISOString(), ajustes = {}, mitades = {};
  for (const m of datos.matches) {
    const d = +new Date(m.d);
    if (m.s !== 'prog' || d <= t || d > t + HORIZONTE) continue;
    const pr = dep === 'futbol'
      ? predecirFutbol(ajustes[m.c] ??= ajustarFutbol(base, m.c, ahora), m.h, m.a)
      : predecirNba(ajustes.nba ??= ajustarNba(base, ahora), m.h, m.a);
    if (dep === 'futbol') pr.mt = mitades[m.c] ??= Math.round(parteMitad(base, m.c) * 1e4) / 1e4;
    const j = dep === 'futbol' && predecirJuego(juego, m);
    datos.predictions[m.id] = { at, ...pr, ...(j && { j }) };
  }
  return datos;
}

/** Repite la temporada ya jugada, día a día y sin mirar al futuro, para medir el modelo. No son pronósticos publicados. */
export function validar(datos, previos = []) {
  const base = [...previos, ...datos.matches], cache = {}, tr = [0.33, 0.4, 0.5, 0.6, 0.7, 1.01].map(() => [0, 0, 0]);
  let n = 0, ok = 0, casa = 0, error = 0, g25 = 0, p25 = 0, am = 0, pam = 0;
  for (const m of datos.matches) {
    if (m.s !== 'fin') continue;
    const dia = m.d.slice(0, 10);
    const pr = predecirFutbol(cache[m.c + dia] ??= ajustarFutbol(base, m.c, `${dia}T00:00:00.000Z`), m.h, m.a);
    const r = m.hg > m.ag ? 0 : m.hg === m.ag ? 1 : 2, x = Math.max(...pr.p), acierto = pr.p.indexOf(x) === r;
    const t = tr[[0.4, 0.5, 0.6, 0.7, 1.01].findIndex(c => x < c)];
    n++; ok += acierto; casa += r === 0; error -= Math.log(pr.p[r]);
    t[0]++; t[1] += x; t[2] += acierto;
    p25 += pr.o25; g25 += m.hg + m.ag > 2; pam += pr.btts; am += m.hg > 0 && m.ag > 0;
  }
  if (!n) return null;
  return { n, ok, casa, error: error / n, o25: [p25 / n, g25 / n], btts: [pam / n, am / n], tramos: tr.slice(0, 5).map(([c, p, a]) => [c, c ? p / c : null, c ? a / c : null]) };
}
