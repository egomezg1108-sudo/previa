import { esc, pct, num, botonFav, larga, pais } from '../util.js';
import { resumenEquipo, acumulado } from '../analisis.js';
import { jugadores, detalleEquipo, juego as cargarJuego } from '../datos.js';
import { juego } from './detalle.js';
import { mediasEquipo } from './juego.js';
import { lineas } from '../graficos.js';
import * as C from '../componentes.js';
const { titulo, nom } = C;

export function ligas(D) {
  const g = Map.groupBy ? Map.groupBy(D.competitions, c => c.g) : D.competitions.reduce((t, c) => t.set(c.g, [...(t.get(c.g) ?? []), c]), new Map());
  return `<header class="cabp"><h1>Competiciones</h1><p>Solo las más relevantes que cubre nuestra fuente. <a href="#/cobertura/futbol">Qué competiciones faltan</a></p></header>
  ${[...g].map(([t, cs]) => `<section>${titulo(esc(t))}<div class="rejilla">${cs.map(c => {
    const ms = D.matches.filter(m => m.c === c.id), fin = ms.filter(m => m.s === 'fin'), prox = ms.find(C.porJugar);
    return `<a class="panel liga" href="#/liga/futbol/${c.id}"><strong>${esc(c.n)}</strong><span class="nota">${esc(c.p)}</span><span>${fin.length} de ${ms.length} partidos jugados</span><i class="avance"><b style="width:${fin.length / ms.length * 100}%"></b></i><span class="nota">${prox ? `Próximo: ${larga(prox.d)}` : 'Sin partidos programados'}</span></a>`;
  }).join('')}</div></section>`).join('')}`;
}

export async function liga(D, [id, tab]) {
  const c = D.comp[id];
  if (!c) return C.vacio('No seguimos esta competición.', '<a class="boton" href="#/ligas/futbol">Ver competiciones</a>');
  const T = { tabla: 'Clasificación', partidos: 'Partidos', goleadores: 'Goleadores', tendencias: 'Tendencias' };
  if (!T[tab]) tab = 'tabla';
  const ms = D.matches.filter(m => m.c === id), fin = ms.filter(m => m.s === 'fin');
  let b;
  if (tab === 'tabla') b = `<section class="panel">${titulo('Clasificación', 'dato')}${C.tabla(D, m => m.c === id, 'Calculada con los resultados publicados. Los desempates oficiales pueden variar el orden.') || '<p class="nota">Aún no hay partidos jugados.</p>'}</section>`;
  else if (tab === 'partidos') b = `<div class="dos"><section>${titulo('Próximos')}<div class="hoja">${ms.filter(C.porJugar).slice(0, 12).map(m => C.fila(D, m, true)).join('') || '<p class="nota hueco">No quedan partidos programados.</p>'}</div></section><section>${titulo('Últimos resultados')}<div class="hoja">${fin.slice(-12).reverse().map(m => C.fila(D, m, true)).join('') || '<p class="nota hueco">Aún no hay resultados.</p>'}</div></section></div>`;
  else if (tab === 'goleadores') { const J = await jugadores(); b = `<section class="panel">${titulo('Goleadores', 'dato')}${tablaJug(D, J.lista.filter(x => x.c === id).slice(0, 50))}</section>`; }
  else {
    const eq = [...new Set(fin.flatMap(m => [m.h, m.a]))].map(t => ({ id: t, r: resumenEquipo(ms, t) }));
    const med = f => fin.reduce((t, m) => t + f(m), 0) / (fin.length || 1);
    const rk = (t, f, v, asc) => `<section class="panel">${titulo(t, 'dato')}<div class="rank">${[...eq].sort((a, b) => (asc ? 1 : -1) * (f(a.r) - f(b.r))).slice(0, 5).map(x => `<a href="#/equipo/futbol/${x.id}"><span>${nom(D, x.id)}</span><strong>${v(f(x.r))}</strong></a>`).join('')}</div></section>`;
    b = fin.length ? `<section class="panel">${titulo('La competición en cifras', 'dato')}${C.datos([['Goles por partido', num(med(m => m.hg + m.ag), 2)], ['Gana el local', pct(med(m => +(m.hg > m.ag)))], ['Empates', pct(med(m => +(m.hg === m.ag)))], ['Gana el visitante', pct(med(m => +(m.hg < m.ag)))], ['Marcan los dos', pct(med(m => +(m.hg > 0 && m.ag > 0)))], ['Más de 2,5 goles', pct(med(m => +(m.hg + m.ag > 2)))]])}</section>
      <div class="tres">${rk('Más goles a favor', r => r.gf, x => num(x, 2))}${rk('Menos goles en contra', r => r.gc, x => num(x, 2), true)}${rk('Más veces sin encajar', r => r.cero, pct)}${rk('Marcan los dos', r => r.btts, pct)}${rk('Más de 2,5 goles', r => r.o25, pct)}${rk('Más goles en la primera parte', r => r.g1, x => num(x, 2))}</div><p class="nota">Promedios por partido en esta competición.</p>` : C.vacio('Aún no hay partidos jugados.');
  }
  return `${C.migas([['Competiciones', '#/ligas/futbol']])}<header class="cabp"><h1>${esc(c.n)}</h1><p>${esc(c.p)}. ${fin.length} de ${ms.length} partidos jugados.</p></header>
    <nav class="tabs" aria-label="Secciones de la competición">${Object.entries(T).map(([k, t]) => `<a href="#/liga/futbol/${id}/${k}"${k === tab ? ' aria-current="page"' : ''} data-tab>${t}</a>`).join('')}</nav><div class="lote">${b}</div>`;
}

