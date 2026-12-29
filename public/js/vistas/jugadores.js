import { esc, pct, num, botonFav, corta, larga, pais } from '../util.js';
import { resumenEquipo, probJugador } from '../analisis.js';
import { jugadores as cargarJ, detalleEquipo, rendimientos, juego } from '../datos.js';
import { rendimiento } from './detalle.js';
import { lineas } from '../graficos.js';
import { tablaJug } from './ligas.js';
import { probJugadorJuego } from './juego.js';
import { J as COL } from '../detalle.js';
import * as C from '../componentes.js';
const { titulo, nom } = C;

const ORDEN = { goles: ['Goles', x => x.g], asistencias: ['Asistencias', x => x.a ?? -1], media: ['Goles por partido', x => (x.pj >= 5 ? x.g / x.pj : -1)] };
// Estas listas salen de los partidos guardados, no de toda la temporada.
const CAMPO = { tiros: 'Tiros', puerta: 'Tiros a puerta', faltas: 'Faltas cometidas', paradas: 'Paradas', entradas: 'Entradas', clave: 'Pases clave' };
export async function jugadores(D, [comp, pos, orden]) {
  const J = await cargarJ(), R = await rendimientos();
  if (!J.lista.length) return C.vacio('Las estadísticas de jugadores aún no están disponibles.');
  if (!D.comp[comp]) comp = 'todas';
  if (!C.POSICION[pos]) pos = 'todas';
  if (!Object.hasOwn(ORDEN, orden ?? '') && !Object.hasOwn(CAMPO, orden ?? '')) orden = 'goles';
  const campo = CAMPO[orden], f = ORDEN[campo ? 'goles' : orden][1], xs = J.lista.filter(x => (comp === 'todas' || x.c === comp) && (pos === 'todas' || x.j?.p === pos) && f(x) >= 0).sort((a, b) => f(b) - f(a) || b.g - a.g || a.pj - b.pj).slice(0, 100);
  const op = (v, t, s) => `<option value="${v}"${v === s ? ' selected' : ''}>${t}</option>`;
  return `<header class="cabp"><h1>Jugadores</h1><p>Goles, asistencias y penaltis de esta temporada. Usa el buscador para encontrar a cualquiera de los ${Object.keys(J.players).length.toLocaleString('es-ES')} jugadores.</p></header>
  <div class="filtros"><select aria-label="Competición" data-ir="#/jugadores/futbol/{v}/${pos}/${orden}">${op('todas', 'Todas las competiciones', comp)}${D.competitions.map(c => op(c.id, esc(c.n), comp)).join('')}</select>
    <select aria-label="Posición" data-ir="#/jugadores/futbol/${comp}/{v}/${orden}">${op('todas', 'Todas las posiciones', pos)}${Object.entries(C.POSICION).map(([k, t]) => op(k, t, pos)).join('')}</select>
    <div class="chips" role="group" aria-label="Ordenar por">${Object.entries(ORDEN).map(([k, [t]]) => `<a class="chip" href="#/jugadores/futbol/${comp}/${pos}/${k}"${k === orden ? ' aria-current="true"' : ''}>${t}</a>`).join('')}${Object.keys(R).length ? Object.entries(CAMPO).map(([k, t]) => `<a class="chip" href="#/jugadores/futbol/${comp}/${pos}/${k}"${k === orden ? ' aria-current="true"' : ''}>${t}</a>`).join('') : ''}</div></div>
  ${campo ? listaCampo(D, J, R, campo, comp, pos) : `<section class="panel">${titulo(ORDEN[orden][0], 'dato')}${orden === 'media' ? '<p class="nota">Solo jugadores con 5 partidos o más.</p>' : ''}${tablaJug(D, xs)}</section>`}`;
}

function listaCampo(D, J, R, campo, comp, pos) {
  const i = COL[campo], enLiga = new Set(D.matches.filter(m => m.c === comp).flatMap(m => [m.h, m.a]));
  const xs = Object.entries(R).map(([id, [t, n, s]]) => ({ id, t, n, min: s[0], x: s[i], j: J.players[id] })).filter(x => x.x > 0 && x.j && (comp === 'todas' || enLiga.has(x.t)) && (pos === 'todas' || x.j.p === pos)).sort((a, b) => b.x - a.x || a.min - b.min).slice(0, 100);
  return `<section class="panel">${titulo(campo, 'dato')}<p class="corta">Solo cuenta los partidos que hemos guardado desde finales de diciembre de 2026, no toda la temporada.</p>${xs.length ? `<div class="scroll"><table><thead><tr><th scope="col">Jugador</th><th scope="col" class="iz ancho">Equipo</th><th scope="col">Partidos</th><th scope="col">Min.</th><th scope="col">Total</th><th scope="col">Por partido</th></tr></thead><tbody>${xs.map((x, k) => `<tr><td><span class="pos">${k + 1}</span><a href="#/jugador/futbol/${esc(x.id)}">${esc(x.j.n)}</a></td><td class="iz ancho">${C.enlaceEq(D, x.t)}</td><td>${x.n}</td><td>${x.min}</td><td><strong>${x.x}</strong></td><td>${num(x.x / x.n, 1)}</td></tr>`).join('')}</tbody></table></div><p class="nota">Datos de API-Football.</p>` : '<p class="nota">Aún no hay partidos guardados con estos filtros.</p>'}</section>`;
}

