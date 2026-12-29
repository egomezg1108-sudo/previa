# Previa

Probabilidades de fútbol y NBA, explicadas. "Previa" es un nombre provisional.

- `npm start`: abre la web en http://localhost:4173. Sin datos reales, crea datos de ejemplo.
- `npm run update`: descarga datos reales y guarda los pronósticos. Necesita `.env` (copia `.env.example`).
- `npm test`: pruebas de los cálculos.

Para publicar se sube solo la carpeta `public`. Nunca subas `.env`.

`npm run update` debe ejecutarse varias veces al día: un pronóstico solo cuenta si se guardó antes del partido.
Haz copia de `public/data`: contiene el historial de pronósticos, que no se puede reconstruir.
