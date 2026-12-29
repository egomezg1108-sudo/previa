// Estadísticas detalladas de un partido: qué se guarda, en qué orden y cómo se resume. Lo usan la descarga y la web.
// [clave en la API, nombre, decimales]
export const EQUIPO = [['Total Shots', 'Tiros'], ['Shots on Goal', 'Tiros a puerta'], ['expected_goals', 'Goles esperados por tiros', 2], ['Corner Kicks', 'Córners'], ['Fouls', 'Faltas'], ['Yellow Cards', 'Amarillas'], ['Red Cards', 'Rojas'], ['Ball Possession', 'Posesión (%)'], ['Total passes', 'Pases', 0], ['Passes accurate', 'Pases acertados', 0], ['Offsides', 'Fueras de juego'], ['Goalkeeper Saves', 'Paradas'], ['Shots insidebox', 'Tiros dentro del área']];
export const JUGADOR = [['games.minutes', 'Minutos'], ['shots.total', 'Tiros'], ['shots.on', 'Tiros a puerta'], ['goals.total', 'Goles'], ['goals.assists', 'Asistencias'], ['passes.total', 'Pases'], ['passes.key', 'Pases clave'], ['tackles.total', 'Entradas'], ['tackles.interceptions', 'Intercepciones'], ['duels.total', 'Duelos'], ['duels.won', 'Duelos ganados'], ['dribbles.success', 'Regates'], ['fouls.committed', 'Faltas cometidas'], ['fouls.drawn', 'Faltas recibidas'], ['cards.yellow', 'Amarillas'], ['cards.red', 'Rojas'], ['goals.saves', 'Paradas']];
export const J = Object.fromEntries(JUGADOR.map(([, n], i) => [n, i]));

/** Media de cada estadística; null si no hay ningún dato. Los huecos no cuentan como cero. */
export const medias = filas => EQUIPO.map((_, i) => {
  const xs = filas.map(f => f[i]).filter(x => x != null);
  return xs.length ? xs.reduce((a, b) => a + b) / xs.length : null;
});
/** Suma por jugador; null si la fuente no dio ese dato en ningún partido. */
export const sumas = filas => JUGADOR.map((_, i) => {
  const xs = filas.map(f => f[i]).filter(x => x != null);
  return xs.length ? xs.reduce((a, b) => a + b) : null;
});