export async function jugador(D, [id]) {
  const J = await cargarJ(), p = J.players[id];
  if (!p) return C.vacio('No encontramos a este jugador.', '<a class="boton" href="#/jugadores/futbol">Ver jugadores</a>');
  const xs = J.lista.filter(x => x.id === id).sort((a, b) => (a.c === 'CL') - (b.c === 'CL') || (b.pj ?? 0) - (a.pj ?? 0)), x = xs[0], eq = x?.t ?? p.t;
  const edad = p.b ? Math.floor((Date.now() - new Date(p.b)) / 31557600000) : null;
  const prox = D.matches.find(m => (m.h === eq || m.a === eq) && C.porJugar(m)), pr = prox && D.predictions[prox.id];
  let est = '';
  if (prox) {
    const y = xs.find(q => q.c === prox.c), xg = pr?.xg[prox.h === eq ? 0 : 1], media = resumenEquipo(D.matches.filter(m => m.c === prox.c), eq).gf;
    const g = y && pr ? probJugador(y.g, y.pj, xg, media) : null, a = y && pr ? probJugador(y.a, y.pj, xg, media) : null;
    est = `<section class="panel">${titulo('Próximo partido', 'estimacion')}<div class="hoja">${C.fila(D, prox, true)}</div>${g != null ? `<div class="meds">${C.medidor('Marca, si juega', g)}${a != null ? C.medidor('Da una asistencia, si juega', a) : ''}</div><p class="nota">Combina su media de ${num(y.g / y.pj, 2)} goles por partido con los ${num(xg, 2)} goles que esperamos de su equipo (su media es ${num(media, 2)}). No sabemos si jugará ni cuántos minutos, y aún no hemos podido comprobar el acierto de esta estimación.</p>` : `<p class="corta">Datos insuficientes para estimar si marcará: ${pr ? 'hacen falta al menos 5 partidos y un gol en esta competición' : 'aún no hay pronóstico para este partido'}.</p>`}</section>`;
  }
  let rival = '';
  if (x?.pj >= 5 && p.p) {
    const g = J.lista.filter(q => q.c === x.c && q.j?.p === p.p && q.pj >= 5), per = f => g.filter(q => f(q) < f(x)).length / (g.length - 1 || 1);
    const m = [['Goles', q => q.g], ['Goles por partido', q => q.g / q.pj], ...(x.a != null ? [['Asistencias', q => q.a ?? 0]] : [])];
    if (g.length >= 10) rival = `<section class="panel">${titulo('Frente a su posición', 'dato')}<div class="meds">${m.map(([t, f]) => C.medidor(t, per(f))).join('')}</div><p class="nota">Porcentaje de jugadores a los que supera, entre ${g.length} de su posición que han marcado en ${esc(D.comp[x.c]?.n)} y han jugado 5 partidos o más.</p></section>`;
  }
  const h = x?.h ?? [], filas = (await detalleEquipo(eq))?.j[id], campo = rendimiento(D, filas), pj = prox ? probJugadorJuego(D, prox, eq, p.p, filas, pr, await juego()) : '';
  return `${C.migas([['Jugadores', '#/jugadores/futbol']])}<header class="cabp"><span class="avatar xl" aria-hidden="true">${esc(p.n.split(' ').map(s => s[0]).slice(0, 2).join(''))}</span><div><h1>${esc(p.n)}</h1><p>${[D.teams[eq] ? C.enlaceEq(D, eq) : '', p.p ? C.POSICION[p.p] : '', edad ? `${edad} años` : '', esc(pais(p.c))].filter(Boolean).join(' · ')}</p></div>${botonFav(`j:${id}`, p.n)}</header>
  <div class="lote">${xs.length ? `<section class="panel">${titulo('Esta temporada', 'dato')}<div class="scroll"><table><thead><tr><th scope="col">Competición</th><th scope="col"><abbr title="Partidos jugados">PJ</abbr></th><th scope="col">Goles</th><th scope="col">Asistencias</th><th scope="col">Penaltis</th><th scope="col">Goles por partido</th></tr></thead><tbody>${xs.map(q => `<tr><td><a href="#/liga/futbol/${q.c}/goleadores">${esc(D.comp[q.c]?.n)}</a></td><td>${q.pj ?? '–'}</td><td><strong>${q.g}</strong></td><td>${q.a ?? '–'}</td><td>${q.pen ?? '–'}</td><td>${q.pj ? num(q.g / q.pj, 2) : '–'}</td></tr>`).join('')}</tbody></table></div></section>` : '<p class="panel nota">La fuente solo publica estadísticas de jugadores que han marcado en la competición, y de este jugador no hay ninguna.</p>'}
  <div class="dos">${est}${rival}${pj}</div>
  ${campo}
  ${xs.length ? `<section class="panel">${titulo('Evolución', 'dato')}${h.length > 1 ? lineas({ series: [{ n: 'Goles', cl: 'l', y: h.map(q => q[2]) }, { n: 'Asistencias', cl: 'v', y: h.map(q => q[3] ?? 0) }], que: 'Goles y asistencias acumulados', x: { nombre: 'Fecha', de: i => corta(h[i][0]), eje: i => corta(h[i][0]) } }) : `<p class="nota">Empezamos a guardar su evolución el ${larga(h[0]?.[0] ?? Date.now())}. El gráfico aparecerá cuando cambien sus estadísticas.</p>`}</section>` : ''}
  <details class="falta"><summary>Qué falta en esta ficha</summary><p>${campo ? '' : 'Tiros, pases, entradas, duelos, faltas y tarjetas: los guardamos desde finales de diciembre de 2026, según juega cada partido. '}Fotografía y lesiones no están incluidas. <a href="#/cobertura/futbol">Ver la cobertura de datos</a></p></details></div>`;
}
