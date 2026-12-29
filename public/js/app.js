// Rutas, navegación, buscador y actualización automática. Cada pantalla vive en js/vistas.
import { $, esc, icono, llano, conHora, alternarFav } from './util.js';
import { CITA } from './vistas/juego.js';
import { cargar, deportes, detalles, juego, jugadores as cargarJugadores, renovar, NOMBRES } from './datos.js';
import { montarGraficos, alPulsarLinea } from './graficos.js';
import { inicio } from './vistas/inicio.js';
import { partidos } from './vistas/partidos.js';
import { partido } from './vistas/partido.js';
import { ligas, liga, equipo } from './vistas/ligas.js';
import { jugadores, jugador } from './vistas/jugadores.js';
import { comparar, aciertos, metodo, cobertura, mas } from './vistas/otras.js';

// `en`: sección del menú que se marca. `solo`: vista exclusiva de fútbol.
const VISTAS = {
  inicio: { f: inicio, t: 'Inicio', solo: true }, partidos: { f: partidos, t: 'Partidos' }, partido: { f: partido, t: 'Partido', en: 'partidos' },
  ligas: { f: ligas, t: 'Competiciones', solo: true }, liga: { f: liga, t: 'Competición', en: 'ligas', solo: true }, equipo: { f: equipo, t: 'Equipo', en: 'ligas', solo: true },
  jugadores: { f: jugadores, t: 'Jugadores', solo: true }, jugador: { f: jugador, t: 'Jugador', en: 'jugadores', solo: true },
  comparar: { f: comparar, t: 'Comparar' }, aciertos: { f: aciertos, t: 'Aciertos' }, metodo: { f: metodo, t: 'Cómo funciona' }, cobertura: { f: cobertura, t: 'Cobertura de datos', en: 'metodo' }, mas: { f: mas, t: 'Más' },
};
const MENU = ['inicio', 'partidos', 'ligas', 'jugadores', 'comparar', 'aciertos', 'metodo', 'mas'];
const EN_MAS = ['comparar', 'aciertos', 'metodo', 'mas'];

let anterior = null, turno = 0, actual = { dep: 'futbol' };

function leerRuta(lista) {
  let [vista, dep, ...args] = location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch { return ''; } });
  if (!lista.includes(dep)) { dep = lista[0]; args = []; }
  if (!Object.hasOwn(VISTAS, vista)) { vista = 'inicio'; args = []; }
  if (VISTAS[vista].solo && dep !== 'futbol') { vista = 'partidos'; args = []; }
  return { vista, dep, args };
}

function marco(vista, dep, lista) {
  const sec = VISTAS[vista].en ?? vista;
  $('nav').innerHTML = MENU.filter(k => !VISTAS[k].solo || dep === 'futbol').map(k => `<a href="#/${k}/${dep}" class="${k === 'mas' ? 'solo-movil' : EN_MAS.includes(k) ? 'solo-ancho' : ''}${EN_MAS.includes(sec) && k === 'mas' ? ' act' : ''}"${k === sec ? ' aria-current="page"' : ''}>${icono(k)}<span>${k === 'ligas' ? 'Ligas' : VISTAS[k].t}</span></a>`).join('');
  $('deporte').hidden = lista.length < 2;
  $('deporte').innerHTML = lista.map(k => `<a href="#/partidos/${k}"${k === dep ? ' aria-current="true"' : ''}>${NOMBRES[k]}</a>`).join('');
}

function fallo(e) {
  console.error(e);
  $('contenido').innerHTML = '<div class="panel vacio"><p>No se han podido cargar los datos. Comprueba tu conexión.</p><button class="boton" data-reintentar>Volver a intentarlo</button></div>';
}

