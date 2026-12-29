// Servidor local solo para probar. En producción basta con subir la carpeta "public".
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize, sep } from 'node:path';
const raiz = fileURLToPath(new URL('../public', import.meta.url));
const tipos = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
const puerto = Number(process.env.PORT) || 4173;
createServer(async (req, res) => {
  try {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = normalize(join(raiz, ruta === '/' ? 'index.html' : ruta));
    if (!f.startsWith(raiz + sep)) throw 0;
    const cuerpo = await readFile(f);
    res.writeHead(200, { 'content-type': `${tipos[extname(f)] ?? 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store' }).end(cuerpo);
  } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No encontrado'); }
}).listen(puerto, '127.0.0.1', () => console.log(`Previa en http://localhost:${puerto}`));
