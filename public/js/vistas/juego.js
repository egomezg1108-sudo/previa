// Córners, tarjetas, faltas y tiros: medias de la temporada y probabilidades de los próximos partidos.
import { esc, num, pct } from '../util.js';
import { superar, factorRival, PREVISTAS } from '../modelo-juego.js';
import { JUG, MIN_PARTIDOS, esperarJugador, probMas } from '../modelo-jugador.js';
import * as C from '../componentes.js';
const { titulo, nom } = C;

export const CITA = '<a href="https://www.football-data.co.uk/" rel="noopener" target="_blank">football-data.co.uk</a>';
export const NOMBRE = { tiros: 'Tiros', puerta: 'Tiros a puerta', corners: 'Córners', faltas: 'Faltas', tarjetas: 'Tarjetas', paradas: 'Paradas' };
const LINEAS = { corners: [[7.5, 8.5, 9.5, 10.5, 11.5], [3.5, 4.5, 5.5]], tarjetas: [[2.5, 3.5, 4.5, 5.5], [1.5, 2.5]], faltas: [[19.5, 22.5, 25.5, 28.5], [9.5, 12.5]], paradas: [[], [1.5, 2.5, 3.5, 4.5]] };

export function probJuego(D, m, j, J) {
  if (!j || !J.fi) return '';
  return `<div class="dos">${PREVISTAS.filter(k => j[k] && J.fi[k]).map(k => {
    const [h, a] = j[k], [ft, fe] = J.fi[k], n = NOMBRE[k].toLowerCase(), eq = (id, x, cl) => `<div class="meds"><h3>${k === 'paradas' ? 'Portería de ' : ''}${nom(D, id)}: ${num(x, 1)}</h3>${LINEAS[k][1].map(l => C.medidor(`Más de ${num(l, 1)}`, superar(x, fe, l), cl)).join('')}</div>`;
    return `<section class="panel">${titulo(NOMBRE[k], 'modelo')}<p class="frase">Esperamos <strong>${num(h + a, 1)}</strong> ${n}.</p>${LINEAS[k][0].length ? '<div class="meds"><h3>En total</h3>' : ''}${LINEAS[k][0].map(l => C.medidor(`Más de ${num(l, 1)}`, superar(h + a, ft, l))).join('')}${LINEAS[k][0].length ? '</div>' : ''}${eq(m.h, h, 'l')}${eq(m.a, a, 'v')}</section>`;
  }).join('')}</div><p class="nota">Tarjetas suma amarillas y rojas. Las paradas se calculan como tiros a puerta recibidos menos goles encajados. No tenemos en cuenta quién arbitra ni las alineaciones. Calculado con estadísticas de ${CITA}. <a href="#/aciertos/futbol">Cómo de bien acierta</a></p>`;
}

export function mediasEquipo(D, e) {
  if (!e?.n) return '';
  const v = x => (x == null ? '–' : num(x, 1));
  return `<section class="panel">${titulo('Tiros, córners y tarjetas', 'dato')}<div class="scroll"><table><caption>Media por partido en ${D.comp[e.c]?.n ?? 'su liga'}, ${e.n} partidos</caption><thead><tr><th scope="col">Estadística</th><th scope="col">Equipo</th><th scope="col">Rivales</th><th scope="col">En casa</th><th scope="col">Fuera</th></tr></thead><tbody>${Object.entries(NOMBRE).filter(([k]) => e[k]).map(([k, n]) => `<tr><th scope="row">${n}</th><td><strong>${v(e[k][0])}</strong></td><td>${v(e[k][1])}</td><td>${v(e[k][2])}</td><td>${v(e[k][3])}</td></tr>`).join('')}</tbody></table></div><p class="nota">«En casa» y «Fuera» son cifras del equipo. Datos de ${CITA}.</p></section>`;
}

export function mediasCara(D, a, b, J) {
  const A = J.equipos?.[a], B = J.equipos?.[b];
  if (!A || !B) return '';
  return `<section class="panel">${titulo('Tiros, córners y tarjetas', 'dato')}<div class="leyenda"><span><i class="b1"></i>${nom(D, a)}</span><span><i class="b2"></i>${nom(D, b)}</span></div><div class="dos"><div><h3 class="sub">A favor, por partido</h3>${C.cara(Object.entries(NOMBRE).filter(([k]) => A[k] && B[k]).map(([k, n]) => [n, A[k][0], B[k][0]]))}</div><div><h3 class="sub">De sus rivales, por partido</h3>${C.cara(Object.entries(NOMBRE).filter(([k]) => A[k] && B[k]).map(([k, n]) => [n, A[k][1], B[k][1]]))}</div></div><p class="nota">Partidos de liga de esta temporada: ${A.n} y ${B.n}. Datos de ${CITA}.</p></section>`;
}

