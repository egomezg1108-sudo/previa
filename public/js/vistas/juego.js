// Córners, tarjetas, faltas y tiros: medias de la temporada y probabilidades de los próximos partidos.
import { num, pct } from '../util.js';
import { superar, PREVISTAS } from '../modelo-juego.js';
import * as C from '../componentes.js';
const { titulo, nom } = C;

export const CITA = '<a href="https://www.football-data.co.uk/" rel="noopener" target="_blank">football-data.co.uk</a>';
export const NOMBRE = { tiros: 'Tiros', puerta: 'Tiros a puerta', corners: 'Córners', faltas: 'Faltas', tarjetas: 'Tarjetas' };
const LINEAS = { corners: [[7.5, 8.5, 9.5, 10.5, 11.5], [3.5, 4.5, 5.5]], tarjetas: [[2.5, 3.5, 4.5, 5.5], [1.5, 2.5]], faltas: [[19.5, 22.5, 25.5, 28.5], [9.5, 12.5]] };

export function probJuego(D, m, j, J) {
  if (!j || !J.fi) return '';
  return `<div class="tres">${PREVISTAS.map(k => {
    const [h, a] = j[k], [ft, fe] = J.fi[k], n = NOMBRE[k].toLowerCase(), eq = (id, x, cl) => `<div class="meds"><h3>${nom(D, id)}: ${num(x, 1)}</h3>${LINEAS[k][1].map(l => C.medidor(`Más de ${num(l, 1)}`, superar(x, fe, l), cl)).join('')}</div>`;
    return `<section class="panel">${titulo(NOMBRE[k], 'modelo')}<p class="frase">Esperamos <strong>${num(h + a, 1)}</strong> ${n}.</p><div class="meds"><h3>En total</h3>${LINEAS[k][0].map(l => C.medidor(`Más de ${num(l, 1)}`, superar(h + a, ft, l))).join('')}</div>${eq(m.h, h, 'l')}${eq(m.a, a, 'v')}</section>`;
  }).join('')}</div><p class="nota">Tarjetas suma amarillas y rojas. No tenemos en cuenta quién arbitra ni las alineaciones. Calculado con estadísticas de ${CITA}. <a href="#/aciertos/futbol">Cómo de bien acierta</a></p>`;
}

export function mediasEquipo(D, e) {
  if (!e?.n) return '';
  const v = x => (x == null ? '–' : num(x, 1));
  return `<section class="panel">${titulo('Tiros, córners y tarjetas', 'dato')}<div class="scroll"><table><caption>Media por partido en ${D.comp[e.c]?.n ?? 'su liga'}, ${e.n} partidos</caption><thead><tr><th scope="col">Estadística</th><th scope="col">Equipo</th><th scope="col">Rivales</th><th scope="col">En casa</th><th scope="col">Fuera</th></tr></thead><tbody>${Object.entries(NOMBRE).map(([k, n]) => `<tr><th scope="row">${n}</th><td><strong>${v(e[k][0])}</strong></td><td>${v(e[k][1])}</td><td>${v(e[k][2])}</td><td>${v(e[k][3])}</td></tr>`).join('')}</tbody></table></div><p class="nota">«En casa» y «Fuera» son cifras del equipo. Datos de ${CITA}.</p></section>`;
}

export function mediasCara(D, a, b, J) {
  const A = J.equipos?.[a], B = J.equipos?.[b];
  if (!A || !B) return '';
  return `<section class="panel">${titulo('Tiros, córners y tarjetas', 'dato')}<div class="leyenda"><span><i class="b1"></i>${nom(D, a)}</span><span><i class="b2"></i>${nom(D, b)}</span></div><div class="dos"><div><h3 class="sub">A favor, por partido</h3>${C.cara(Object.entries(NOMBRE).map(([k, n]) => [n, A[k][0], B[k][0]]))}</div><div><h3 class="sub">De sus rivales, por partido</h3>${C.cara(Object.entries(NOMBRE).map(([k, n]) => [n, A[k][1], B[k][1]]))}</div></div><p class="nota">Partidos de liga de esta temporada: ${A.n} y ${B.n}. Datos de ${CITA}.</p></section>`;
}

export function pruebaJuego(J) {
  if (!J.validacion?.corners) return '';
  const T = ['Menos de 40%', '40–50%', '50–60%', 'Más de 60%'];
  return `<section>${titulo('Córners, tarjetas y faltas: prueba con partidos ya jugados', 'estimacion')}<p class="nota">Simulación con ${J.validacion.corners.n.toLocaleString('es-ES')} partidos de esta temporada, sin que el modelo viera el futuro. No son pronósticos publicados.</p><div class="tres">${PREVISTAS.map(k => {
    const v = J.validacion[k], mej = (1 - v.error / v.base) * 100;
    return `<div class="panel lote"><h3>Más de ${num(v.l, 1)} ${NOMBRE[k].toLowerCase()}</h3><table><thead><tr><th scope="col">Probabilidad</th><th scope="col">Partidos</th><th scope="col">Previsto</th><th scope="col">Ocurrió</th></tr></thead><tbody>${v.tramos.map(([n, p, r], i) => (n ? `<tr><th scope="row">${T[i]}</th><td>${n}</td><td>${pct(p)}</td><td><strong>${pct(r)}</strong></td></tr>` : '')).join('')}</tbody></table><p class="nota">${mej > 0 ? `Su error es un ${num(mej, 1)}% menor que usar solo la media de la liga${mej < 3 ? ': una ventaja pequeña' : ''}.` : 'No mejora a la media de la liga.'}</p></div>`;
  }).join('')}</div></section>`;
}
