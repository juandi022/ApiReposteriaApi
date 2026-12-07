/**
 * Ejecuta scripts/seed-catalogo.sql contra la base configurada en .env.
 *
 * Uso:  npm run seed:catalogo
 *
 * Reutiliza las mismas variables (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD,
 * DB_NAME, DB_SSL, DB_CA) que el backend, así el catálogo precargado cae en la
 * misma base del proyecto. El SQL es idempotente: se puede correr varias veces.
 */
import '../src/configs/env.js';
import fs from 'node:fs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const carpetaScript = path.dirname(fileURLToPath(import.meta.url));
const archivoSql = path.join(carpetaScript, 'seed-catalogo.sql');

const sql = readFileSync(archivoSql, 'utf8');

// TiDB Cloud (y cualquier MySQL en la nube) exige TLS: sin esto el seed fallaba
// con "Connection requires TLS" aunque la API sí se conectara bien.
const usarSSL = String(process.env.DB_SSL || '').toLowerCase() === 'true';
const ssl = usarSSL
  ? (process.env.DB_CA ? { ca: fs.readFileSync(process.env.DB_CA) } : {})
  : undefined;

const conexion = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || '',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || '',
  ssl,
  multipleStatements: true,
});

try {
  const [antes] = await conexion.query(
    'SELECT COUNT(*) AS total FROM productos WHERE estado = 1'
  );
  const totalAntes = (antes as Array<{ total: number }>)[0].total;
  console.log(`Productos activos antes de la carga: ${totalAntes}`);

  await conexion.query(sql);

  const [despues] = await conexion.query(
    'SELECT COUNT(*) AS total FROM productos WHERE estado = 1'
  );
  const totalDespues = (despues as Array<{ total: number }>)[0].total;

  console.log(`Catálogo precargado correctamente. Productos activos ahora: ${totalDespues} (+${totalDespues - totalAntes} nuevos)`);
  console.log('Archivo ejecutado:', archivoSql);
} catch (error) {
  console.error('No se pudo ejecutar el seed del catálogo:', error);
  process.exitCode = 1;
} finally {
  await conexion.end();
}
