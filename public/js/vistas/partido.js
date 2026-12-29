import { esc, pct, num, larga, corta, cap, horaDe, conHora, clave } from '../util.js';
import { mercados } from '../modelo-futbol.js';
import { DESV_TOTAL } from '../modelo-nba.js';
import { parteMitad, resumenEquipo, acumulado, probJugador, real, favorito } from '../analisis.js';
import { anterior, jugadores, detalles, detallePartido, detalleEquipo, juego } from '../datos.js';
import { probJuego, mediasCara, tablaJuego } from './juego.js';
import { estadisticas, alineaciones, jugadoresPartido, desde } from './detalle.js';
import { lineas, golesTotales } from '../graficos.js';
import * as C from '../componentes.js';
const { nom, titulo } = C;

const TABS = { resumen: 'Resumen', estadisticas: 'Estadísticas', alineaciones: 'Alineaciones', probabilidades: 'Probabilidades', equipos: 'Equipos', jugadores: 'Jugadores', historial: 'Historial' };

export function cifras(D, pr) {
  if (D.dep === 'futbol') return C.datos([['Goles esperados (xG)', `${num(pr.xg[0], 2)} – ${num(pr.xg[1], 2)}`], ['Marcan los dos', pct(pr.btts)], ['Más de 1,5 goles', pct(pr.o15)], ['Más de 2,5 goles', pct(pr.o25)]]);
  const tot = pr.pts[0] + pr.pts[1], z = 1.2816 * DESV_TOTAL;
  return C.datos([['Marcador esperado', `${Math.round(pr.pts[0])}–${Math.round(pr.pts[1])}`], ['Diferencia esperada', `${num(Math.abs(pr.pts[0] - pr.pts[1]))} puntos`], ['Puntos totales', num(tot, 0)], ['Total en 8 de cada 10', `${num(tot - z, 0)} a ${num(tot + z, 0)}`]]);
}

