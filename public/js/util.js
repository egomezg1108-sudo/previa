export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const pct = x => (x > 0 && x < 0.01 ? '<1%' : x > 0.99 && x < 1 ? '>99%' : `${Math.round(x * 100)}%`);
export const num = (x, d = 1) => x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
export const con = (x, d = 1) => `${x < 0 ? '−' : '+'} ${num(Math.abs(x), d)}`;
export const cap = s => s[0].toUpperCase() + s.slice(1);
export const llano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fmt = o => { const f = new Intl.DateTimeFormat('es-ES', o); return d => f.format(new Date(d)); };
export const hora = fmt({ hour: '2-digit', minute: '2-digit' });
export const corta = fmt({ day: 'numeric', month: 'short' });
export const larga = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
export const semana = fmt({ weekday: 'short' });
export const conHora = fmt({ day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export const clave = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const sumarDias = (k, n) => { const [a, b, c] = k.split('-').map(Number); return clave(new Date(a, b - 1, c + n)); };

const TRAZOS = {
  inicio: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5', partidos: 'M3 5h18v14H3zM12 5v14M3 9.5h3v5H3M21 9.5h-3v5h3',
  ligas: 'M7 4h10v6a5 5 0 01-10 0zM7 6H3.5v1A3.5 3.5 0 007 10.500M17 6h3.500v1a3.500 3.500 0 01-3.500 3.500M12 15v5M8 20h8',
  jugadores: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7', comparar: 'M4 8h15l-4-4M20 16H5l4 4',
  aciertos: 'M4 20V10M10 20V4M16 20v-7M21 20H3', mas: 'M4 7h16M4 12h16M4 17h16', metodo: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5M12 8v.01',
  buscar: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4', izq: 'M15 5l-7 7 7 7', der: 'M9 5l7 7-7 7',
  estrella: 'M12 3.500l2.600 5.300 5.900.900-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800L3.500 9.700l5.900-.900z',
};
export const icono = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRAZOS[k]}"/></svg>`;

// Favoritos: se guardan solo en este navegador.
const CLAVE = 'previa:favoritos';
let favs;
try { favs = new Set(JSON.parse(localStorage.getItem(CLAVE)) ?? []); } catch { favs = new Set(); }
export const esFav = k => favs.has(k);
export const favoritos = tipo => [...favs].filter(k => k.startsWith(`${tipo}:`)).map(k => k.slice(2));
export function alternarFav(k) {
  favs.has(k) ? favs.delete(k) : favs.add(k);
  try { localStorage.setItem(CLAVE, JSON.stringify([...favs])); } catch { /* navegación privada: dura lo que la página */ }
  return favs.has(k);
}
export const botonFav = (k, nombre) => `<button class="fav" data-fav="${esc(k)}" aria-pressed="${esFav(k)}" aria-label="Guardar ${esc(nombre)} en favoritos">${icono('estrella')}</button>`;

// La fuente da los países en inglés; se traducen con los nombres que ya trae el navegador.
const FIJOS = { England: 'Inglaterra', Scotland: 'Escocia', Wales: 'Gales', 'Northern Ireland': 'Irlanda del Norte', 'Ivory Coast': 'Costa de Marfil', "Côte d’Ivoire": 'Costa de Marfil', Turkey: 'Turquía', 'Bosnia-Herzegovina': 'Bosnia y Herzegovina', 'Congo DR': 'R. D. del Congo', 'DR Congo': 'R. D. del Congo', Congo: 'Congo', 'Korea Republic': 'Corea del Sur', 'Korea, South': 'Corea del Sur', 'Cape Verde Islands': 'Cabo Verde', Kosovo: 'Kosovo', 'Czech Republic': 'Chequia', USA: 'Estados Unidos' };
let paises;
export function pais(n) {
  if (!n || FIJOS[n]) return FIJOS[n] ?? '';
  if (!paises) {
    paises = {};
    try {
      const en = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }), es = new Intl.DisplayNames('es', { type: 'region', fallback: 'none' });
      for (let i = 65; i < 91; i++) for (let j = 65; j < 91; j++) { const c = String.fromCharCode(i, j), x = en.of(c); if (x) paises[x] ??= es.of(c); }
    } catch { /* sin traducción: se muestra tal cual */ }
  }
  return paises[n] ?? n;
}

/** football-data.org pone 00:00 UTC cuando la liga aún no ha fijado la hora. En la NBA esa hora sí es real. */
export const horaDe = m => (/^f\d/.test(m.id) && /T00:00(:00(\.000)?)?Z$/.test(m.d) ? 'Por fijar' : hora(m.d));