async function pintar({ suave = false } = {}) {
  const yo = ++turno, ruta = location.hash;
  try {
    const lista = await deportes(), { vista, dep, args } = leerRuta(lista), D = await cargar(dep);
    const [html, det, J] = await Promise.all([VISTAS[vista].f(D, args, lista), detalles(), juego()]);
    if (yo !== turno || ruta !== location.hash) return; // el usuario ya cambió de página
    const foco = document.activeElement?.id, pestana = document.activeElement?.hasAttribute?.('data-tab');
    const poner = () => {
      actual = { vista, dep };
      marco(vista, dep, lista);
      $('contenido').innerHTML = html;
      $('contenido').className = '';
      if (!suave && anterior !== null) { void $('contenido').offsetWidth; $('contenido').className = 'entra'; }
      $('aviso').innerHTML = D.mode === 'ejemplo' ? '<p>Datos de ejemplo: equipos inventados y resultados simulados.</p>' : '';
      $('pie').innerHTML = `<p>Estimaciones estadísticas, no consejos de apuestas. <a href="#/metodo/${dep}">Cómo funciona</a> · <a href="#/cobertura/${dep}">Cobertura de datos</a></p><p>${D.mode === 'ejemplo' ? 'Datos simulados' : `Datos de ${dep === 'futbol' ? `football-data.org${det.desde ? ', API-Football' : ''}${J.at ? ` y ${CITA}` : ''}` : 'balldontlie.io'}`}, actualizados el ${conHora(D.updatedAt)}. Horas en tu zona horaria.</p>`;
      const h = $('contenido').querySelector('h1')?.textContent.trim();
      document.title = `${vista === 'inicio' ? 'Fútbol en datos' : h || VISTAS[vista].t} · Previa`;
      montarGraficos();
      if (suave || anterior === null) return;
      // Al cambiar de pestaña o de filtro se conserva la posición; al cambiar de página, no.
      const base = r => r.split('/').slice(0, /^#\/(partido|liga)\//.test(r) ? 4 : 2).join('/');
      if (base(ruta) !== base(anterior)) { scrollTo(0, 0); $('contenido').focus({ preventScroll: true }); }
      else if (pestana) $('contenido').querySelector('.tabs [aria-current]')?.focus({ preventScroll: true });
      else if (foco) $(foco)?.focus({ preventScroll: true });
    };
    poner();
    anterior = ruta || '#';
  } catch (e) { if (yo === turno) fallo(e); }
}

// Un solo punto de escucha para los controles que pintan las vistas.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-fav],[data-linea],[data-reintentar]');
  if (!t) return;
  if (t.dataset.fav) t.setAttribute('aria-pressed', alternarFav(t.dataset.fav));
  else if (t.dataset.linea) alPulsarLinea(t);
  else pintar();
});
document.addEventListener('change', e => { const r = e.target.dataset?.ir; if (r && (e.target.value || e.target.tagName === 'SELECT')) location.hash = r.replace('{v}', encodeURIComponent(e.target.value)); });
document.querySelector('[data-saltar]').onclick = e => { e.preventDefault(); $('contenido').focus(); };

// Buscador
const caja = $('q'), res = $('resultados');
let indice;
async function buscar() {
  const q = llano(caja.value.trim());
  if (q.length < 2) { cerrar(); return; }
  if (!indice) {
    const [D, J] = await Promise.all([cargar('futbol'), cargarJugadores()]);
    const act = new Set(D.matches.flatMap(m => [m.h, m.a])), goles = {};
    for (const x of J.lista) goles[x.id] = (goles[x.id] ?? 0) + x.g;
    indice = [...D.competitions.map(c => ({ t: c.n, s: c.p, h: `#/liga/futbol/${c.id}`, p: 3000 })),
      ...Object.entries(D.teams).filter(([id]) => act.has(id)).map(([id, x]) => ({ t: x.n, s: 'Equipo', h: `#/equipo/futbol/${id}`, p: 2000 })),
      ...Object.entries(J.players).map(([id, x]) => ({ t: x.n, s: D.teams[x.t]?.n ?? 'Jugador', h: `#/jugador/futbol/${id}`, p: goles[id] ?? 0 }))].map(x => ({ ...x, k: ` ${llano(x.t)}` }));
  }
  if (q !== llano(caja.value.trim())) return;
  const xs = indice.filter(x => x.k.includes(` ${q}`) || (q.length > 3 && x.k.includes(q))).sort((a, b) => b.p - a.p).slice(0, 8);
  res.innerHTML = xs.map(x => `<a href="${esc(x.h)}">${esc(x.t)}<small>${esc(x.s)}</small></a>`).join('') || '<p>Sin resultados. Prueba con otro nombre.</p>';
  res.hidden = false;
}
const cerrar = () => { res.hidden = true; };
deportes().then(l => { $('buscador').hidden = !l.includes('futbol'); }).catch(() => {});
caja.oninput = () => buscar().catch(() => { res.innerHTML = '<p>El buscador no está disponible ahora mismo.</p>'; res.hidden = false; });
caja.onfocus = () => { if (caja.value) caja.oninput(); };
$('buscador').onkeydown = e => {
  const xs = [...res.querySelectorAll('a')], i = xs.indexOf(document.activeElement);
  if (e.key === 'Escape') { cerrar(); caja.focus(); caja.select(); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); (xs[i + 1] ?? xs[0])?.focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? xs[i - 1] : caja).focus(); }
  else if (e.key === 'Enter' && document.activeElement === caja && xs[0] && !res.hidden) xs[0].click();
};
document.addEventListener('pointerdown', e => { if (!e.target.closest('#buscador')) cerrar(); });
res.onclick = e => { if (e.target.closest('a')) { cerrar(); caja.value = ''; } };

// Datos nuevos: se consultan cada 5 minutos, solo con la página visible.
let ultima = Date.now();
async function refrescar() {
  if (document.hidden || Date.now() - ultima < 295000) return;
  ultima = Date.now();
  try { if (await renovar(actual.dep)) { indice = null; await pintar({ suave: true }); } } catch { /* se reintenta en la siguiente vuelta */ }
}
setInterval(refrescar, 300000);
document.addEventListener('visibilitychange', refrescar);

addEventListener('hashchange', () => { cerrar(); pintar(); });
pintar();