function matriz(D, m, M) {
  const N = 6, max = Math.max(...M.flat()), col = (i, j) => (i > j ? '47,123,255' : i < j ? '242,102,27' : '139,149,161');
  const top = M.flatMap((f, i) => f.map((x, j) => [x, i, j])).sort((a, b) => b[0] - a[0]).slice(0, 3);
  return `<section class="panel">${titulo('Marcador exacto', 'modelo')}<p>Los más probables: ${top.map(([x, i, j]) => `<strong>${i}–${j}</strong> (${pct(x)})`).join(', ')}.</p>
    <div class="scroll"><table class="matriz"><caption>Filas: goles de ${nom(D, m.h)}. Columnas: goles de ${nom(D, m.a)}.</caption><thead><tr><td></td>${[...Array(N).keys()].map(j => `<th scope="col">${j}</th>`).join('')}</tr></thead><tbody>
    ${M.slice(0, N).map((f, i) => `<tr><th scope="row">${i}</th>${f.slice(0, N).map((x, j) => { const o = 0.08 + 0.92 * x / max; return `<td title="${i}–${j}: ${pct(x)}" style="background:rgba(${col(i, j)},${o.toFixed(2)});color:${o > 0.62 ? '#08090b' : '#f2f5f7'}">${pct(x)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}

export function probabilidades(D, m, pr) {
  const k = mercados(pr.xg, pr.mt ?? parteMitad(D.matches, m.c)), H = nom(D, m.h), A = nom(D, m.a), md = C.medidor, d = k.descanso;
  return `<div class="dos"><section class="panel">${titulo('Goles totales', 'modelo')}${golesTotales(k.total, k.mas, pct)}</section>
    <section class="panel">${titulo('Goles de cada equipo', 'modelo')}<div class="meds"><h3>${H}</h3>${[0, 1, 2].map(l => md(`Marca ${l + 1} o más`, k.local(l), 'l')).join('')}${md('No encaja', k.cero[0], 'l')}</div>
      <div class="meds"><h3>${A}</h3>${[0, 1, 2].map(l => md(`Marca ${l + 1} o más`, k.visita(l), 'v')).join('')}${md('No encaja', k.cero[1], 'v')}</div></section>
    <section class="panel">${titulo('Resultado con más detalle', 'modelo')}<div class="meds">${md('Marcan los dos', k.btts)}${md(`${H} gana o empata`, k.uno + k.equis, 'l')}${md(`${A} gana o empata`, 1 - k.uno, 'v')}${md('No hay empate', 1 - k.equis)}${md(`${H} gana por 2 o más`, k.dos[0], 'l')}${md(`${A} gana por 2 o más`, k.dos[1], 'v')}</div></section>
    <section class="panel">${titulo('Primera parte', 'modelo')}${C.barra(d.r, [`Gana ${H}`, 'Empate', `Gana ${A}`])}<div class="meds">${md('Algún gol antes del descanso', d.mas(0))}${md('Dos goles o más antes del descanso', d.mas(1))}</div><p class="nota">En esta competición, el ${pct(pr.mt ?? parteMitad(D.matches, m.c))} de los goles llega en la primera parte.</p></section></div>${matriz(D, m, k.M)}`;
}

export function equipos(D, a, b, comp) {
  const fut = D.dep === 'futbol', ms = D.matches.filter(x => x.c === comp), A = resumenEquipo(ms, a), B = resumenEquipo(ms, b);
  if (!A.n || !B.n) return C.vacio('Todavía no hay partidos suficientes para comparar a estos equipos.');
  const u = fut ? 'Goles' : 'Puntos', q = fut ? 2 : 1, bal = x => (fut ? x : [x[0], x[2]]).join('-');
  const pa = acumulado(ms, a), pb = acumulado(ms, b), zona = D.teams[a]?.z;
  return `<div class="dos"><section class="panel">${titulo('Cara a cara', 'dato')}<div class="leyenda"><span><i class="b1"></i>${nom(D, a)}</span><span><i class="b2"></i>${nom(D, b)}</span></div>
    ${C.cara([[`${u} a favor por partido`, A.gf, B.gf, q], [`${u} en contra por partido`, A.gc, B.gc, q],
      ...(fut ? [['Goles en la primera parte', A.g1, B.g1, 2], ['Sin encajar', A.cero, B.cero, 0, pct], ['Sin marcar', A.sin, B.sin, 0, pct], ['Marcan los dos', A.btts, B.btts, 0, pct], ['Más de 2,5 goles', A.o25, B.o25, 0, pct]] : [])])}
    <table><thead><tr><th scope="col">${fut ? 'Ganados-empatados-perdidos' : 'Ganados-perdidos'}</th><th scope="col">${nom(D, a)}</th><th scope="col">${nom(D, b)}</th></tr></thead><tbody>${[['Total', 'bal'], ['En casa', 'casa'], ['Fuera', 'fuera']].map(([t, k]) => `<tr><th scope="row">${t}</th><td>${bal(A[k])}</td><td>${bal(B[k])}</td></tr>`).join('')}</tbody></table></section>
    <section class="panel">${fut && pa.length > 1 && pb.length > 1 ? `${titulo('Puntos acumulados', 'dato')}${lineas({ series: [{ n: D.teams[a].n, cl: 'l', y: pa }, { n: D.teams[b].n, cl: 'v', y: pb }], que: 'Puntos acumulados', x: { nombre: 'Partido', de: i => `Partido ${i + 1}`, eje: i => `${i + 1}` } })}` : ''}
    ${fut ? C.tabla(D, x => x.c === comp, `${esc(D.comp[comp]?.n)}, posiciones cercanas`, [a, b]) : [...new Set([zona, D.teams[b]?.z])].map(z => C.tabla(D, (x, id) => D.teams[id]?.z === z, `Conferencia ${esc(z)}, posiciones cercanas`, [a, b])).join('')}</section></div>`;
}

async function plantel(D, m, pr) {
  const J = await jugadores(), futuro = C.porJugar(m) && pr;
  const col = (id, xg, cl) => {
    const xs = J.lista.filter(x => x.c === m.c && x.t === id).sort((a, b) => b.g - a.g || a.pj - b.pj).slice(0, 8), media = resumenEquipo(D.matches.filter(x => x.c === m.c), id).gf;
    return `<section class="panel">${titulo(nom(D, id), 'dato', 'h2')}${xs.length ? `<div class="scroll"><table><thead><tr><th scope="col">Jugador</th><th scope="col"><abbr title="Partidos jugados">PJ</abbr></th><th scope="col">Goles</th><th scope="col"><abbr title="Asistencias">Asist.</abbr></th>${futuro ? '<th scope="col">Marca</th>' : ''}</tr></thead><tbody>${xs.map(x => { const p = futuro ? probJugador(x.g, x.pj, xg, media) : null; return `<tr><td><a href="#/jugador/futbol/${esc(x.id)}">${esc(x.j?.n)}</a></td><td>${x.pj ?? '–'}</td><td><strong>${x.g}</strong></td><td>${x.a ?? '–'}</td>${futuro ? `<td>${p == null ? '–' : `<strong class="t${cl}">${pct(p)}</strong>`}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>` : '<p class="nota">La fuente no publica goleadores de este equipo en esta competición.</p>'}</section>`;
  };
  const JJ = futuro ? await juego() : null, tj = futuro ? await Promise.all([m.h, m.a].map(async id => tablaJuego(D, m, id, await detalleEquipo(id), J.players, JJ))) : [];
  return `<div class="dos">${col(m.h, pr?.xg[0], 'l')}${col(m.a, pr?.xg[1], 'v')}</div>
    ${futuro ? (tj.some(Boolean) ? `<div class="dos">${tj.join('')}</div>` : '<p class="corta">Tiros y faltas por jugador: aún no hay datos suficientes. Aparecerán cuando tengamos 5 partidos guardados de cada uno. Las paradas de cada portería están en «Probabilidades».</p>') : ''}
    ${futuro ? `<p class="panel nota">${C.tipo('estimacion')} «Marca» es la probabilidad de que el jugador marque <strong>si juega</strong>. Sale de sus goles por partido y de los goles que esperamos de su equipo. No sabemos si será titular ni si está lesionado, y todavía no hemos podido comprobar su acierto. Con menos de 5 partidos no la calculamos.</p>` : ''}
    <p class="nota">La fuente solo publica jugadores que ya han marcado en la competición. Un guion significa que no hay dato.</p>`;
}

async function historial(D, m) {
  const ant = D.dep === 'futbol' ? await anterior() : [], prev = [...ant, ...D.matches].filter(x => x.d < m.d && x.s === 'fin');
  const h = prev.filter(x => (x.h === m.h && x.a === m.a) || (x.h === m.a && x.a === m.h)).sort((a, b) => b.d.localeCompare(a.d));
  return `<div class="dos">${[m.h, m.a].map(id => `<section class="panel">${titulo(`Últimos 10 de ${nom(D, id)}`, 'dato')}${C.forma(D, prev, id, 10)}</section>`).join('')}</div>
    <section class="panel">${titulo('Entre ellos', 'dato')}${h.length ? `<table><tbody>${h.map(x => `<tr><td>${corta(x.d)} ${x.d.slice(0, 4)}</td><td class="iz">${nom(D, x.h)} – ${nom(D, x.a)}</td><td><strong>${x.hg}–${x.ag}</strong></td></tr>`).join('')}</tbody></table>` : `<p class="nota">No se han enfrentado ${D.dep === 'futbol' ? 'esta temporada ni la anterior en las competiciones que seguimos' : 'antes en los datos disponibles'}.</p>`}<p class="nota">Es información de contexto: el modelo no da un peso especial a estos partidos.</p></section>`;
}

export async function partido(D, [id, tab]) {
  const m = D.por[id];
  if (!m) return C.vacio('No encontramos este partido.', `<a class="boton" href="#/partidos/${D.dep}">Ver los partidos de hoy</a>`);
  const fut = D.dep === 'futbol', pr = D.predictions[m.id], det = fut ? await detallePartido(m.id) : null;
  const tabs = Object.keys(TABS).filter(k => (fut || !['probabilidades', 'jugadores'].includes(k)) && (det || !['estadisticas', 'alineaciones'].includes(k)));
  if (!tabs.includes(tab)) tab = 'resumen';
  const e = C.estado(m), comp = D.comp[m.c];
  const sin = `<p class="corta">${C.porJugar(m) ? 'El pronóstico se publica unos 8 días antes del partido.' : 'No se guardó un pronóstico antes de este partido, así que no mostramos ninguno.'}</p>`;
  let c;
  if (tab === 'resumen') c = pr ? `<section class="panel">${titulo('Pronóstico', 'modelo')}${C.barra(pr.p, [D.teams[m.h]?.n, 'Empate', D.teams[m.a]?.n].map(esc))}<p class="frase">${C.frase(D, m, pr)}</p>${C.muestra(D, m, pr)}
      ${m.s === 'fin' ? `<p class="veredicto ${C.acierto(m, pr) ? 'si' : ''}">${C.acierto(m, pr) ? 'Acierto' : 'Fallo'}: el resultado real tenía un ${pct(pr.p[real(m, pr.p.length)])} y el pronóstico era ${C.quien(D, m, pr.p, favorito(pr.p))}.</p>` : ''}
      ${cifras(D, pr)}<p class="nota">Calculado el ${conHora(pr.at)}. ${C.porJugar(m) ? 'Puede cambiar hasta que empiece el partido.' : 'No se ha tocado desde que empezó el partido.'} No tiene en cuenta lesiones ni alineaciones.</p></section>${C.cuenta(D, m, pr)}` : sin;
  else if (tab === 'probabilidades') c = pr ? probabilidades(D, m, pr) + probJuego(D, m, pr.j, await juego()) : sin;
  else if (tab === 'estadisticas') c = estadisticas(D, m, det);
  else if (tab === 'alineaciones') c = alineaciones(D, m, det);
  else if (tab === 'equipos') c = equipos(D, m.h, m.a, m.c) + (fut ? mediasCara(D, m.h, m.a, await juego()) : '');
  else if (tab === 'jugadores') c = det ? jugadoresPartido(D, m, det) : await plantel(D, m, pr);
  else c = await historial(D, m);
  const lado = (id, cl) => `<div>${C.escudo(D, id, `xl ${cl}`)}<strong>${C.enlaceEq(D, id)}</strong>${C.racha(D.matches.filter(x => x.d < m.d), id)}</div>`;
  return `${C.migas([['Partidos', `#/partidos/${D.dep}/${clave(m.d)}`]])}
  <header class="panel cabm"><h1><span class="sr">${nom(D, m.h)} contra ${nom(D, m.a)}. </span>${fut ? `<a href="#/liga/futbol/${m.c}">${esc(comp?.n)}</a>` : esc(comp?.n)}${m.r ? `, jornada ${m.r}` : ''} · ${cap(larga(m.d))}</h1>
    <div class="duelo">${lado(m.h, 'l')}<div class="marcador">${m.hg != null ? `${m.hg}–${m.ag}` : horaDe(m)}<small class="${C.enJuego(m) ? 'vivo' : ''}">${e}</small>${m.h1 != null ? `<small>Descanso ${m.h1}–${m.a1}</small>` : ''}</div>${lado(m.a, 'v')}</div>
    ${C.enJuego(m) ? `<p class="nota">${m.hg != null ? 'Marcador con retraso' : 'La fuente aún no ha enviado el marcador'}. Última consulta: ${conHora(D.updatedAt)}.</p>` : ''}</header>
  <nav class="tabs" aria-label="Secciones del partido">${tabs.map(k => `<a href="#/partido/${D.dep}/${encodeURIComponent(m.id)}/${k}"${k === tab ? ' aria-current="page"' : ''} data-tab>${TABS[k]}</a>`).join('')}</nav>
  <div class="lote">${c}</div>${fut && !det ? C.avisoFalta(m, desde(await detalles())) : ''}`;
}
