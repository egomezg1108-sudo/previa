import { ajustarFutbol, predecirFutbol, marcadores } from './modelo-futbol.js';
import { ajustarNba, predecirNba, DESV_MARGEN, DESV_TOTAL } from './modelo-nba.js';
import { jugados, signo, clasificacion, favorito, historial, tramos } from './analisis.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pct = x => (x > 0 && x < 0.01 ? '<1%' : x > 0.99 && x < 1 ? '>99%' : `${Math.round(x * 100)}%`);
const num = (x, d = 1) => x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const con = (x, d = 1) => `${x < 0 ? '−' : '+'} ${num(Math.abs(x), d)}`;
const cap = s => s[0].toUpperCase() + s.slice(1);
const fmt = o => { const f = new Intl.DateTimeFormat('es-ES', o); return d => f.format(new Date(d)); };
const hora = fmt({ hour: '2-digit', minute: '2-digit' });
const corta = fmt({ day: 'numeric', month: 'short' });
const larga = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
const conHora = fmt({ day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const clave = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const icono = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const IZQ = icono('M15 5l-7 7 7 7'), DER = icono('M9 5l7 7-7 7'), CAMBIO = icono('M4 8h15l-4-4M20 16H5l4 4');
const DEPS = { futbol: 'Fútbol', nba: 'NBA' };
const VISTAS = { partidos: 'Partidos', comparar: 'Comparar', aciertos: 'Aciertos', metodo: 'Cómo funciona' };

let activos;
async function deportes() {
  if (activos) return activos;
  const r = await fetch('data/deportes.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return (activos = (await r.json()).filter(d => Object.hasOwn(DEPS, d)));
}

const cache = {};
async function cargar(dep) {
  if (cache[dep]) return cache[dep];
  const r = await fetch(`data/${dep}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  const d = await r.json();
  d.por = Object.fromEntries(d.matches.map(m => [m.id, m]));
  d.matches.sort((a, b) => a.d.localeCompare(b.d));
  return (cache[dep] = d);
}

const nom = (D, id) => esc(D.teams[id]?.n ?? 'Equipo');
const sig = (D, id) => esc(D.teams[id]?.k ?? '');
const etiquetas = p => (p.length === 3 ? ['1', 'X', '2'] : ['1', '2']);
const quien = (D, m, p, i) => (etiquetas(p)[i] === 'X' ? 'empate' : `gana ${nom(D, etiquetas(p)[i] === '1' ? m.h : m.a)}`);

const casillas = p => `<span class="casillas">${p.map((x, i) => { const e = etiquetas(p)[i]; return `<span class="cas c${e}${i === favorito(p) ? ' fav' : ''}"><small>${e}</small>${pct(x)}</span>`; }).join('')}</span>`;

function estado(m) {
  if (m.s === 'fin') return 'Final';
  if (m.s === 'vivo') return 'En juego';
  if (m.s === 'otro') return 'Aplazado o suspendido';
  return new Date(m.d) < new Date() ? 'Sin resultado aún' : '';
}

function fila(D, dep, m, act) {
  const pr = D.predictions[m.id], fin = m.s === 'fin';
  const ok = fin && pr && favorito(pr.p) === (pr.p.length === 3 ? (m.hg > m.ag ? 0 : m.hg === m.ag ? 1 : 2) : m.hg > m.ag ? 0 : 1);
  return `<a class="fila" href="#/partidos/${dep}/${clave(m.d)}/${encodeURIComponent(m.id)}"${act ? ' aria-current="true"' : ''}>
    <span class="hora">${hora(m.d)}<small>${estado(m)}</small></span>
    <span class="eqs"><span><b>${nom(D, m.h)}</b>${fin ? `<i>${m.hg}</i>` : ''}</span><span><b>${nom(D, m.a)}</b>${fin ? `<i>${m.ag}</i>` : ''}</span></span>
    ${pr ? casillas(pr.p) : '<span class="nota">Sin pronóstico</span>'}
    ${fin && pr ? `<span class="res ${ok ? 'si' : 'no'}">${ok ? 'Acierto' : 'Fallo'}: el pronóstico era ${quien(D, m, pr.p, favorito(pr.p))}</span>` : ''}</a>`;
}

function vPartidos(D, dep, [fecha, id]) {
  const hoy = clave(new Date());
  if (!/^\d{4}-\d\d-\d\d$/.test(fecha ?? '')) fecha = hoy;
  const ms = D.matches.filter(m => clave(m.d) === fecha);
  const elegido = D.por[id], sel = elegido ?? D.competitions.map(c => ms.find(m => m.c === c.id)).find(Boolean);
  const mover = n => { const [a, b, c] = fecha.split('-').map(Number); return clave(new Date(a, b - 1, c + n)); };
  const titulo = fecha === hoy ? 'Partidos de hoy' : cap(larga(`${fecha}T12:00`));
  let cuerpo;
  if (ms.length) {
    cuerpo = D.competitions.map(c => {
      const xs = ms.filter(m => m.c === c.id);
      return xs.length ? `<section class="comp"><h2>${esc(c.n)}</h2><div class="hoja">${xs.map(m => fila(D, dep, m, m === sel)).join('')}</div></section>` : '';
    }).join('');
  } else {
    const sig = D.matches.find(m => clave(m.d) > fecha) ?? D.matches.at(-1);
    cuerpo = `<div class="hoja"><div class="vacio">No hay partidos este día.${sig ? `<br><a class="boton" href="#/partidos/${dep}/${clave(sig.d)}">Ver el ${larga(sig.d)}</a>` : ''}</div></div>`;
  }
  return `<div class="partidos${elegido ? ' con' : ''}"><div class="listado">
    <div class="dia"><h1>${titulo}</h1>
      <a class="boton" href="#/partidos/${dep}/${mover(-1)}" aria-label="Día anterior">${IZQ}</a>
      <input type="date" id="fecha" value="${fecha}" aria-label="Elegir día">
      <a class="boton" href="#/partidos/${dep}/${mover(1)}" aria-label="Día siguiente">${DER}</a>
      ${fecha === hoy ? '' : `<a class="boton" href="#/partidos/${dep}">Hoy</a>`}</div>${cuerpo}</div>
    ${sel ? `<article class="detalle"><a class="boton volver" href="#/partidos/${dep}/${fecha}">${IZQ}Partidos</a>${ficha(D, dep, sel)}</article>` : ''}</div>`;
}

const barra = p => `<div class="barra">${p.map((x, i) => { const e = etiquetas(p)[i]; return `<div class="b${e}" style="flex:${x}"><small>${e === '1' ? 'Local' : e === 'X' ? 'Empate' : 'Visitante'}</small>${pct(x)}</div>`; }).join('')}</div>`;
const datos = xs => `<dl class="lista">${xs.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

function frase(D, m, pr) {
  const i = favorito(pr.p), e = etiquetas(pr.p)[i], x = pr.p[i];
  if (e === 'X') return `El empate es el resultado más probable, con un ${pct(x)}.`;
  const f = nom(D, e === '1' ? m.h : m.a);
  if (x < 0.55) return `${f} parte con ligera ventaja, con un ${pct(x)}. Es un partido abierto.`;
  const grado = x >= 0.7 ? 'es claro favorito' : 'es favorito';
  return `${f} ${grado}: en 10 partidos como este, ganaría unos ${Math.round(x * 10)}.`;
}

function cuentaFutbol(D, m, pr) {
  const { f, xg } = pr;
  const c = (id, media, donde, at, df, rival, tot) => `<div><h3>Goles de ${nom(D, id)}</h3><dl class="op">
    <dt>Media de un equipo ${donde}</dt><dd>${num(media, 2)}</dd><dt>Ataque propio</dt><dd>× ${num(at, 2)}</dd>
    <dt>Defensa de ${nom(D, rival)}</dt><dd>× ${num(df, 2)}</dd><dt class="t">Goles esperados</dt><dd class="t">${num(tot, 2)}</dd></dl></div>`;
  return `<div class="cuenta">${c(m.h, f.mh, 'local', f.ah, f.da, m.a, xg[0])}${c(m.a, f.ma, 'visitante', f.aa, f.dh, m.h, xg[1])}</div>
    <p class="nota">1,00 es un equipo medio. En ataque, más de 1 significa que marca más. En defensa, más de 1 significa que encaja más.</p>`;
}
function cuentaNba(D, m, pr) {
  const { f, pts } = pr;
  const c = (id, casa, at, df, rival, tot) => `<div><h3>Puntos de ${nom(D, id)}</h3><dl class="op">
    <dt>Media de la liga</dt><dd>${num(f.media)}</dd><dt>${casa > 0 ? 'Jugar en casa' : 'Jugar fuera'}</dt><dd>${con(casa)}</dd><dt>Ataque propio</dt><dd>${con(at)}</dd>
    <dt>Defensa de ${nom(D, rival)}</dt><dd>${con(-df)}</dd><dt class="t">Puntos esperados</dt><dd class="t">${num(tot)}</dd></dl></div>`;
  return `<div class="cuenta">${c(m.h, f.casa / 2, f.ah, f.da, m.a, pts[0])}${c(m.a, -f.casa / 2, f.aa, f.dh, m.h, pts[1])}</div>
    <p class="nota">Cada ajuste son puntos por encima o por debajo de un equipo medio. Una buena defensa resta puntos al rival.</p>`;
}

function matriz(D, m, pr) {
  const M = marcadores(...pr.xg), N = 6, max = Math.max(...M.flat());
  const col = (i, j) => (i > j ? '31,53,199' : i < j ? '194,58,20' : '77,86,114');
  const tope = M.flatMap((f, i) => f.map((x, j) => [x, i, j])).sort((a, b) => b[0] - a[0]).slice(0, 3);
  return `<section><h2>Marcadores más probables</h2><p>${tope.map(([x, i, j]) => `<strong>${i}–${j}</strong> (${pct(x)})`).join(', ')}. Ningún marcador exacto suele ser muy probable.</p>
    <div class="scroll"><table class="matriz"><caption>Filas: goles de ${nom(D, m.h)}. Columnas: goles de ${nom(D, m.a)}. Hasta 5 goles.</caption>
    <thead><tr><td></td>${[...Array(N).keys()].map(j => `<th scope="col">${j}</th>`).join('')}</tr></thead><tbody>
    ${M.slice(0, N).map((f, i) => `<tr><th scope="row">${i}</th>${f.slice(0, N).map((x, j) => { const o = x / max; return `<td style="background:rgba(${col(i, j)},${(0.06 + 0.94 * o).toFixed(2)});color:${o > 0.62 ? '#fff' : '#141b33'}">${pct(x)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}

function forma(D, ms, id) {
  const xs = jugados(ms, id).slice(0, 5);
  return `<div><h3>${nom(D, id)}</h3>${xs.length ? `<ul class="forma">${xs.map(m => {
    const s = signo(m, id), casa = m.h === id;
    return `<li><span class="gep ${s}" title="${{ G: 'Ganó', E: 'Empató', P: 'Perdió' }[s]}">${s}</span><span>${casa ? 'contra' : 'en casa de'} ${nom(D, casa ? m.a : m.h)}</span><strong>${casa ? `${m.hg}–${m.ag}` : `${m.ag}–${m.hg}`}</strong></li>`;
  }).join('')}</ul>` : '<p class="nota">Todavía no ha jugado.</p>'}</div>`;
}

function tabla(D, dep, m) {
  const fut = dep === 'futbol';
  const una = (filtro, titulo) => {
    const t = clasificacion(D.matches, filtro, fut);
    if (!t.length) return '';
    const ver = new Set();
    t.forEach((x, i) => { if (x.id === m.h || x.id === m.a) [i - 1, i, i + 1].forEach(k => ver.add(k)); });
    [0, 1, 2].forEach(k => ver.add(k));
    return `<div class="scroll"><table><caption>${titulo}</caption><thead><tr><th scope="col">Equipo</th><th scope="col"><abbr title="Partidos jugados">PJ</abbr></th><th scope="col">G</th>${fut ? '<th scope="col">E</th>' : ''}<th scope="col">P</th><th scope="col"><abbr title="Diferencia">Dif.</abbr></th><th scope="col">${fut ? 'Pts' : '% vict.'}</th></tr></thead><tbody>
      ${t.map((x, i) => (ver.has(i) ? `<tr class="${x.id === m.h ? 'l' : x.id === m.a ? 'v' : ''}"><td>${i + 1}. ${nom(D, x.id)}</td><td>${x.pj}</td><td>${x.g}</td>${fut ? `<td>${x.e}</td>` : ''}<td>${x.p}</td><td>${x.gf - x.gc}</td><td><strong>${fut ? x.pts : pct(x.g / x.pj)}</strong></td></tr>` : '')).join('')}</tbody></table></div>`;
  };
  const comp = esc(D.competitions.find(c => c.id === m.c)?.n);
  const cont = fut ? una(x => x.c === m.c, `${comp}, posiciones cercanas`)
    : [...new Set([m.h, m.a].map(id => D.teams[id]?.z))].map(z => una((x, id) => D.teams[id]?.z === z, `Conferencia ${esc(z)}, posiciones cercanas`)).join('');
  return cont ? `<section><h2>Clasificación</h2>${cont}<p class="nota">Calculada con los resultados disponibles. Los desempates oficiales de cada liga pueden variar el orden.</p></section>` : '';
}

const cifras = (pr, dep) => {
  if (dep === 'futbol') return datos([['Goles esperados en total', num(pr.xg[0] + pr.xg[1])], ['Marcan los dos', pct(pr.btts)], ['Más de 1,5 goles', pct(pr.o15)], ['Más de 2,5 goles', pct(pr.o25)]]);
  const tot = pr.pts[0] + pr.pts[1], dif = pr.pts[0] - pr.pts[1], z = 1.2816;
  return datos([['Marcador esperado', `${Math.round(pr.pts[0])}–${Math.round(pr.pts[1])}`], ['Diferencia esperada', `${num(Math.abs(dif))} puntos`], ['Puntos totales', num(tot, 0)], ['Total en 8 de cada 10', `${num(tot - z * DESV_TOTAL, 0)} a ${num(tot + z * DESV_TOTAL, 0)}`]]);
};
const muestra = (D, m, pr) => {
  const pocos = [m.h, m.a].filter((_, i) => pr.n[i] < 5);
  return pocos.length ? `<p class="corta">Pronóstico poco fiable: ${pocos.map(id => nom(D, id)).join(' y ')} ${pocos.length > 1 ? 'tienen' : 'tiene'} menos de 5 partidos en esta competición.</p>` : '';
};
const cuenta = (D, dep, m, pr) => `<section><h2>De dónde sale</h2>${dep === 'futbol' ? cuentaFutbol(D, m, pr) : cuentaNba(D, m, pr)}</section>`;

function ficha(D, dep, m) {
  const pr = D.predictions[m.id], fin = m.s === 'fin';
  const previos = D.matches.filter(x => x.d < m.d);
  const h2h = previos.filter(x => x.s === 'fin' && ((x.h === m.h && x.a === m.a) || (x.h === m.a && x.a === m.h))).reverse().slice(0, 5);
  const comp = esc(D.competitions.find(c => c.id === m.c)?.n);
  return `<div class="duelo"><h1><span class="sr">${nom(D, m.h)} contra ${nom(D, m.a)}. </span>${comp}${m.r ? `, jornada ${esc(m.r)}` : ''} · ${cap(larga(m.d))}</h1>
      <div class="eq l"><small>Local</small>${nom(D, m.h)}</div><div class="marcador${fin ? '' : ' h'}">${fin ? `${m.hg}–${m.ag}` : m.s === 'prog' && !estado(m) ? hora(m.d) : estado(m)}</div><div class="eq v"><small>Visitante</small>${nom(D, m.a)}</div></div>
    ${pr ? `<section><h2 class="sr">Pronóstico</h2>${barra(pr.p)}<p class="frase">${frase(D, m, pr)}</p>${muestra(D, m, pr)}${cifras(pr, dep)}<p class="nota">Calculado el ${conHora(pr.at)}. ${m.s === 'prog' && !estado(m) ? 'Puede cambiar hasta que empiece el partido.' : 'No se ha tocado desde entonces.'}</p></section>
    ${cuenta(D, dep, m, pr)}${dep === 'futbol' ? matriz(D, m, pr) : ''}`
    : `<p class="corta">${m.s === 'prog' && !estado(m) ? 'El pronóstico se publica una semana antes del partido.' : 'No se guardó un pronóstico antes de este partido, así que no mostramos ninguno.'}</p>`}
    <section><h2>Últimos 5 partidos</h2><div class="dos">${forma(D, previos, m.h)}${forma(D, previos, m.a)}</div></section>
    <section><h2>Entre ellos</h2>${h2h.length ? `<table><tbody>${h2h.map(x => `<tr><td>${corta(x.d)}</td><td class="iz">${nom(D, x.h)} – ${nom(D, x.a)}</td><td><strong>${x.hg}–${x.ag}</strong></td></tr>`).join('')}</tbody></table>` : '<p class="nota">No se han enfrentado antes en los datos disponibles.</p>'}</section>
    ${tabla(D, dep, m)}
    <a class="boton" href="#/comparar/${dep}/${m.c}/${m.h}/${m.a}">Comparar estos equipos</a>`;
}

function vComparar(D, dep, [c, a, b]) {
  const fut = dep === 'futbol';
  const comp = D.competitions.find(x => x.id === c) ?? D.competitions[0];
  const ms = D.matches.filter(m => m.c === comp?.id);
  const ids = [...new Set(ms.flatMap(m => [m.h, m.a]))].sort((x, y) => D.teams[x].n.localeCompare(D.teams[y].n, 'es'));
  if (ids.length < 2) return '<p class="vacio">Aún no hay equipos suficientes para comparar.</p>';
  if (!ids.includes(a)) a = ids[0];
  if (!ids.includes(b) || b === a) b = ids.find(x => x !== a);
  const aj = fut ? ajustarFutbol(D.matches, comp.id, new Date()) : ajustarNba(D.matches, new Date());
  const m = { h: a, a: b, c: comp.id }, pr = fut ? predecirFutbol(aj, a, b) : predecirNba(aj, a, b);
  const op = (sel, no) => ids.map(id => `<option value="${esc(id)}"${id === sel ? ' selected' : ''}${id === no ? ' disabled' : ''}>${nom(D, id)}</option>`).join('');
  const est = id => {
    const xs = jugados(ms, id), n = xs.length || 1, casa = xs.filter(x => x.h === id), fuera = xs.filter(x => x.a === id);
    const s = f => xs.reduce((t, x) => t + f(x), 0) / n, bal = l => ['G', ...(fut ? ['E'] : []), 'P'].map(k => l.filter(x => signo(x, id) === k).length).join('-');
    const tot = x => x.hg + x.ag;
    return { pj: xs.length, bal: bal(xs), casa: bal(casa), fuera: bal(fuera), gf: s(x => (x.h === id ? x.hg : x.ag)), gc: s(x => (x.h === id ? x.ag : x.hg)), o25: s(x => +(tot(x) > 2)), btts: s(x => +(x.hg > 0 && x.ag > 0)), ult: bal(xs.slice(0, 10)) };
  };
  const A = est(a), B = est(b), u = fut ? 'Goles' : 'Puntos', gep = fut ? 'G-E-P' : 'G-P', d = fut ? 2 : 1;
  const filas = [['Partidos jugados', A.pj, B.pj], [`Balance (${gep})`, A.bal, B.bal], ['En casa', A.casa, B.casa], ['Fuera', A.fuera, B.fuera], ['Últimos 10', A.ult, B.ult], [`${u} a favor por partido`, num(A.gf, d), num(B.gf, d)], [`${u} en contra por partido`, num(A.gc, d), num(B.gc, d)],
    ...(fut ? [['Partidos con más de 2,5 goles', pct(A.o25), pct(B.o25)], ['Partidos en que marcan los dos', pct(A.btts), pct(B.btts)]] : [])];
  return `<div class="pagina"><header><h1>Comparar equipos</h1><p>Elige dos equipos y verás qué pasaría si jugaran hoy.</p></header>
    <div><div class="selecs${fut ? ' tres' : ''}">${fut ? `<label>Competición<select id="cc">${D.competitions.map(x => `<option value="${esc(x.id)}"${x === comp ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>` : ''}
      <label>Local<select id="ca">${op(a, b)}</select></label><button class="boton" id="cx" aria-label="Intercambiar local y visitante">${CAMBIO}</button><label>Visitante<select id="cb">${op(b, a)}</select></label></div></div>
    <article class="detalle" style="display:grid"><section><h2>${nom(D, a)} contra ${nom(D, b)}</h2>${barra(pr.p)}<p class="frase">${frase(D, m, pr)}</p>${muestra(D, m, pr)}${cifras(pr, dep)}</section>
    <section><h2>Cara a cara</h2><div class="scroll"><table><thead><tr><th scope="col">Dato</th><th scope="col">${nom(D, a)}</th><th scope="col">${nom(D, b)}</th></tr></thead><tbody>${filas.map(([t, x, y]) => `<tr><th scope="row">${t}</th><td>${x}</td><td>${y}</td></tr>`).join('')}</tbody></table></div></section>
    ${cuenta(D, dep, m, pr)}</article></div>`;
}

function vAciertos(D, dep) {
  const h = historial(D), fut = dep === 'futbol';
  const cab = '<header><h1>Aciertos y fallos</h1><p>Cada pronóstico se guarda antes de que empiece el partido y después se compara con el resultado. Aquí cuentan todos, también los fallos.</p></header>';
  if (!h.length) return `<div class="pagina">${cab}<p class="vacio hoja">Aún no hay partidos terminados con pronóstico. Los primeros aparecerán cuando acaben los partidos de esta semana.</p></div>`;
  const ok = h.filter(x => x.ok).length, casa = h.filter(x => x.res === 0).length, n = h.length;
  const dif = Math.round(ok / n * 100) - Math.round(casa / n * 100);
  const ts = tramos(h, fut ? [0.33, 0.4, 0.5, 0.6, 0.7, 1.01] : [0.5, 0.6, 0.7, 0.8, 1.01]).filter(t => t.n);
  const lim = x => Math.round(Math.min(x, 1) * 100);
  return `<div class="pagina">${cab}
    <article class="detalle" style="display:grid"><section><h2>El favorito acertó en ${ok} de ${n} partidos (${pct(ok / n)})</h2>
      <p>Decir siempre «gana el local» habría acertado el ${pct(casa / n)}. ${dif > 0 ? `El modelo lo mejora en ${dif} puntos.` : dif < 0 ? `Por ahora el modelo queda ${-dif} puntos por debajo.` : 'Por ahora el modelo lo iguala.'}${n < 200 ? ` Con ${n} partidos, parte de la diferencia puede ser azar.` : ''}</p></section>
    <section><h2>¿Se cumplen los porcentajes?</h2><p>Si el modelo está bien ajustado, las dos últimas columnas se parecen.</p>
      <div class="scroll"><table><thead><tr><th scope="col">Probabilidad del favorito</th><th scope="col">Partidos</th><th scope="col">Previsto</th><th scope="col">Ocurrió</th></tr></thead><tbody>${ts.map(t => `<tr><th scope="row">${lim(t.min)}–${lim(t.max)}%</th><td>${t.n}</td><td>${pct(t.previsto)}</td><td><strong>${pct(t.real)}</strong></td></tr>`).join('')}</tbody></table></div>
      <p class="nota">Con menos de 30 partidos en una fila, la diferencia dice poco.</p></section></article>
    <section class="comp"><h2>Últimos pronósticos</h2><div class="hoja">${h.slice(0, 20).map(x => fila(D, dep, x.m).replace(/(<span class="hora">)[^<]*(<small>)[^<]*/, `$1${corta(x.m.d)}$2`)).join('')}</div></section></div>`;
}

const vMetodo = () => `<div class="prosa"><h1>Cómo funciona</h1>
  <section><h2>Qué es una probabilidad</h2><p>Un 60% no significa que el equipo vaya a ganar. Significa que, en muchos partidos parecidos, ganaría unos 6 de cada 10 y no ganaría los otros 4.</p></section>
  ${!activos.includes('futbol') ? '' : `<section><h2>Fútbol</h2><p>Medimos cuántos goles marca y encaja cada equipo frente a lo que cabría esperar contra esos rivales. Con eso estimamos los goles de cada uno y la probabilidad de cada marcador (modelo de Poisson con ajuste Dixon-Coles). Los partidos recientes pesan más.</p></section>`}
  ${!activos.includes('nba') ? '' : `<section><h2>NBA</h2><p>Estimamos cuántos puntos suma cada ataque y cuántos quita cada defensa, corregido por los rivales, más la ventaja de jugar en casa. La probabilidad sale de comparar la diferencia esperada con lo que suele variar un partido (${num(DESV_MARGEN)} puntos).</p></section>`}
  <section><h2>Lo que no tenemos en cuenta</h2><ul><li>Lesiones, sanciones y alineaciones.</li><li>Cansancio, viajes y motivación.</li><li>Fichajes y cambios de entrenador recientes.</li><li>Partidos de otras competiciones: cada una se calcula por separado.</li></ul></section>
  <section><h2>Las reglas del historial</h2><p>Un pronóstico puede actualizarse hasta que empieza el partido. Desde ese momento queda fijo. En fútbol cuenta el resultado a los 90 minutos, sin prórroga ni penaltis.</p></section></div>`;

function fallo(e) {
  console.error(e);
  $('contenido').innerHTML = '<div class="vacio">No se han podido cargar los partidos. Comprueba tu conexión.<br><button class="boton" id="otra">Volver a intentarlo</button></div>';
  $('otra').onclick = pintar;
}

let anterior = '';
async function pintar() {
  let [vista, dep, ...args] = location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch { return ''; } });
  if (!Object.hasOwn(VISTAS, vista)) vista = 'partidos';
  const ruta = location.hash;
  let lista;
  try { lista = await deportes(); } catch (e) { return fallo(e); }
  if (ruta !== location.hash) return;
  if (!lista.includes(dep)) { dep = lista[0]; args = []; }
  $('nav').innerHTML = Object.entries(VISTAS).map(([k, v]) => `<a href="#/${k}/${dep}"${k === vista ? ' aria-current="page"' : ''}>${v}</a>`).join('');
  $('deporte').hidden = lista.length < 2;
  $('deporte').innerHTML = lista.map(k => [k, DEPS[k]]).map(([k, v]) => `<a href="#/${vista}/${k}"${k === dep ? ' aria-current="true"' : ''}>${v}</a>`).join('');
  document.title = `${VISTAS[vista]} · ${DEPS[dep]} · Previa`;
  try {
    const D = await cargar(dep);
    if (ruta !== location.hash) return; // el usuario ya cambió de página
    $('aviso').innerHTML = D.mode === 'ejemplo' ? '<p class="ejemplo">Datos de ejemplo: equipos inventados y resultados simulados.</p>' : '';
    $('contenido').innerHTML = { partidos: vPartidos, comparar: vComparar, aciertos: vAciertos, metodo: vMetodo }[vista](D, dep, args);
    $('pie').innerHTML = `<p>Estimaciones estadísticas, no consejos de apuestas.</p><p>${D.mode === 'ejemplo' ? 'Datos simulados' : `Datos de ${dep === 'futbol' ? 'football-data.org' : 'balldontlie.io'}`}, actualizados el ${conHora(D.updatedAt)}. Horas en tu zona horaria.</p>`;
    enlazar(dep, args);
  } catch (e) { fallo(e); }
  if (anterior && anterior !== ruta) { scrollTo(0, 0); if (!document.activeElement || document.activeElement === document.body) $('contenido').focus({ preventScroll: true }); }
  anterior = ruta || '#';
}

function enlazar(dep) {
  const f = $('fecha');
  if (f) f.onchange = () => { if (f.value) location.hash = `#/partidos/${dep}/${f.value}`; };
  const a = $('ca'), b = $('cb'), c = $('cc');
  if (!a) return;
  const comp = () => c?.value ?? 'NBA';
  const ir = (x, y, foco) => { location.hash = `#/comparar/${dep}/${comp()}/${x}/${y}`; addEventListener('hashchange', () => setTimeout(() => $(foco)?.focus({ preventScroll: true })), { once: true }); };
  a.onchange = () => ir(a.value, b.value, 'ca');
  b.onchange = () => ir(a.value, b.value, 'cb');
  $('cx').onclick = () => ir(b.value, a.value, 'cx');
  if (c) c.onchange = () => { location.hash = `#/comparar/${dep}/${c.value}`; };
}

document.querySelector('[data-saltar]').onclick = e => { e.preventDefault(); $('contenido').focus(); };
addEventListener('hashchange', pintar);
pintar();
