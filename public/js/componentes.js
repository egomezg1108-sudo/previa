import { esc, pct, num, con, horaDe, corta, clave, icono } from './util.js';
import { signo, jugados, favorito, clasificacion, real } from './analisis.js';

export const nom = (D, id) => esc(D.teams[id]?.n ?? 'Equipo');
export const enlaceEq = (D, id) => (D.dep === 'futbol' ? `<a href="#/equipo/futbol/${esc(id)}">${nom(D, id)}</a>` : nom(D, id));
export const etiquetas = p => (p.length === 3 ? ['1', 'X', '2'] : ['1', '2']);
export const quien = (D, m, p, i) => (etiquetas(p)[i] === 'X' ? 'empate' : `gana ${nom(D, etiquetas(p)[i] === '1' ? m.h : m.a)}`);
export const escudo = (D, id, cl = '') => `<span class="escudo ${cl}" aria-hidden="true">${esc(D.teams[id]?.k ?? '')}</span>`;

const TIPOS = { dato: ['Dato', 'Publicado por la fuente'], estimacion: ['Estimación', 'Cálculo estadístico orientativo'], modelo: ['Predicción', 'Calculada por nuestro modelo'] };
/** Distingue siempre datos confirmados, estimaciones y predicciones. */
export const tipo = t => `<span class="tipo ${t}" title="${TIPOS[t][1]}">${TIPOS[t][0]}</span>`;
export const titulo = (t, k, h = 'h2') => `<div class="tit"><${h}>${t}</${h}>${k ? tipo(k) : ''}</div>`;

