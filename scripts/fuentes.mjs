// Traducción de cada API a nuestro formato común.
export const COMPETICIONES = {
  PD: 'LaLiga', PL: 'Premier League', SA: 'Serie A', BL1: 'Bundesliga', FL1: 'Ligue 1',
  CL: 'Champions League', PPL: 'Liga Portugal', DED: 'Eredivisie', ELC: 'Championship', BSA: 'Brasileirão',
};
const ESTADO = { SCHEDULED: 'prog', TIMED: 'prog', LIVE: 'vivo', IN_PLAY: 'vivo', PAUSED: 'vivo', FINISHED: 'fin' };

export function partidoFutbol(x, comp) {
  if (!x.homeTeam?.id || !x.awayTeam?.id) return null; // eliminatorias aún sin rivales
  // En prórroga o penaltis, el 1X2 se decide con el resultado de los 90 minutos.
  const g = x.score?.duration && x.score.duration !== 'REGULAR' ? x.score.regularTime : x.score?.fullTime;
  const conGoles = Number.isFinite(g?.home) && Number.isFinite(g?.away);
  let s = ESTADO[x.status] ?? 'otro';
  if (s === 'fin' && !conGoles) s = 'otro';
  return {
    id: `f${x.id}`, c: comp, d: new Date(x.utcDate).toISOString(), h: `f${x.homeTeam.id}`, a: `f${x.awayTeam.id}`, s,
    ...(s === 'fin' && { hg: g.home, ag: g.away }),
    ...(x.matchday && { r: x.matchday }),
    lg: x.stage === 'REGULAR_SEASON' || x.stage === 'LEAGUE_STAGE',
  };
}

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
