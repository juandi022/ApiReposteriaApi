import 'dotenv/config';
import fs from 'node:fs';
import { Sequelize } from "sequelize";

// Mismas variables de entorno que usa el proyecto de compras/proveedores,
// así se puede reutilizar el mismo archivo .env
const {
    DB_PORT,
    DB_HOST,
    DB_USER,
    DB_PASSWORD,
    DB_NAME,
    DB_SSL,
    DB_CA
} = process.env;

// Las nubes de MySQL (TiDB Cloud, etc.) exigen conexión TLS.
// DB_SSL=true la activa; DB_CA es opcional (ruta del certificado de la nube).
// En local, sin DB_SSL, todo sigue igual que antes.
const usarSSL = String(DB_SSL || '').toLowerCase() === 'true';
const dialectOptions = usarSSL
    ? { ssl: DB_CA ? { ca: fs.readFileSync(DB_CA) } : {} }
    : undefined;

const db = new Sequelize(
    DB_NAME || '',
    DB_USER || '',
    DB_PASSWORD || '',
    {
        host: DB_HOST || 'localhost',
        port: Number(DB_PORT || 3306),
        dialect: "mysql",
        dialectOptions,
        logging: false
    }
);

export default db;
