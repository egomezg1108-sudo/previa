import { esc, pct, num, clave, larga, cap, favoritos, icono, horaDe } from '../util.js';
import { clasificacion } from '../analisis.js';
import { fila, barra, nom, escudo, dia, titulo, filaJug, vacio, enJuego, porJugar, estado, frase, tipo } from '../componentes.js';
import { jugadores } from '../datos.js';

const PESO = { CL: 6, PL: 5, PD: 5, BL1: 4, SA: 4, FL1: 4, PPL: 2, DED: 2 };
/** Interés: importancia de la competición y posición de los dos equipos. */
function ordenar(D, ms) {
  const pos = {};
  for (const c of new Set(ms.map(m => m.c))) clasificacion(D.matches, m => m.c === c, true).forEach((x, i) => { pos[c + x.id] = i + 1; });
  const v = m => (PESO[m.c] ?? 1) + 6 / Math.sqrt((pos[m.c + m.h] ?? 20) * (pos[m.c + m.a] ?? 20));
  return [...ms].sort((a, b) => v(b) - v(a));
}

export async function inicio(D) {
  const J = await jugadores(), hoy = clave(new Date());
  let ms = dia(D, hoy), cuando = 'hoy';
  if (!ms.length) { const p = D.matches.find(porJugar); if (p) { ms = dia(D, clave(p.d)); cuando = `el ${larga(p.d)}`; } }
  if (!ms.length) return vacio('No hay partidos programados en las competiciones que seguimos.');
  const top = ordenar(D, ms), m = top[0], pr = D.predictions[m.id];
  const futuros = D.matches.filter(x => porJugar(x) && D.predictions[x.id]);
  const claros = [...futuros].sort((a, b) => Math.max(...D.predictions[b.id].p) - Math.max(...D.predictions[a.id].p)).slice(0, 5);
  const goles = [...futuros].sort((a, b) => D.predictions[b.id].o25 - D.predictions[a.id].o25).slice(0, 5);
  const eqs = favoritos('e').filter(id => D.teams[id]), jgs = favoritos('j');
  const mios = D.matches.filter(x => (eqs.includes(x.h) || eqs.includes(x.a)) && (porJugar(x) || enJuego(x))).slice(0, 4);
  const misJ = jgs.map(id => J.lista.filter(x => x.id === id).sort((a, b) => b.g - a.g)[0]).filter(Boolean);
  const vivos = ms.filter(enJuego).length;
  const mini = (xs, f) => `<div class="rank">${xs.map(x => `<a href="#/partido/futbol/${esc(x.id)}"><span>${nom(D, x.h)} – ${nom(D, x.a)}<small>${cap(larga(x.d))}, ${esc(D.comp[x.c].n)}</small></span><strong>${f(D.predictions[x.id])}</strong></a>`).join('')}</div>`;
  return `<header class="cabp"><h1>Lo más importante de ${cuando}</h1><p>${ms.length} partidos${vivos ? `, ${vivos} en juego` : ''}. <a href="#/partidos/futbol/${clave(ms[0].d)}">Verlos todos</a></p></header>
  <div class="portada"><a class="panel estelar" href="#/partido/futbol/${esc(m.id)}">
      <p class="nota">${esc(D.comp[m.c].n)}${m.r ? `, jornada ${m.r}` : ''}</p>
      <div class="duelo"><div>${escudo(D, m.h, 'xl l')}<strong>${nom(D, m.h)}</strong></div><div class="marcador">${m.hg != null ? `${m.hg}–${m.ag}` : horaDe(m)}<small>${estado(m)}</small></div><div>${escudo(D, m.a, 'xl v')}<strong>${nom(D, m.a)}</strong></div></div>
      ${pr ? `${barra(pr.p)}<p>${frase(D, m, pr)} Esperamos ${num(pr.xg[0] + pr.xg[1])} goles en total. ${tipo('modelo')}</p>` : ''}</a>
    <div class="hoja">${top.slice(1, 6).map(x => fila(D, x)).join('') || '<p class="nota hueco">Es el único partido del día.</p>'}</div></div>
  <section>${titulo('Tus favoritos')}${mios.length || misJ.length ? `<div class="dos">${mios.length ? `<div class="hoja">${mios.map(x => fila(D, x, true)).join('')}</div>` : ''}${misJ.length ? `<div class="hoja">${misJ.map(x => filaJug(D, x, `<strong>${x.g}<small> goles</small></strong>`)).join('')}</div>` : ''}</div>`
    : `<p class="panel nota">Pulsa la estrella ${icono('estrella')} en un equipo o jugador y sus próximos partidos aparecerán aquí. ${eqs.length || jgs.length ? 'Tus favoritos no tienen partidos programados.' : ''}</p>`}</section>
  <div class="tres"><section class="panel">${titulo('Favoritos más claros', 'modelo')}${mini(claros, p => pct(Math.max(...p.p)))}<p class="nota">Probabilidad de ganar, próximos 8 días.</p></section>
    <section class="panel">${titulo('Más opciones de goles', 'modelo')}${mini(goles, p => pct(p.o25))}<p class="nota">Probabilidad de más de 2,5 goles.</p></section>
    <section class="panel">${titulo('Máximos goleadores', 'dato')}<div class="rank">${J.lista.filter(x => x.c !== 'CL').sort((a, b) => b.g - a.g || a.pj - b.pj).slice(0, 5).map(x => `<a href="#/jugador/futbol/${esc(x.id)}"><span>${esc(x.j?.n)}<small>${nom(D, x.t)}, ${esc(D.comp[x.c]?.n)}</small></span><strong>${x.g}</strong></a>`).join('')}</div><p class="nota">Goles en su liga. <a href="#/jugadores/futbol">Ver más jugadores</a></p></section></div>`;
}
