// Tiros y faltas de un jugador SI ES TITULAR. Parte de su ritmo por 90 minutos, lo acerca a la media
// de su posición cuando hay pocos partidos y lo ajusta al rival. Las paradas salen del modelo por equipo.
import { superar } from './modelo-juego.js';

export const MIN_PARTIDOS = 5, MIN_MINUTOS = 270;
/** `ritmo`: media por 90 minutos de cada posición; `freno`: partidos completos "neutros"; `fi`: dispersión. */
// Ritmos y freno medidos con los 38 partidos del Everton 2024-25 (301 titularidades). Los tiros a puerta no se publican:
// ahí la mejora frente a la media de la posición no quedó demostrada.
export const JUG = {
  tiros: { i: 1, freno: 10, fi: 1.09, ritmo: { DEF: 0.35, MED: 0.96, DEL: 1.72 }, lineas: [0.5, 1.5, 2.5] },
  faltas: { i: 12, freno: 10, fi: 1.001, ritmo: { DEF: 0.83, MED: 1.2, DEL: 1.36 }, lineas: [0.5, 1.5, 2.5] },
};
/** `filas`: [titular (1/0), estadísticas]. `rival`: factor del partido (1 = normal). Devuelve null si no hay base suficiente. */
export function esperarJugador(filas, clave, pos, rival = 1, J = JUG) {
  const { i, freno, ritmo } = J[clave], xs = filas.filter(([, v]) => v[0] > 0 && v[i] != null), min = xs.reduce((a, [, v]) => a + v[0], 0);
  if (!ritmo[pos] || xs.length < MIN_PARTIDOS || min < MIN_MINUTOS) return null;
  const n = min / 90, r = (xs.reduce((a, [, v]) => a + v[i], 0) + freno * ritmo[pos]) / (n + freno);
  const t = xs.filter(([tit]) => tit), minutos = (t.reduce((a, [, v]) => a + v[0], 0) + 3 * 80) / (t.length + 3);
  return r * minutos / 90 * Math.min(1.5, Math.max(0.67, rival));
}
export const probMas = (media, clave, linea, J = JUG) => superar(media, J[clave].fi, linea);