export const casillas = p => `<span class="casillas">${p.map((x, i) => { const e = etiquetas(p)[i]; return `<span class="cas c${e}${i === favorito(p) ? ' fav1' : ''}"><small>${e}</small>${pct(x)}</span>`; }).join('')}</span>`;
export const barra = (p, nombres = ['Local', 'Empate', 'Visitante']) => {
  const ns = p.length === 3 ? nombres : [nombres[0], nombres.at(-1)];
  return `<div class="prob"><div class="barra" role="img" aria-label="${p.map((x, i) => `${ns[i]} ${pct(x)}`).join(', ')}">${p.map((x, i) => `<div class="b${etiquetas(p)[i]}" style="flex:${x}" title="${ns[i]}: ${pct(x)}">${x >= 0.12 ? pct(x) : ''}</div>`).join('')}</div>
    <div class="leyenda">${p.map((x, i) => `<span><i class="b${etiquetas(p)[i]}"></i>${ns[i]}${x < 0.12 ? ` ${pct(x)}` : ''}</span>`).join('')}</div></div>`;
};
export const datos = xs => `<dl class="lista">${xs.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
/** Medidor horizontal para una probabilidad. */
export const medidor = (t, x, cl = '') => `<div class="med ${cl}"><span>${t}</span><strong>${pct(x)}</strong><i><b style="width:${(x * 100).toFixed(1)}%"></b></i></div>`;

export function estado(m) {
  if (m.s === 'fin') return 'Final';
  if (m.s === 'vivo') return 'En juego';
  if (m.s === 'otro') return 'Aplazado';
  return new Date(m.d) <= new Date() ? 'Empezado' : '';
}
export const enJuego = m => m.s === 'vivo' || (m.s === 'prog' && new Date(m.d) <= new Date());
export const porJugar = m => m.s === 'prog' && new Date(m.d) > new Date();
export const acierto = (m, pr) => favorito(pr.p) === real(m, pr.p.length);

export function fila(D, m, conFecha) {
  const pr = D.predictions[m.id], fin = m.s === 'fin', gol = m.hg != null, ok = fin && pr && acierto(m, pr), e = estado(m);
  return `<a class="fila" href="#/partido/${D.dep}/${encodeURIComponent(m.id)}">
    <span class="hora">${conFecha ? corta(m.d) : horaDe(m)}<small class="${enJuego(m) ? 'vivo' : ''}">${conFecha && !e ? horaDe(m) : e}</small></span>
    <span class="eqs"><span>${escudo(D, m.h)}<b>${nom(D, m.h)}</b>${gol ? `<i>${m.hg}</i>` : ''}</span><span>${escudo(D, m.a)}<b>${nom(D, m.a)}</b>${gol ? `<i>${m.ag}</i>` : ''}</span></span>
    ${pr ? casillas(pr.p) : `<span class="nota">${porJugar(m) ? 'Pronóstico pronto' : 'Sin pronóstico'}</span>`}
    ${fin && pr ? `<span class="res ${ok ? 'si' : 'no'}">${ok ? 'Acierto' : 'Fallo'}: el pronóstico era ${quien(D, m, pr.p, favorito(pr.p))}</span>` : ''}</a>`;
}

export function frase(D, m, pr) {
  const i = favorito(pr.p), e = etiquetas(pr.p)[i], x = pr.p[i];
  if (e === 'X') return `El empate es el resultado más probable, con un ${pct(x)}.`;
  const f = nom(D, e === '1' ? m.h : m.a);
  if (x < 0.55) return `${f} parte con ligera ventaja, con un ${pct(x)}. Es un partido abierto.`;
  return `${f} ${x >= 0.7 ? 'es claro favorito' : 'es favorito'}: en 10 partidos como este, ganaría unos ${Math.round(x * 10)}.`;
}
export function muestra(D, m, pr) {
  const pocos = [m.h, m.a].filter((_, i) => pr.n[i] < 5);
  return pocos.length ? `<p class="corta">Datos insuficientes para fiarse: ${pocos.map(id => nom(D, id)).join(' y ')} ${pocos.length > 1 ? 'tienen' : 'tiene'} menos de 5 partidos en esta competición.</p>` : '';
}

const op = (t, filas, n, total) => `<div><h3>${t}</h3><dl class="op">${filas.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}<dt class="t">${n}</dt><dd class="t">${total}</dd></dl></div>`;
export function cuenta(D, m, pr) {
  const { f } = pr, d = id => `Defensa de ${nom(D, id)}`;
  const c = D.dep === 'futbol'
    ? [op(`Goles de ${nom(D, m.h)}`, [['Media de un equipo local', num(f.mh, 2)], ['Ataque propio', `× ${num(f.ah, 2)}`], [d(m.a), `× ${num(f.da, 2)}`]], 'Goles esperados', num(pr.xg[0], 2)),
      op(`Goles de ${nom(D, m.a)}`, [['Media de un equipo visitante', num(f.ma, 2)], ['Ataque propio', `× ${num(f.aa, 2)}`], [d(m.h), `× ${num(f.dh, 2)}`]], 'Goles esperados', num(pr.xg[1], 2))]
    : [op(`Puntos de ${nom(D, m.h)}`, [['Media de la liga', num(f.media)], ['Jugar en casa', con(f.casa / 2)], ['Ataque propio', con(f.ah)], [d(m.a), con(-f.da)]], 'Puntos esperados', num(pr.pts[0])),
      op(`Puntos de ${nom(D, m.a)}`, [['Media de la liga', num(f.media)], ['Jugar fuera', con(-f.casa / 2)], ['Ataque propio', con(f.aa)], [d(m.h), con(-f.dh)]], 'Puntos esperados', num(pr.pts[1]))];
  return `<section class="panel">${titulo('De dónde sale', 'modelo')}<div class="cuenta">${c.join('')}</div><p class="nota">${D.dep === 'futbol'
    ? `1,00 es un equipo medio. En ataque, más de 1 significa que marca más. En defensa, más de 1 significa que encaja más. Basado en ${pr.n[0]} y ${pr.n[1]} partidos de esta competición; los recientes pesan más.`
    : 'Cada ajuste son puntos por encima o por debajo de un equipo medio. Una buena defensa resta puntos al rival.'}</p></section>`;
}

export const ficha = (s, t) => `<span class="gep ${s}" title="${t ?? { G: 'Ganó', E: 'Empató', P: 'Perdió' }[s]}">${s}</span>`;
export const racha = (ms, id, n = 5) => `<span class="racha">${jugados(ms, id).slice(0, n).reverse().map(m => ficha(signo(m, id))).join('')}</span>`;
export function forma(D, ms, id, n = 5) {
  const xs = jugados(ms, id).slice(0, n);
  return xs.length ? `<ul class="forma">${xs.map(m => {
    const s = signo(m, id), casa = m.h === id, t = `${ficha(s)}<span>${casa ? 'contra' : 'en casa de'} ${nom(D, casa ? m.a : m.h)} <small>${corta(m.d)}</small></span><strong>${casa ? `${m.hg}–${m.ag}` : `${m.ag}–${m.hg}`}</strong>`;
    return `<li>${D.por[m.id] ? `<a href="#/partido/${D.dep}/${encodeURIComponent(m.id)}">${t}</a>` : t}</li>`;
  }).join('')}</ul>` : '<p class="nota">Todavía no ha jugado.</p>';
}

/** Clasificación completa o, si se pasan equipos, solo las posiciones cercanas. */
export function tabla(D, filtro, caption, cerca) {
  const fut = D.dep === 'futbol', t = clasificacion(D.matches, filtro, fut);
  if (!t.length) return '';
  const ver = new Set([0, 1, 2]);
  if (cerca) t.forEach((x, i) => { if (cerca.includes(x.id)) [i - 1, i, i + 1].forEach(k => ver.add(k)); });
  const xs = D.matches.filter(m => m.lg);
  return `<div class="scroll"><table class="clas"><caption>${caption}</caption><thead><tr><th scope="col">Equipo</th><th scope="col"><abbr title="Partidos jugados">PJ</abbr></th><th scope="col">G</th>${fut ? '<th scope="col">E</th>' : ''}<th scope="col">P</th>${cerca ? '' : '<th scope="col"><abbr title="A favor">GF</abbr></th><th scope="col"><abbr title="En contra">GC</abbr></th>'}<th scope="col"><abbr title="Diferencia">Dif.</abbr></th><th scope="col">${fut ? 'Pts' : '% vict.'}</th>${cerca ? '' : '<th scope="col" class="ancho">Últimos 5</th>'}</tr></thead><tbody>
    ${t.map((x, i) => (!cerca || ver.has(i) ? `<tr class="${cerca?.[0] === x.id ? 'l' : cerca?.[1] === x.id ? 'v' : ''}"><td><span class="pos">${i + 1}</span>${enlaceEq(D, x.id)}</td><td>${x.pj}</td><td>${x.g}</td>${fut ? `<td>${x.e}</td>` : ''}<td>${x.p}</td>${cerca ? '' : `<td>${x.gf}</td><td>${x.gc}</td>`}<td>${x.gf - x.gc > 0 ? '+' : ''}${x.gf - x.gc}</td><td><strong>${fut ? x.pts : pct(x.g / x.pj)}</strong></td>${cerca ? '' : `<td class="ancho">${racha(xs.filter(m => filtro(m, x.id)), x.id)}</td>`}</tr>` : '')).join('')}</tbody></table></div>`;
}

/** Comparación enfrentada: barras hacia fuera desde el centro. */
export const cara = filas => `<div class="cara">${filas.map(([t, a, b, d = 1, f = x => num(x, d)]) => {
  const max = Math.max(a, b) || 1;
  return `<div><strong>${f(a)}</strong><span>${t}</span><strong>${f(b)}</strong><i class="i1"><b style="width:${a / max * 100}%"></b></i><i class="i2"><b style="width:${b / max * 100}%"></b></i></div>`;
}).join('')}</div>`;

export const vacio = (t, extra = '') => `<div class="panel vacio"><p>${t}</p>${extra}</div>`;
export const filaJug = (D, x, extra, sub) => `<a class="jug" href="#/jugador/futbol/${esc(x.id)}"><span class="avatar" aria-hidden="true">${esc((x.j?.n ?? '?').split(' ').map(p => p[0]).slice(0, 2).join(''))}</span><span><b>${esc(x.j?.n)}</b><small>${sub ?? `${nom(D, x.t)}${x.j?.p ? ` · ${POSICION[x.j.p]}` : ''}`}</small></span>${extra}</a>`;
export const POSICION = { POR: 'Portero', DEF: 'Defensa', MED: 'Centrocampista', DEL: 'Delantero' };

export const FALTA = ['Alineaciones y sustituciones', 'Tarjetas y faltas', 'Córners', 'Tiros y tiros a puerta', 'Minuto a minuto'];
export const avisoFalta = () => `<details class="falta"><summary>Qué falta en esta ficha</summary><p>Nuestra fuente actual no publica: ${FALTA.map(x => x.toLowerCase()).join(', ')}. No mostramos cifras inventadas en su lugar. <a href="#/cobertura/futbol">Ver la cobertura de datos</a></p></details>`;
export const dia = (D, k) => D.matches.filter(m => clave(m.d) === k);
export const migas = xs => `<nav class="migas" aria-label="Ruta">${xs.map(([t, h]) => `<a href="${h}">${icono('izq')}${t}</a>`).join('')}</nav>`;
