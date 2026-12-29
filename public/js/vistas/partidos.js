import { esc, clave, larga, cap, semana, sumarDias, icono } from '../util.js';
import { fila, dia, enJuego, porJugar, vacio } from '../componentes.js';

const ESTADOS = { todos: ['Todos', () => true], directo: ['En juego', enJuego], proximos: ['Próximos', porJugar], final: ['Finalizados', m => m.s === 'fin'] };

export function partidos(D, [fecha, est, comp]) {
  const hoy = clave(new Date()), { dep } = D;
  if (!/^\d{4}-\d\d-\d\d$/.test(fecha ?? '')) fecha = hoy;
  if (est && !Object.hasOwn(ESTADOS, est) && D.por[est]) { location.replace(`#/partido/${dep}/${encodeURIComponent(est)}`); return ''; } // enlaces antiguos
  if (!Object.hasOwn(ESTADOS, est ?? '')) est = 'todos';
  if (!D.comp[comp]) comp = '';
  const del = dia(D, fecha), ms = del.filter(ESTADOS[est][1]).filter(m => !comp || m.c === comp);
  const ruta = (f, e = est, c = comp) => `#/partidos/${dep}/${f}/${e}${c ? `/${c}` : ''}`;
  const hay = new Set(D.matches.map(m => clave(m.d)));
  const tira = Array.from({ length: 7 }, (_, i) => sumarDias(fecha, i - 3)).map(k => `<a href="${ruta(k)}"${k === fecha ? ' aria-current="date"' : ''} class="${hay.has(k) ? '' : 'sin'}"><small>${k === hoy ? 'hoy' : semana(`${k}T12:00`)}</small>${Number(k.slice(8))}</a>`).join('');
  let cuerpo = D.competitions.map(c => {
    const xs = ms.filter(m => m.c === c.id);
    return xs.length ? `<section><div class="tit"><h2>${dep === 'futbol' ? `<a href="#/liga/futbol/${c.id}">${esc(c.n)}</a>` : esc(c.n)}</h2><span class="nota">${esc(c.p ?? '')}</span></div><div class="hoja">${xs.map(m => fila(D, m)).join('')}</div></section>` : '';
  }).join('');
  if (!ms.length) {
    const sig = D.matches.find(m => clave(m.d) > fecha && (!comp || m.c === comp)) ?? D.matches.filter(m => !comp || m.c === comp).at(-1);
    cuerpo = del.length && (est !== 'todos' || comp) ? vacio(est === 'directo' ? 'No hay partidos en juego ahora mismo.' : 'Ningún partido de este día cumple los filtros.', `<a class="boton" href="${ruta(fecha, 'todos', '')}">Quitar filtros</a>`)
      : vacio('No hay partidos este día.', sig ? `<a class="boton" href="${ruta(clave(sig.d), 'todos')}">Ver el ${larga(sig.d)}</a>` : '');
  }
  return `<header class="cabp"><h1>${fecha === hoy ? 'Partidos de hoy' : cap(larga(`${fecha}T12:00`))}</h1>${fecha === hoy ? '' : `<a class="boton" href="${ruta(hoy)}">Ir a hoy</a>`}</header>
  <div class="filtros"><div class="tira"><a class="boton" href="${ruta(sumarDias(fecha, -1))}" aria-label="Día anterior">${icono('izq')}</a><div>${tira}</div><a class="boton" href="${ruta(sumarDias(fecha, 1))}" aria-label="Día siguiente">${icono('der')}</a></div>
    <input type="date" value="${fecha}" aria-label="Elegir día" data-ir="#/partidos/${dep}/{v}/${est}${comp ? `/${comp}` : ''}">
    <div class="chips" role="group" aria-label="Estado">${Object.entries(ESTADOS).map(([k, [t, f]]) => `<a class="chip" href="${ruta(fecha, k)}"${k === est ? ' aria-current="true"' : ''}>${t} <small>${del.filter(f).filter(m => !comp || m.c === comp).length}</small></a>`).join('')}</div>
    ${D.competitions.length > 1 ? `<select aria-label="Competición" data-ir="#/partidos/${dep}/${fecha}/${est}/{v}"><option value="">Todas las competiciones</option>${D.competitions.map(c => `<option value="${c.id}"${c.id === comp ? ' selected' : ''}>${esc(c.n)}</option>`).join('')}</select>` : ''}</div>
  ${est === 'directo' ? '<p class="nota">Los marcadores llegan con retraso. Esta página busca datos nuevos cada 5 minutos.</p>' : ''}
  <div class="lote">${cuerpo}</div>`;
}
