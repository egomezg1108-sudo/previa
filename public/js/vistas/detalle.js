// Estadísticas, alineaciones y jugadores de partidos guardados. Todo son datos de la fuente, sin cálculos del modelo.
import { esc, num, corta, larga } from '../util.js';
import { EQUIPO, J, medias, sumas } from '../detalle.js';
import { lineas } from '../graficos.js';
import * as C from '../componentes.js';
const { titulo, nom } = C;
const v = (x, d = 0) => (x == null ? '–' : num(x, d));
const jug = p => (p.id ? `<a href="#/jugador/futbol/${esc(p.id)}">${esc(p.n)}</a>` : esc(p.n));
const FUENTE = '<p class="nota">Datos de API-Football. Un guion significa que la fuente no dio ese dato.</p>';

const EV = { gol: 'Gol', penalti: 'Gol de penalti', propia: 'Gol en propia', amarilla: 'Amarilla', roja: 'Roja', cambio: 'Cambio' };
const eventos = d => `<ol class="evs">${d.ev.map(e => `<li class="${e.l} e-${e.t}"><b>${e.m}${e.x ? `+${e.x}` : ''}′</b><div><strong>${EV[e.t]}</strong> ${e.t === 'cambio' ? `entra ${esc(e.b ?? '–')}, sale ${esc(e.a)}` : `${esc(e.a)}${e.b && e.t === 'gol' ? `<small>Asistencia: ${esc(e.b)}</small>` : ''}`}</div></li>`).join('')}</ol>`;

export function estadisticas(D, m, d) {
  const xs = EQUIPO.map(([, n, dec = 0], i) => [n, d.h.st[i], d.a.st[i], dec]).filter(([, a, b]) => a != null && b != null);
  return `<div class="dos"><section class="panel">${titulo('Estadísticas del partido', 'dato')}<div class="leyenda"><span><i class="b1"></i>${nom(D, m.h)}</span><span><i class="b2"></i>${nom(D, m.a)}</span></div>${C.cara(xs)}${FUENTE}</section>
    <section class="panel">${titulo('Cómo fue', 'dato')}${d.ev.length ? eventos(d) : '<p class="nota">La fuente no publicó eventos.</p>'}</section></div>`;
}

export function alineaciones(D, m, d) {
  const corto = n => esc(n.trim().split(/\s+/).slice(-1)[0]);
  const lado = (k, cl) => {
    const xi = d[k].j.filter(p => p.xi), filas = {};
    for (const p of xi) { const [f, c] = p.xi.split(':').map(Number); (filas[f] ??= []).push([c, p]); }
    const n = Object.keys(filas).length;
    if (xi.length !== 11) return '';
    return Object.entries(filas).flatMap(([f, ps]) => ps.sort((a, b) => a[0] - b[0]).map(([, p], i) => {
      const y = (f - 0.5) / n * 48 + 1, x = (i + 0.5) / ps.length * 100;
      return `<span class="${cl}" style="left:${k === 'h' ? 100 - x : x}%;top:${k === 'h' ? y : 100 - y}%"><i>${p.num ?? ''}</i>${corto(p.n)}</span>`;
    })).join('');
  };
  const h = lado('h', 'l'), a = lado('a', 'v');
  const lista = (k, id) => { const g = (t, ps) => (ps.length ? `<h3>${t}</h3><ul class="xi">${ps.map(p => `<li><b>${p.num ?? ''}</b>${jug(p)}${p.v ? `<small>${p.v[J.Minutos]}′</small>` : ''}</li>`).join('')}</ul>` : ''), j = d[k].j;
    return `<section class="panel">${titulo(nom(D, id), 'dato')}<p class="nota">${d[k].f ? `Sistema ${esc(d[k].f)}. ` : ''}${d[k].dt ? `Entrenador: ${esc(d[k].dt)}.` : ''}</p>${g('Titulares', j.filter(p => p.xi != null))}${g('Entraron desde el banquillo', j.filter(p => p.xi == null && p.v))}${g('No jugaron', j.filter(p => p.xi == null && !p.v))}</section>`; };
  return `${h && a ? `<div class="campo" role="img" aria-label="Posición de los titulares. La lista completa está debajo."><b></b>${h}${a}</div>` : ''}<div class="dos">${lista('h', m.h)}${lista('a', m.a)}</div>${FUENTE}`;
}

const COL = [['Minutos', 'Min.'], ['Goles', 'Goles'], ['Asistencias', 'Asist.'], ['Tiros', 'Tiros'], ['Tiros a puerta', 'A puerta'], ['Pases', 'Pases'], ['Pases clave', 'Clave'], ['Entradas', 'Entr.'], ['Duelos ganados', 'Duelos'], ['Regates', 'Regates'], ['Faltas cometidas', 'Faltas'], ['Amarillas', 'TA'], ['Rojas', 'TR'], ['Paradas', 'Paradas']];
const cab = `${COL.map(([t, c]) => `<th scope="col"><abbr title="${t}">${c}</abbr></th>`).join('')}`;
const celdas = f => COL.map(([t]) => `<td>${v(f[J[t]])}${t === 'Duelos ganados' && f[J.Duelos] != null ? `<small>/${f[J.Duelos]}</small>` : ''}</td>`).join('');

