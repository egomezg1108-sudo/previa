// Gráfico de líneas propio: cursor vertical, lectura de todas las series, teclado y tabla alternativa.
import { esc } from './util.js';
const pendientes = new Map();
let n = 0;

/** series: [{ n, cl, y: [números] }] · x: etiquetas del eje · que: qué se mide */
export function lineas({ series, x, que }) {
  const id = `g${++n}`;
  pendientes.set(id, { series, x, que });
  const largo = Math.max(...series.map(s => s.y.length));
  return `<figure class="graf"><div class="leyenda">${series.length > 1 ? series.map(s => `<span><i class="lin ${s.cl}"></i>${esc(s.n)}</span>`).join('') : ''}</div>
    <div class="lienzo" id="${id}" tabindex="0" role="img" aria-label="${esc(que)}: ${series.map(s => `${esc(s.n)} termina en ${s.y.at(-1)}`).join('; ')}. Usa las flechas para recorrerlo."></div>
    <details><summary>Ver como tabla</summary><div class="scroll"><table><thead><tr><th scope="col">${esc(x.nombre)}</th>${series.map(s => `<th scope="col">${esc(s.n)}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: largo }, (_, i) => `<tr><td>${esc(x.de(i))}</td>${series.map(s => `<td>${s.y[i] ?? '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></figure>`;
}

function dibujar(el, { series, x }) {
  const W = el.clientWidth, H = 220, L = 34, R = 14, T = 12, B = 26;
  if (!W) return;
  const largo = Math.max(2, ...series.map(s => s.y.length)), alto = Math.max(1, ...series.flatMap(s => s.y));
  const paso = [1, 2, 5, 10, 20, 25, 50].find(p => alto / p <= 4.5) ?? 100, tope = Math.ceil(alto / paso) * paso;
  const X = i => L + i * (W - L - R) / (largo - 1), Y = v => H - B - v * (H - T - B) / tope;
  let s = '';
  for (let v = 0; v <= tope; v += paso) s += `<line class="rej" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  const cada = Math.ceil(largo / Math.max(2, Math.floor(W / 90)));
  for (let i = 0; i < largo; i += cada) s += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${esc(x.eje(i))}</text>`;
  for (const q of series) if (q.y.length) s += `<polyline class="${q.cl}" points="${q.y.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/><circle class="${q.cl}" r="4.500" cx="${X(q.y.length - 1)}" cy="${Y(q.y.at(-1))}"/>`;
  el.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true">${s}<line class="cur" y1="${T}" y2="${H - B}" hidden/></svg><div class="tip" hidden></div>`;
  const cur = el.querySelector('.cur'), tip = el.querySelector('.tip');
  let act = largo - 1;
  const ver = i => {
    act = Math.max(0, Math.min(largo - 1, i));
    cur.removeAttribute('hidden'); cur.setAttribute('x1', X(act)); cur.setAttribute('x2', X(act));
    tip.hidden = false; tip.replaceChildren();
    const cab = document.createElement('small'); cab.textContent = x.de(act); tip.append(cab);
    for (const q of series) if (q.y[act] != null) {
      const f = document.createElement('div'), k = document.createElement('i'), v = document.createElement('strong');
      k.className = `lin ${q.cl}`; v.textContent = q.y[act]; f.append(k, v, ` ${q.n}`); tip.append(f);
    }
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, X(act) - tip.offsetWidth / 2))}px`;
  };
  const fuera = () => { cur.setAttribute('hidden', ''); tip.hidden = true; };
  el.onpointermove = el.onpointerdown = e => ver(Math.round((e.clientX - el.getBoundingClientRect().left - L) / ((W - L - R) / (largo - 1))));
  el.onpointerleave = fuera; el.onblur = fuera; el.onfocus = () => ver(act);
  el.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); ver(act + d); } };
}

let ob;
export function montarGraficos() {
  ob?.disconnect();
  ob = new ResizeObserver(es => es.forEach(e => dibujar(e.target, e.target.graf)));
  for (const [id, g] of pendientes) { const el = document.getElementById(id); if (el) { el.graf = g; ob.observe(el); } }
  pendientes.clear();
}

/** Reparto de goles totales con línea seleccionable. */
export function golesTotales(total, mas, pct) {
  const max = Math.max(...total);
  return `<div class="goles" data-goles><div class="chips" role="group" aria-label="Línea de goles">${[0.5, 1.5, 2.5, 3.5, 4.5].map(l => `<button class="chip" data-linea="${l}" data-p="${pct(mas(l))}" data-q="${pct(1 - mas(l))}" aria-pressed="${l === 2.5}">${String(l).replace('.', ',')}</button>`).join('')}</div>
    <p class="lee" aria-live="polite"><strong>${pct(mas(2.5))}</strong> de que haya más de <span>2,5</span> goles · <em>${pct(1 - mas(2.5))}</em> de que haya menos</p>
    <div class="cols">${total.map((x, k) => `<div class="col${k > 2.5 ? ' on' : ''}" data-k="${k}"><small>${pct(x)}</small><i style="height:${Math.max(2, x / max * 120)}px"></i><span>${k === 6 ? '6+' : k}</span></div>`).join('')}</div><p class="nota">Goles totales del partido y probabilidad de cada cifra.</p></div>`;
}
export function alPulsarLinea(b) {
  const g = b.closest('[data-goles]'), l = Number(b.dataset.linea);
  g.querySelectorAll('[data-linea]').forEach(x => x.setAttribute('aria-pressed', x === b));
  g.querySelector('.lee strong').textContent = b.dataset.p; g.querySelector('.lee em').textContent = b.dataset.q; g.querySelector('.lee span').textContent = b.textContent;
  g.querySelectorAll('.col').forEach(c => c.classList.toggle('on', Number(c.dataset.k) > l));
}
