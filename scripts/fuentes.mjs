// Traducción de cada API a nuestro formato común.
// En orden de importancia. `g` agrupa en la web; `p` es el país o ámbito.
export const COMPETICIONES = {
  PL: { n: 'Premier League', p: 'Inglaterra', g: 'Cinco grandes ligas' },
  PD: { n: 'LaLiga', p: 'España', g: 'Cinco grandes ligas' },
  BL1: { n: 'Bundesliga', p: 'Alemania', g: 'Cinco grandes ligas' },
  SA: { n: 'Serie A', p: 'Italia', g: 'Cinco grandes ligas' },
  FL1: { n: 'Ligue 1', p: 'Francia', g: 'Cinco grandes ligas' },
  CL: { n: 'Champions League', p: 'Europa', g: 'Competiciones europeas' },
  PPL: { n: 'Liga Portugal', p: 'Portugal', g: 'Otras ligas europeas' },
  DED: { n: 'Eredivisie', p: 'Países Bajos', g: 'Otras ligas europeas' },
};
const ESTADO = { SCHEDULED: 'prog', TIMED: 'prog', LIVE: 'vivo', IN_PLAY: 'vivo', PAUSED: 'vivo', FINISHED: 'fin' };

export function partidoFutbol(x, comp) {
  if (!x.homeTeam?.id || !x.awayTeam?.id) return null; // eliminatorias aún sin rivales
  // En prórroga o penaltis, el 1X2 se decide con el resultado de los 90 minutos.
  const g = x.score?.duration && x.score.duration !== 'REGULAR' ? x.score.regularTime : x.score?.fullTime;
  const conGoles = Number.isFinite(g?.home) && Number.isFinite(g?.away);
  const descanso = Number.isFinite(x.score?.halfTime?.home) && Number.isFinite(x.score?.halfTime?.away);
  let s = ESTADO[x.status] ?? 'otro';
  if (s === 'fin' && !conGoles) s = 'otro';
  return {
    id: `f${x.id}`, c: comp, d: new Date(x.utcDate).toISOString(), h: `f${x.homeTeam.id}`, a: `f${x.awayTeam.id}`, s,
    // En juego, el marcador es el último que publica la fuente (llega con retraso).
    ...((s === 'fin' || (s === 'vivo' && conGoles)) && { hg: g.home, ag: g.away }),
    ...(s === 'fin' && descanso && { h1: x.score.halfTime.home, a1: x.score.halfTime.away }),
    ...(x.matchday && { r: x.matchday }),
    lg: x.stage === 'REGULAR_SEASON' || x.stage === 'LEAGUE_STAGE',
  };
}

const POS = { Goalkeeper: 'POR', Defence: 'DEF', Midfield: 'MED', Offence: 'DEL' };
const posicion = p => POS[p] ?? (/back/i.test(p ?? '') ? 'DEF' : /midfield/i.test(p ?? '') ? 'MED' : /wing|forward|striker/i.test(p ?? '') ? 'DEL' : null);
export const jugador = (x, equipo) => ({
  n: x.name, t: equipo,
  ...(posicion(x.position ?? x.section) && { p: posicion(x.position ?? x.section) }),
  ...(x.dateOfBirth && { b: x.dateOfBirth }), ...(x.nationality && { c: x.nationality }),
});

export function partidoNba(x) {
  const ok = t => t?.conference === 'East' || t?.conference === 'West'; // excluye All-Star y rivales de exhibición
  if (!ok(x.home_team) || !ok(x.visitor_team)) return null;
  const fecha = x.datetime ?? (/^\d{4}-\d\d-\d\dT/.test(x.status) ? x.status : null);
  const fin = /^final/i.test(x.status ?? '');
  const conPuntos = x.home_team_score > 0 && x.visitor_team_score > 0;
  const s = fin ? (conPuntos ? 'fin' : 'otro') : /postponed|cancel/i.test(x.status ?? '') ? 'otro' : x.period > 0 ? 'vivo' : 'prog';
  // Sin hora exacta se usa la medianoche de Nueva York, que nunca es posterior al inicio.
  const d = new Date(fecha ?? `${x.date.slice(0, 10)}T05:00:00Z`).toISOString();
  return {
    id: `n${x.id}`, c: 'NBA', d, h: `n${x.home_team.id}`, a: `n${x.visitor_team.id}`, s,
    ...(s === 'fin' && { hg: x.home_team_score, ag: x.visitor_team_score }),
    lg: !x.postseason,
  };
}