export function pruebaJuego(J) {
  if (!J.validacion?.corners) return '';
  const T = ['Menos de 40%', '40–50%', '50–60%', 'Más de 60%'];
  return `<section>${titulo('Córners, tarjetas, faltas y paradas: prueba con partidos ya jugados', 'estimacion')}<p class="nota">Simulación con ${J.validacion.corners.n.toLocaleString('es-ES')} partidos de esta temporada, sin que el modelo viera el futuro. No son pronósticos publicados.</p><div class="dos">${PREVISTAS.filter(k => J.validacion[k]).map(k => {
    const v = J.validacion[k], mej = (1 - v.error / v.base) * 100;
    return `<div class="panel lote"><h3>Más de ${num(v.l, 1)} ${NOMBRE[k].toLowerCase()}${k === 'paradas' ? ' de una portería' : ''}</h3><table><thead><tr><th scope="col">Probabilidad</th><th scope="col">${k === 'paradas' ? 'Porterías' : 'Partidos'}</th><th scope="col">Previsto</th><th scope="col">Ocurrió</th></tr></thead><tbody>${v.tramos.map(([n, p, r], i) => (n ? `<tr><th scope="row">${T[i]}</th><td>${n}</td><td>${pct(p)}</td><td><strong>${pct(r)}</strong></td></tr>` : '')).join('')}</tbody></table><p class="nota">${mej > 0 ? `Su error es un ${num(mej, 1)}% menor que usar solo la media de la liga${mej < 3 ? ': una ventaja pequeña' : ''}.` : 'No mejora a la media de la liga.'}</p></div>`;
  }).join('')}</div></section>`;
}

const LINEA_POR = [1.5, 2.5, 3.5, 4.5];
/** Paradas, tiros y faltas del próximo partido de un jugador, siempre "si es titular". */
export function probJugadorJuego(D, m, id, pos, filas, pr, J) {
  const lado = m.h === id ? 0 : 1;
  if (pos === 'POR') {
    const x = pr?.j?.paradas?.[lado];
    return x == null || !J.fi?.paradas ? '' : `<section class="panel">${titulo('Paradas', 'estimacion')}<p class="frase">Si juega el partido entero, esperamos <strong>${num(x, 1)}</strong> paradas.</p><div class="meds">${LINEA_POR.map(l => C.medidor(`Más de ${num(l, 1)}`, superar(x, J.fi.paradas[1], l))).join('')}</div><p class="nota">Depende de cuánto tira el rival y cuánto deja tirar su equipo, no de su nivel personal. Vale para cualquier portero que juegue. Calculado con estadísticas de ${CITA}.</p></section>`;
  }
  if (!JUG.tiros.ritmo[pos]) return '';
  const xs = (filas ?? []).map(x => [x[1], x[2]]), cs = Object.keys(JUG).map(k => [k, esperarJugador(xs, k, pos, factorRival(J, m, id, k))]);
  if (cs.every(([, x]) => x == null)) return `<section class="panel">${titulo('Tiros y faltas', 'estimacion')}<p class="corta">Datos insuficientes: tenemos ${xs.length} de los ${MIN_PARTIDOS} partidos que hacen falta para calcular sus probabilidades.</p></section>`;
  return cs.filter(([, x]) => x != null).map(([k, x]) => `<section class="panel">${titulo(k === 'tiros' ? 'Tiros' : 'Faltas cometidas', 'estimacion')}<p class="frase">Si es titular, esperamos <strong>${num(x, 1)}</strong> ${k}.</p><div class="meds">${JUG[k].lineas.map(l => C.medidor(`${Math.ceil(l)} o más`, probMas(x, k, l))).join('')}</div><p class="nota">Con ${xs.length} partidos guardados, su posición y el rival. En la prueba con partidos antiguos, la ventaja frente a usar solo la media de su posición fue pequeña.</p></section>`).join('');
}

/** Tabla de tiros y faltas esperados de los jugadores de un equipo antes del partido. */
export function tablaJuego(D, m, id, e, players, J) {
  const fs = Object.entries(e?.j ?? {}).map(([pid, xs]) => ({ pid, p: players[pid], n: xs.length, x: Object.keys(JUG).map(k => esperarJugador(xs.map(y => [y[1], y[2]]), k, players[pid]?.p, factorRival(J, m, id, k))) })).filter(f => f.x[0] != null).sort((a, b) => b.x[0] - a.x[0]);
  if (!fs.length) return '';
  const c = (x, k, l) => (x == null ? '–' : pct(probMas(x, k, l)));
  return `<section class="panel">${titulo(`Tiros y faltas de ${nom(D, id)}`, 'estimacion')}<div class="scroll"><table class="fija"><thead><tr><th scope="col">Si es titular</th><th scope="col">1+ tiro</th><th scope="col">2+ tiros</th><th scope="col">3+ tiros</th><th scope="col">1+ falta</th><th scope="col">2+ faltas</th></tr></thead><tbody>${fs.map(({ pid, p, x: [t, f] }) => `<tr><td><a href="#/jugador/futbol/${esc(pid)}">${esc(p.n)}</a></td><td>${c(t, 'tiros', 0.5)}</td><td>${c(t, 'tiros', 1.5)}</td><td>${c(t, 'tiros', 2.5)}</td><td>${c(f, 'faltas', 0.5)}</td><td>${c(f, 'faltas', 1.5)}</td></tr>`).join('')}</tbody></table></div></section>`;
}
