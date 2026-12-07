// Carga server/.env sin importar desde dónde se lance el proceso:
//   - raíz del repo: `npx tsx server/src/server.ts` o los scripts seed
//   - dentro de server/: `npm run dev:api` / `npm start` (npm -w pone el cwd ahí)
//   - Render: no hay .env y dotenv no hace nada; las variables ya vienen del
//     entorno de la plataforma (dotenv nunca pisa las que ya existen).
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({
    path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env'),
});
