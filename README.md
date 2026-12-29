# Previa

Probabilidades, estadísticas y jugadores de fútbol (y NBA), explicados. "Previa" es un nombre provisional.

- `npm start`: abre la web en http://localhost:4173. Sin datos reales, crea datos de ejemplo.
- `npm run update`: descarga datos reales y guarda los pronósticos. Necesita `.env` (copia `.env.example`).
- `npm test`: pruebas de los cálculos.

GitHub actualiza y publica la web solo: cada hora de 11 a 23 UTC y dos veces de madrugada (`.github/workflows/publicar.yml`).
Para publicar se sube solo la carpeta `public`. Nunca subas `.env`.

Haz copia de `public/data`: contiene el historial de pronósticos y la evolución de los jugadores, que no se pueden reconstruir.
Un pronóstico solo cuenta si se guardó antes del partido.

## Dónde está cada cosa

- `scripts/fuentes.mjs`: competiciones y traducción de cada API a nuestro formato. Aquí se añade un proveedor nuevo.
- `scripts/update.mjs`: qué se descarga y cada cuánto. `scripts/almacen.mjs`: pronósticos y comprobación del modelo.
- `scripts/detalle.mjs`: estadísticas, alineaciones y jugadores de API-Football (`API_FOOTBALL_KEY`, opcional). El plan gratuito solo da ayer, hoy y mañana: lo que no se guarda a tiempo se pierde.
- `public/js/modelo-*.js`: los modelos. `public/js/analisis.js`: estadísticas a partir de resultados.
- `public/js/vistas/`: una función por pantalla. `public/js/app.js`: rutas, buscador y actualización automática.

Toda cifra lleva una etiqueta: Dato (publicado por la fuente), Predicción (modelo comprobado) o Estimación (sin comprobar).
