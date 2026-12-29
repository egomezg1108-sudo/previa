import test from 'node:test';
import assert from 'node:assert/strict';
import { ajustarFutbol, predecirFutbol, marcadores, mercados } from '../public/js/modelo-futbol.js';
import { ajustarNba, predecirNba, normal } from '../public/js/modelo-nba.js';
import { clasificacion, historial, probJugador } from '../public/js/analisis.js';
import { pronosticar } from '../scripts/almacen.mjs';
import { partidoFutbol, partidoNba } from '../scripts/fuentes.mjs';
import { emparejar, buscarJugador, totales } from '../scripts/detalle.mjs';
import { esperarJugador } from '../public/js/modelo-jugador.js';
import { leerCsv, conParadas } from '../scripts/juego.mjs';
import { superar } from '../public/js/modelo-juego.js';
import { medias, sumas, JUGADOR } from '../public/js/detalle.js';
import { demoFutbol, demoNba } from '../scripts/demo.mjs';

const ahora = new Date('2026-12-29T12:00:00Z');
const f = demoFutbol(ahora), n = demoNba(ahora);
const cerca = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('las probabilidades suman 1', () => {
  for (const d of [f, n]) for (const p of Object.values(d.predictions)) cerca(p.p.reduce((a, b) => a + b), 1);
  cerca(marcadores(1.6, 1.1).flat().reduce((a, b) => a + b), 1);
  cerca(normal(0), 0.5); cerca(normal(1.96), 0.975);
});
test('un equipo que gana siempre es favorito', () => {
  const ms = Array.from({ length: 10 }, (_, i) => ({ id: i, c: 'X', s: 'fin', d: `2026-12-${10 + i}T18:00:00.000Z`, h: i % 2 ? 'A' : 'B', a: i % 2 ? 'B' : 'A', hg: i % 2 ? 3 : 0, ag: i % 2 ? 0 : 3 }));
  assert.ok(predecirFutbol(ajustarFutbol(ms, 'X', ahora), 'B', 'A').p[2] > 0.5);
  const b = ms.map(m => ({ ...m, hg: 100 + m.hg * 5, ag: 100 + m.ag * 5 }));
  assert.ok(predecirNba(ajustarNba(b, ahora), 'B', 'A').p[1] > 0.6);
});
test('el modelo no mira partidos posteriores', () => {
  const hasta = '2026-12-10T00:00:00.000Z';
  assert.deepEqual(ajustarFutbol(f.matches, 'D1', hasta), ajustarFutbol(f.matches.filter(m => m.d < hasta), 'D1', hasta));
  assert.deepEqual(ajustarNba(n.matches, hasta), ajustarNba(n.matches.filter(m => m.d < hasta), hasta));
});
test('un pronóstico no cambia una vez empezado el partido', () => {
  const m = { id: 'a', c: 'X', s: 'prog', d: '2026-12-29T18:00:00.000Z', h: 'A', a: 'B' };
  const d = { matches: [m], predictions: {} };
  pronosticar('futbol', d, ahora);
  const antes = structuredClone(d.predictions.a);
  pronosticar('futbol', d, new Date('2026-12-29T18:00:00Z'));
  Object.assign(m, { s: 'fin', hg: 5, ag: 0 });
  pronosticar('futbol', d, new Date('2026-12-30T10:00:00Z'));
  assert.deepEqual(d.predictions.a, antes);
  assert.equal(historial(d).length, 1);
  d.predictions.a.at = '2026-12-29T19:00:00.000Z';
  assert.equal(historial(d).length, 0);
});
test('fútbol: con prórroga cuenta el resultado a 90 minutos', () => {
  const x = { id: 1, utcDate: '2026-12-01T20:00:00Z', status: 'FINISHED', stage: 'LAST_16', homeTeam: { id: 1 }, awayTeam: { id: 2 }, score: { duration: 'PENALTY_SHOOTOUT', fullTime: { home: 6, away: 5 }, regularTime: { home: 1, away: 1 } } };
  const m = partidoFutbol(x, 'CL');
  assert.deepEqual([m.hg, m.ag, m.lg], [1, 1, false]);
  assert.equal(partidoFutbol({ ...x, status: 'POSTPONED' }, 'CL').s, 'otro');
  assert.equal(partidoFutbol({ ...x, homeTeam: { id: null } }, 'CL'), null);
});
test('NBA: estados y equipos ajenos', () => {
  const t = (id, conference) => ({ id, conference });
  const x = { id: 1, date: '2026-12-29', datetime: '2026-12-30T00:30:00.000Z', status: '2026-12-30T00:30:00Z', period: 0, home_team: t(1, 'East'), visitor_team: t(2, 'West'), home_team_score: 0, visitor_team_score: 0 };
  assert.equal(partidoNba(x).s, 'prog');
  assert.equal(partidoNba({ ...x, status: 'Final', period: 4, home_team_score: 110, visitor_team_score: 99 }).hg, 110);
  assert.equal(partidoNba({ ...x, home_team: t(50, '') }), null);
});
test('la clasificación cuadra', () => {
  const t = clasificacion(f.matches, m => m.c === 'D1', true);
  assert.equal(t.length, 12);
  assert.equal(t.reduce((a, x) => a + x.gf - x.gc, 0), 0);
  assert.equal(t.reduce((a, x) => a + x.g - x.p, 0), 0);
});
test('los mercados de goles son coherentes entre sí', () => {
  const k = mercados([1.6, 1.1], 0.45), M = marcadores(1.6, 1.1);
  cerca(k.total.reduce((a, b) => a + b), 1); cerca(k.descanso.r.reduce((a, b) => a + b), 1);
  cerca(k.mas(2), 1 - k.total[0] - k.total[1] - k.total[2]);
  cerca(k.cero[1], 1 - k.local(0)); cerca(k.cero[0], 1 - k.visita(0)); // no encajar = el rival no marca
  cerca(k.uno, M.flatMap((f, i) => f.filter((_, j) => i > j)).reduce((a, b) => a + b, 0));
  assert.ok(k.mas(1) > k.mas(2) && k.descanso.mas(0) < k.mas(0));
});
test('no se estima a un jugador sin datos suficientes', () => {
  assert.equal(probJugador(3, 4, 1.5, 1.5), null);
  assert.equal(probJugador(null, 17, 1.5, 1.5), null);
  const p = probJugador(16, 17, 1.5, 1.5);
  assert.ok(p > 0.4 && p < 0.65 && probJugador(16, 17, 2.5, 1.5) > p);
});
test('estadísticas: empareja partidos y no enlaza jugadores dudosos', () => {
  const teams = { f1: { n: 'Porto' }, f2: { n: 'CD Nacional' }, f3: { n: 'Braga' } };
  const ms = [{ id: 'A', c: 'PPL', d: '2026-12-28T20:00:00.000Z', h: 'f1', a: 'f2', hg: 3, ag: 1 }, { id: 'B', c: 'PPL', d: '2026-12-28T20:00:00.000Z', h: 'f3', a: 'f2', hg: 3, ag: 1 }];
  const x = { fixture: { date: '2026-12-28T20:15:00+00:00' }, league: { id: 94 }, score: { fulltime: { home: 3, away: 1 } }, teams: { home: { id: 7, name: 'FC Porto' }, away: { id: 8, name: 'Nacional' } } };
  assert.equal(emparejar(x, ms, teams).id, 'A');
  assert.equal(emparejar({ ...x, score: { fulltime: { home: 2, away: 1 } } }, ms, teams), null);
  const p = [{ id: 1, k: 'joao silva' }, { id: 2, k: 'jose silva' }, { id: 3, k: 'erling haaland' }];
  assert.equal(buscarJugador('E. Haaland', p), 3); assert.equal(buscarJugador('J. Silva', p), null); assert.equal(buscarJugador('João Silva', p), 1); assert.equal(buscarJugador('M. Haaland', p), null);
});
test('juego: el CSV descarta cuotas y las líneas son coherentes', () => {
  const [m] = leerCsv('Div,Date,HomeTeam,AwayTeam,FTHG,FTAG,HS,AS,HST,AST,HF,AF,HC,AC,HY,AY,HR,AR,B365H\nE0,27/12/2026,A,B,2,1,10,,4,3,9,8,6,5,1,2,0,1,1.90', 'PL', 2026);
  assert.deepEqual(m.corners, [6, 5]); assert.deepEqual(m.tarjetas, [1, 3]); assert.equal(m.tiros, null); assert.ok(!JSON.stringify(m).includes('1.9'));
  assert.ok(superar(10, 1.2, 8.5) > superar(10, 1.2, 9.5)); cerca(superar(3, 1, 0.5), 1 - Math.exp(-3));
});
test('un dato que falta no cuenta como cero', () => {
  const m = medias([[10, null], [20, 4]]);
  assert.equal(m[0], 15); assert.equal(m[1], 4); assert.equal(medias([[null]])[0], null); assert.equal(sumas([[null]])[0], null);
});
test('jugadores: sin 5 partidos no hay estimación y un rival blando la sube', () => {
  const v = JUGADOR.map((_, i) => (i === 0 ? 90 : i === 1 ? 3 : 1)), filas = n => Array.from({ length: n }, () => [1, v]);
  assert.equal(esperarJugador(filas(4), 'tiros', 'DEL'), null); assert.equal(esperarJugador(filas(9), 'tiros', 'POR'), null);
  const x = esperarJugador(filas(9), 'tiros', 'DEL');
  assert.ok(x > 1.72 && x < 3 && esperarJugador(filas(9), 'tiros', 'DEL', 1.3) > x);
  assert.deepEqual(conParadas({ puerta: [5, 3], g: [2, 1] }).paradas, [2, 3]);
  assert.equal(totales({ f1: { j: { j1: [['a', 1, v], ['b', 0, v]] } } }).j1[2][1], 6);
});