export const jugadoresPartido = (D, m, d) => ['h', 'a'].map(k => {
  const xs = d[k].j.filter(p => p.v).sort((a, b) => (b.xi != null) - (a.xi != null) || b.v[0] - a.v[0]);
  return `<section class="panel">${titulo(nom(D, m[k]), 'dato')}<div class="scroll"><table class="fija"><thead><tr><th scope="col">Jugador</th>${cab}</tr></thead><tbody>${xs.map(p => `<tr><td>${jug(p)}${p.xi == null ? ' <small class="nota">suplente</small>' : ''}</td>${celdas(p.v)}</tr>`).join('')}</tbody></table></div></section>`;
}).join('') + FUENTE;

const cuantos = n => `${n} ${n === 1 ? 'partido guardado' : 'partidos guardados'}`;
const pocos = n => (n < 8 ? `<p class="corta">Muestra pequeña: ${cuantos(n)}. Todavía no calculamos probabilidades de córners ni de tarjetas.</p>` : `<p class="nota">Con ${cuantos(n)}.</p>`);

/** Medias de juego del equipo, a favor y en contra. */
export function juego(D, e) {
  if (!e?.p.length) return '';
  const a = medias(e.p.map(x => x[1])), b = medias(e.p.map(x => x[2]));
  return `<section class="panel">${titulo('Estadísticas de juego', 'dato')}${pocos(e.p.length)}<table><thead><tr><th scope="col">Media por partido</th><th scope="col">Equipo</th><th scope="col">Rivales</th></tr></thead><tbody>${EQUIPO.map(([, n, dec], i) => (a[i] == null ? '' : `<tr><th scope="row">${n}</th><td><strong>${v(a[i], dec ?? 1)}</strong></td><td>${v(b[i], dec ?? 1)}</td></tr>`)).join('')}</tbody></table>${FUENTE}</section>`;
}
/** Comparación de medias antes de un partido. */
export function juegoCara(D, a, b, ea, eb) {
  if (!ea?.p.length || !eb?.p.length) return '';
  const A = medias(ea.p.map(x => x[1])), B = medias(eb.p.map(x => x[1])), n = Math.min(ea.p.length, eb.p.length);
  return `<section class="panel">${titulo('Tiros, córners y tarjetas', 'dato')}${pocos(n)}<div class="leyenda"><span><i class="b1"></i>${nom(D, a)}</span><span><i class="b2"></i>${nom(D, b)}</span></div>${C.cara(EQUIPO.map(([, t, dec], i) => [t, A[i], B[i], dec ?? 1]).filter(([, x, y]) => x != null && y != null))}<p class="nota">Medias por partido. Datos de API-Football.</p></section>`;
}

/** Rendimiento del jugador en los partidos guardados. */
export function rendimiento(D, filas) {
  if (!filas?.length) return '';
  const xs = filas.map(([id, tit, f]) => ({ m: D.por[id], tit, f })).filter(x => x.m).sort((a, b) => b.m.d.localeCompare(a.m.d));
  if (!xs.length) return '';
  const s = sumas(xs.map(x => x.f)), min = s[0], por90 = t => (min >= 270 && s[J[t]] != null ? num(s[J[t]] / min * 90, 1) : null);
  const D1 = [['Titular', `${xs.filter(x => x.tit).length} de ${xs.length}`], ...['Minutos', 'Tiros', 'Tiros a puerta', 'Pases clave', 'Entradas', 'Intercepciones', 'Regates', 'Faltas cometidas', 'Faltas recibidas', 'Amarillas', ...(s[J.Paradas] ? ['Paradas'] : [])].filter(t => s[J[t]] != null).map(t => [t, `${v(s[J[t]])}${t !== 'Minutos' && por90(t) ? `<small> ${por90(t)}/90′</small>` : ''}`]), ...(s[J.Duelos] ? [['Duelos ganados', `${s[J['Duelos ganados']] ?? '–'} de ${s[J.Duelos]}`]] : [])];
  const orden = [...xs].reverse();
  return `<section class="panel">${titulo('Rendimiento en el campo', 'dato')}<p class="nota">Suma de ${cuantos(xs.length)}, no de toda la temporada.${min < 270 ? ' Las medias por 90 minutos aparecerán cuando sume al menos 270.' : ''}</p>${C.datos(D1)}
    ${orden.length > 2 ? lineas({ series: [{ n: 'Tiros', cl: 'l', y: orden.map(x => x.f[J.Tiros] ?? 0) }, { n: 'Pases clave', cl: 'v', y: orden.map(x => x.f[J['Pases clave']] ?? 0) }], que: 'Tiros y pases clave por partido', x: { nombre: 'Partido', de: i => corta(orden[i].m.d), eje: i => corta(orden[i].m.d) } }) : ''}
    <div class="scroll"><table class="fija"><caption>Últimos partidos</caption><thead><tr><th scope="col">Partido</th>${cab}</tr></thead><tbody>${xs.slice(0, 10).map(x => `<tr><td><a href="#/partido/futbol/${esc(x.m.id)}/estadisticas">${nom(D, x.m.h)} – ${nom(D, x.m.a)}</a> <small class="nota">${corta(x.m.d)}</small></td>${celdas(x.f)}</tr>`).join('')}</tbody></table></div>${FUENTE}</section>`;
}

export const desde = det => (det.desde ? `Guardamos tiros, córners, tarjetas y alineaciones de cada partido desde el ${larga(det.desde)}.` : '');
