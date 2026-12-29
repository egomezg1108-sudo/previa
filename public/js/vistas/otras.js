import { esc, pct, num, larga, icono } from '../util.js';
import { ajustarFutbol, predecirFutbol } from '../modelo-futbol.js';
import { ajustarNba, predecirNba, DESV_MARGEN } from '../modelo-nba.js';
import { historial, tramos, parteMitad } from '../analisis.js';
import { anterior, detalles, juego } from '../datos.js';
import { probabilidades, equipos, cifras } from './partido.js';
import { predecirJuego } from '../modelo-juego.js';
import { probJuego, mediasCara, pruebaJuego, CITA } from './juego.js';
import * as C from '../componentes.js';
const { nom, titulo } = C;

export async function comparar(D, [c, a, b]) {
  const fut = D.dep === 'futbol', comp = D.comp[c] ?? D.competitions[0], ms = D.matches.filter(m => m.c === comp?.id);
  const ids = [...new Set(ms.flatMap(m => [m.h, m.a]))].sort((x, y) => D.teams[x].n.localeCompare(D.teams[y].n, 'es'));
  if (ids.length < 2) return C.vacio('Aún no hay equipos suficientes para comparar.');
  if (!ids.includes(a)) a = ids[0];
  if (!ids.includes(b) || b === a) b = ids.find(x => x !== a);
  const aj = fut ? ajustarFutbol([...await anterior(), ...D.matches], comp.id, new Date()) : ajustarNba(D.matches, new Date());
  const m = { h: a, a: b, c: comp.id }, pr = fut ? predecirFutbol(aj, a, b) : predecirNba(aj, a, b);
  const J = fut ? await juego() : {};
  if (fut) pr.mt = parteMitad(D.matches, comp.id);
  const ruta = (x, y) => `#/comparar/${D.dep}/${comp.id}/${x}/${y}`, op = (s, no) => ids.map(id => `<option value="${esc(id)}"${id === s ? ' selected' : ''}${id === no ? ' disabled' : ''}>${nom(D, id)}</option>`).join('');
  return `<header class="cabp"><h1>Comparar equipos</h1><p>Elige dos equipos y verás qué pasaría si jugaran hoy.</p></header>
  <div class="filtros comp${fut ? ' tres3' : ''}">${fut ? `<label>Competición<select data-ir="#/comparar/futbol/{v}" id="s0">${D.competitions.map(x => `<option value="${x.id}"${x === comp ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label>` : ''}
    <label>Local<select id="s1" data-ir="${ruta('{v}', b)}">${op(a, b)}</select></label><a class="boton" href="${ruta(b, a)}" aria-label="Intercambiar local y visitante">${icono('comparar')}</a><label>Visitante<select id="s2" data-ir="${ruta(a, '{v}')}">${op(b, a)}</select></label></div>
  <div class="lote"><section class="panel">${titulo(`${nom(D, a)} contra ${nom(D, b)}`, 'modelo')}${C.barra(pr.p, [D.teams[a].n, 'Empate', D.teams[b].n].map(esc))}<p class="frase">${C.frase(D, m, pr)}</p>${C.muestra(D, m, pr)}${cifras(D, pr)}</section>
    ${equipos(D, a, b, comp.id)}${fut ? mediasCara(D, a, b, J) : ''}${C.cuenta(D, m, pr)}${fut ? probabilidades(D, m, pr) + probJuego(D, m, predecirJuego(J, m), J) : ''}</div>`;
}

const lim = x => Math.round(Math.min(x, 1) * 100);
const calibre = ts => `<div class="scroll"><table><thead><tr><th scope="col">Probabilidad del favorito</th><th scope="col">Partidos</th><th scope="col">Previsto</th><th scope="col">Ocurrió</th></tr></thead><tbody>${ts.filter(t => t.n).map(t => `<tr><th scope="row">${lim(t.min)}–${lim(t.max)}%</th><td>${t.n}</td><td>${pct(t.previsto)}</td><td><strong>${pct(t.real)}</strong></td></tr>`).join('')}</tbody></table></div><p class="nota">Si el modelo está bien ajustado, las dos últimas columnas se parecen. Con menos de 30 partidos, la diferencia dice poco.</p>`;

export async function aciertos(D) {
  const h = historial(D), fut = D.dep === 'futbol', cortes = fut ? [0.33, 0.4, 0.5, 0.6, 0.7, 1.01] : [0.5, 0.6, 0.7, 0.8, 1.01], v = D.validacion, n = h.length;
  let pub = '<p>Aún no ha terminado ningún partido con pronóstico publicado. Los primeros aparecerán cuando acaben los próximos partidos.</p>';
  if (n) {
    const ok = h.filter(x => x.ok).length, casa = h.filter(x => x.res === 0).length, d = Math.round(ok / n * 100) - Math.round(casa / n * 100);
    pub = `<p class="frase">El favorito acertó en <strong>${ok} de ${n}</strong> partidos (${pct(ok / n)}).</p><p>Decir siempre «gana el local» habría acertado el ${pct(casa / n)}. ${d > 0 ? `El modelo lo mejora en ${d} puntos.` : d < 0 ? `Por ahora el modelo queda ${-d} puntos por debajo.` : 'Por ahora el modelo lo iguala.'}${n < 200 ? ' Con tan pocos partidos, la diferencia puede ser azar.' : ''}</p>${calibre(tramos(h, cortes))}`;
  }
  return `<header class="cabp"><h1>Aciertos y fallos</h1><p>Cada pronóstico se guarda antes de que empiece el partido y después se compara con el resultado. Cuentan todos, también los fallos.</p></header>
  <div class="lote"><div class="dos"><section class="panel">${titulo('Pronósticos publicados', 'dato')}${pub}</section>
  ${v ? `<section class="panel">${titulo('Prueba con partidos ya jugados', 'estimacion')}<p>Simulamos esta temporada día a día, sin que el modelo viera el futuro. <strong>No son pronósticos publicados.</strong></p><p class="frase">Habría acertado el <strong>${pct(v.ok / v.n)}</strong> de ${v.n.toLocaleString('es-ES')} partidos. Decir siempre «gana el local» acierta el ${pct(v.casa / v.n)}.</p>${calibre(v.tramos.map(([c, p, r], i) => ({ min: cortes[i], max: cortes[i + 1], n: c, previsto: p, real: r })))}<p class="nota">Más de 2,5 goles: previsto ${pct(v.o25[0])}, ocurrió ${pct(v.o25[1])}. Marcan los dos: previsto ${pct(v.btts[0])}, ocurrió ${pct(v.btts[1])}.</p></section>` : ''}</div>
  ${fut ? pruebaJuego(await juego()) : ''}
  ${n ? `<section>${titulo('Últimos pronósticos')}<div class="hoja">${h.slice(0, 20).map(x => C.fila(D, x.m, true)).join('')}</div></section>` : ''}</div>`;
}

export const metodo = (D, _, lista) => `<header class="cabp"><h1>Cómo funciona</h1></header><div class="prosa">
  <section><h2>Tres tipos de cifras</h2><ul class="tipos"><li>${C.tipo('dato')} Lo publica la fuente o es una suma directa de sus resultados.</li><li>${C.tipo('modelo')} Probabilidad calculada por nuestro modelo, que comprobamos con cada partido.</li><li>${C.tipo('estimacion')} Cálculo orientativo cuyo acierto aún no está demostrado.</li></ul></section>
  <section><h2>Qué es una probabilidad</h2><p>Un 60% no significa que el equipo vaya a ganar. Significa que, en muchos partidos parecidos, ganaría unos 6 de cada 10.</p></section>
  ${lista.includes('futbol') ? '<section><h2>Fútbol</h2><p>Medimos cuántos goles marca y encaja cada equipo frente a lo que cabría esperar contra esos rivales, con partidos de esta temporada y la anterior. Los recientes pesan más. Con eso estimamos los goles de cada uno (nuestro xG, calculado con goles y no con tiros) y la probabilidad de cada marcador, con un modelo de Poisson y ajuste Dixon-Coles.</p></section>' : ''}
  ${lista.includes('futbol') ? `<section><h2>Córners, tarjetas, faltas y paradas</h2><p>Comparamos cuántos provoca y cuántos concede cada equipo con la media de su liga, en casa y fuera, con datos de tres temporadas de ${CITA}. Los equipos con pocos partidos se acercan a la media. Las paradas se calculan igual, como tiros a puerta recibidos menos goles encajados. No damos probabilidades de tiros por equipo: en las pruebas, el modelo se quedaba corto.</p></section><section><h2>Tiros y faltas de un jugador</h2><p>Usamos su ritmo por minuto en los partidos guardados, lo acercamos a la media de su posición y lo ajustamos al rival. Siempre es «si es titular», porque no conocemos la alineación. Lo probamos con 301 titularidades del Everton 2024-25: mejora poco a la media de la posición, y en probabilidades altas de tiro se pasó de optimista. Por eso lo marcamos como estimación.</p></section>` : ''}
  ${lista.includes('nba') ? `<section><h2>NBA</h2><p>Estimamos cuántos puntos suma cada ataque y cuántos quita cada defensa, corregido por los rivales, más la ventaja de jugar en casa. La probabilidad sale de comparar la diferencia esperada con lo que suele variar un partido (${num(DESV_MARGEN)} puntos).</p></section>` : ''}
  <section><h2>Lo que no tenemos en cuenta</h2><ul><li>Lesiones, sanciones y alineaciones.</li><li>Lo que ocurre durante el partido.</li><li>Cansancio, viajes y motivación.</li><li>Partidos de otras competiciones: cada una se calcula por separado.</li></ul></section>
  <section><h2>Las reglas del historial</h2><p>Un pronóstico puede actualizarse hasta que empieza el partido. Desde ese momento queda fijo. En fútbol cuenta el resultado a los 90 minutos, sin prórroga ni penaltis.</p></section></div>`;

const SI = 'Disponible', PARTE = 'Parcial', NO = 'No disponible';
const COB = det => [
  ['Resultados, descanso y calendario', SI, 'football-data.org'], ['Clasificación, forma y enfrentamientos', SI, 'Calculado con los resultados'], ['Probabilidades de resultado y goles', SI, 'Modelo propio'],
  ['Marcador en juego', PARTE, 'Llega con retraso y sin minuto'], ['Goles, asistencias y penaltis por jugador', PARTE, 'Solo quienes ya han marcado'], ['Plantillas, edad y posición', SI, 'Actualización semanal'],
  ...['Alineaciones, sustituciones y eventos', 'Tiros, córners, faltas y tarjetas de cada partido', 'Posesión y pases', 'Entradas, duelos, paradas y minutos por jugador'].map(t => (det.desde ? [t, PARTE, `API-Football, solo partidos desde el ${larga(det.desde)}`] : [t, NO, 'Requiere otro proveedor'])),
  ['Medias de córners, tarjetas, faltas y tiros por equipo', SI, `Ligas, de ${CITA}; no en Champions`], ['Probabilidades de córners, tarjetas, faltas y paradas', SI, 'Modelo propio; no en Champions'], ['Probabilidades de tiros y faltas por jugador', PARTE, 'Con 5 partidos guardados del jugador o más'], ['Minuto a minuto', NO, 'Requiere un plan de pago y un servidor'], ['Lesiones y sanciones', NO, 'Requiere otro proveedor'], ['Fotografías de jugadores', NO, 'Requiere otro proveedor y derechos de uso'],
  ['Europa League, Conference League y copas nacionales', NO, 'Fuera del plan actual'], ['Bélgica, Turquía, Arabia Saudí, MLS y Sudáfrica', NO, 'Fuera del plan actual'],
];
export const cobertura = async () => `<header class="cabp"><h1>Cobertura de datos</h1><p>Qué podemos mostrar hoy y qué no. Cuando un dato no existe, lo decimos en lugar de inventarlo.</p></header>
  <section class="panel"><div class="scroll"><table class="cob"><thead><tr><th scope="col">Dato</th><th scope="col" class="iz">Estado</th><th scope="col" class="iz">Detalle</th></tr></thead><tbody>${COB(await detalles()).map(([a, b, c]) => `<tr><th scope="row">${a}</th><td class="iz"><span class="est ${b === SI ? 'ok' : b === PARTE ? 'me' : ''}">${b}</span></td><td class="iz">${c}</td></tr>`).join('')}</tbody></table></div></section>`;

export const mas = D => `<header class="cabp"><h1>Más</h1></header><div class="hoja menu">${[['comparar', 'Comparar equipos'], ['aciertos', 'Aciertos y fallos'], ['metodo', 'Cómo funciona'], ['cobertura', 'Cobertura de datos']].map(([k, t]) => `<a href="#/${k}/${D.dep}">${t}${icono('der')}</a>`).join('')}</div>`;