export const tablaJug = (D, xs) => (xs.length ? `<div class="scroll"><table><thead><tr><th scope="col">Jugador</th><th scope="col" class="iz ancho">Equipo</th><th scope="col"><abbr title="Partidos jugados">PJ</abbr></th><th scope="col">Goles</th><th scope="col"><abbr title="Asistencias">Asist.</abbr></th><th scope="col"><abbr title="Goles de penalti">Pen.</abbr></th><th scope="col">Goles/PJ</th></tr></thead><tbody>${xs.map((x, i) => `<tr><td><span class="pos">${i + 1}</span><a href="#/jugador/futbol/${esc(x.id)}">${esc(x.j?.n)}</a></td><td class="iz ancho">${C.enlaceEq(D, x.t)}</td><td>${x.pj ?? '–'}</td><td><strong>${x.g}</strong></td><td>${x.a ?? '–'}</td><td>${x.pen ?? '–'}</td><td>${x.pj ? num(x.g / x.pj, 2) : '–'}</td></tr>`).join('')}</tbody></table></div><p class="nota">La fuente solo publica jugadores que ya han marcado. Un guion significa que no hay dato.</p>` : '<p class="nota">La fuente aún no publica goleadores.</p>');

export async function equipo(D, [id]) {
  if (!D.teams[id]) return C.vacio('No encontramos este equipo.', '<a class="boton" href="#/ligas/futbol">Ver competiciones</a>');
  const J = await jugadores(), ms = D.matches.filter(m => m.h === id || m.a === id), cs = [...new Set(ms.map(m => m.c))].sort((a, b) => (a === 'CL') - (b === 'CL')), c = cs[0];
  if (!c) return C.vacio('Este equipo no juega esta temporada en las competiciones que seguimos.');
  const liga = D.matches.filter(m => m.c === c), r = resumenEquipo(liga, id), pts = acumulado(liga, id), bal = x => x.join('-');
  const plant = Object.entries(J.players).filter(([, p]) => p.t === id).map(([k, p]) => ({ id: k, j: p, t: id }));
  const gol = J.lista.filter(x => x.t === id && x.c === c).sort((a, b) => b.g - a.g);
  const temp = (await cargarJuego()).equipos?.[id];
  const con = Object.fromEntries(gol.map(x => [x.id, x]));
  return `${C.migas([[esc(D.comp[c].n), `#/liga/futbol/${c}`]])}<header class="cabp">${C.escudo(D, id, 'xl')}<div><h1>${nom(D, id)}</h1><p>${cs.map(x => `<a href="#/liga/futbol/${x}">${esc(D.comp[x].n)}</a>`).join(', ')} ${C.racha(D.matches, id)}</p></div>${botonFav(`e:${id}`, D.teams[id].n)}</header>
  <div class="lote">${r.n ? `<section class="panel">${titulo(`En ${esc(D.comp[c].n)}`, 'dato')}${C.datos([['Goles a favor por partido', num(r.gf, 2)], ['Goles en contra por partido', num(r.gc, 2)], ['Sin encajar', pct(r.cero)], ['Marcan los dos', pct(r.btts)], ['Más de 2,5 goles', pct(r.o25)], ['En casa (G-E-P)', bal(r.casa)], ['Fuera (G-E-P)', bal(r.fuera)], ['Partidos jugados', r.n]])}</section>` : ''}
  <div class="dos"><section>${titulo('Próximos partidos')}<div class="hoja">${ms.filter(m => C.porJugar(m) || C.enJuego(m)).slice(0, 5).map(m => C.fila(D, m, true)).join('') || '<p class="nota hueco">No tiene partidos programados.</p>'}</div></section>
    <section class="panel">${titulo('Últimos 8 partidos', 'dato')}${C.forma(D, D.matches, id, 8)}</section>
    ${pts.length > 1 ? `<section class="panel">${titulo('Puntos acumulados', 'dato')}${lineas({ series: [{ n: D.teams[id].n, cl: 'l', y: pts }], que: 'Puntos acumulados', x: { nombre: 'Partido', de: i => `Partido ${i + 1}`, eje: i => `${i + 1}` } })}</section>` : ''}
    <section class="panel">${titulo('Clasificación', 'dato')}${C.tabla(D, m => m.c === c, 'Posiciones cercanas', [id]) || '<p class="nota">Aún no hay clasificación.</p>'}</section></div>
  ${mediasEquipo(D, temp)}
  ${juego(D, await detalleEquipo(id), !!temp)}
  <section>${titulo('Plantilla', 'dato')}${plant.length ? ['POR', 'DEF', 'MED', 'DEL', undefined].map(p => { const xs = plant.filter(x => x.j.p === p).sort((a, b) => (con[b.id]?.g ?? 0) - (con[a.id]?.g ?? 0) || a.j.n.localeCompare(b.j.n)); return xs.length ? `<h3 class="sub">${p ? { POR: 'Porteros', DEF: 'Defensas', MED: 'Centrocampistas', DEL: 'Delanteros' }[p] : 'Sin posición publicada'}</h3><div class="rejilla">${xs.map(x => C.filaJug(D, x, con[x.id] ? `<strong>${con[x.id].g}<small> goles</small></strong>` : '', esc(pais(x.j.c)))).join('')}</div>` : ''; }).join('') : '<p class="nota">La fuente no publica la plantilla.</p>'}<p class="nota">La plantilla se actualiza una vez por semana.</p></section></div>`;
}
