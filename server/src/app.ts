import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import db from './configs/db.js';
import rutasFunciones from "./routes/Funcion/rutasFunciones.js";
import rutasRoles from "./routes/Rol/rutasRoles.js";
import rutasUsuarios from './routes/Usuario/rutasUsuarios.js';
import rutasProveedores from './routes/Proveedor/rutasProveedores.js';
import rutasCompras from './routes/Compra/rutasCompras.js';
import rutasCatalogo from './routes/Catalogo/rutasCatalogo.js';
import rutasCarrito from './routes/Carrito/rutasCarrito.js';
import rutasFuncionesRoles from './routes/FuncionesRoles/rutasFuncionesRoles.js';
import rutasRolesUsuarios from './routes/RolesUsuarios/rutasRolesUsuarios.js';
import rutasAutenticacion from './routes/Security/rutaAutenticacion.js';
import rutasRegistro from './routes/Security/rutaRegistro.js';
import { setupSwagger } from './configs/swagger.js';
import { RUTA_IMAGENES } from './configs/archivos.js';
import ImagenProducto from './models/ImagenProducto.js';
import { ErrorNegocio } from './utils/errores.js';

const app = express();

// Render (y cualquier proxy inverso) termina el TLS y reenvía la petición:
// el cliente real viene en X-Forwarded-For. Sin esto req.ip es la del proxy,
// todas las sesiones quedan con la misma IP y el bloqueo por intentos no sirve.
// 1 = confiamos solo en el salto del proxy de la plataforma, no en cabeceras
// inventadas por el cliente.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// CORS: se limita a los orígenes del frontend declarados en FRONTEND_URL
// (acepta una lista separada por comas). El navegador envía solo
// protocolo+host+puerto, así que se descartan rutas y barras finales:
// https://usuario.github.io/ApiReposteriaApi -> https://usuario.github.io
// Sin FRONTEND_URL se mantiene abierto, como siempre, para no romper el
// desarrollo local ni Swagger UI.
const origenesPermitidos = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((valor) => {
        const limpio = valor.trim().replace(/\/+$/, '');
        if (!limpio) return '';
        try {
            return new URL(limpio).origin;
        } catch {
            return limpio;
        }
    })
    .filter(Boolean);

if (origenesPermitidos.length === 0) {
    console.warn(
        'AVISO: FRONTEND_URL no está definida; la API acepta peticiones de cualquier origen (CORS abierto).'
    );
}

app.use(
    cors({
        origin: origenesPermitidos.length
            ? (origin, cb) => {
                // Sin cabecera Origin (curl, Swagger UI, recarga directa) no hay
                // CORS que verificar: se deja pasar.
                if (!origin || origenesPermitidos.includes(origin.replace(/\/+$/, ''))) {
                    return cb(null, true);
                }
                console.warn(`CORS: origen rechazado ${origin}`);
                return cb(null, false);
            }
            : true,
    })
);

// 1 MB por defecto: con el límite histórico de 100 kB un guardado grande del
// catálogo (descripciones largas) fallaba con 413 sin explicación en el sitio.
app.use(express.json({ limit: process.env.LIMITE_CUERPO_JSON || '1mb' }));
app.use(morgan('combined'));

// Sondeo de vida: lo usan UptimeRobot y los monitores para evitar que
// el servicio "duerma". Responde 200 solo si la base de datos contesta.
app.get('/api/health', async (_req, res) => {
    try {
        await db.query('SELECT 1');
        res.json({ ok: true, db: 'up' });
    } catch {
        res.status(503).json({ ok: false, db: 'down' });
    }
});

app.use('/api/usuarios', rutasUsuarios);
app.use('/api/funciones', rutasFunciones);
app.use('/api/roles', rutasRoles);
app.use('/api/proveedores', rutasProveedores);
app.use('/api/compras', rutasCompras);
app.use('/api/funciones-roles', rutasFuncionesRoles);
app.use('/api/roles-usuarios', rutasRolesUsuarios);
app.use('/api/security', rutasAutenticacion);
app.use('/api/security', rutasRegistro);
app.use('/api/catalogo', rutasCatalogo);
app.use('/api/carrito', rutasCarrito);

// Sirve las imágenes: http://localhost:3001/img/<archivo>
// 1) Archivos heredados que sigan en disco (desarrollo local).
// 2) Si no existen, el binario guardado en TiDB (sobrevive a los redeploys).
app.use('/img', express.static(RUTA_IMAGENES, { index: false }));
app.get('/img/:nombre', async (req, res, next) => {
    try {
        const imagen = await ImagenProducto.findByPk(req.params.nombre);

        if (!imagen) {
            res.status(404).json({
                error: 'Imagen no encontrada',
                codigo: 'IMAGEN_NO_ENCONTRADA'
            });
            return;
        }

        // El nombre es único e inmutable: se puede cachear para siempre.
        res.set('Content-Type', imagen.mime);
        res.set('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(imagen.contenido);
    } catch (error) {
        next(error);
    }
});

// Documentación Swagger: http://localhost:3001/api-docs
setupSwagger(app);

// Ninguna ruta de la API coincide: mejor 404 en JSON que el HTML de Express,
// que el frontend no puede interpretar y muestra como "error inesperado".
app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'La ruta de la API no existe', codigo: 'RUTA_INEXISTENTE' });
});

// Cualquier ruta fuera de /api (p. ej. /img/<archivo> borrado tras un redeploy).
app.use((_req, res) => {
    res.status(404).json({ error: 'Recurso no encontrado', codigo: 'NO_ENCONTRADO' });
});

/**
 * Manejador central de errores: siempre JSON, nunca la traza de pila.
 * Express solo llama al middleware de error con 4 argumentos.
 */
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
        next(err);
        return;
    }

    // Error de negocio conocido (reglas de stock, integridad, pagos, etc.).
    if (err instanceof ErrorNegocio) {
        res.status(err.status).json({ error: err.message, mensaje: err.message });
        return;
    }

    // JSON malformado (400) o cuerpo demasiado grande (413): legibles en el sitio.
    const estatus = Number(
        (err as { status?: number; statusCode?: number }).status
        ?? (err as { statusCode?: number }).statusCode
        ?? 0
    );
    if (estatus >= 400 && estatus < 600) {
        const mensaje = estatus === 413
            ? 'La información enviada supera el tamaño permitido.'
            : 'La petición no se pudo leer. Verifica los datos enviados.';
        res.status(estatus).json({ error: mensaje, codigo: 'PETICION_INVALIDA' });
        return;
    }

    console.error(`Error no controlado en ${req.method} ${req.originalUrl}:`, err);
    res.status(500).json({ error: 'Error interno del servidor', codigo: 'ERROR_INTERNO' });
});

export default app;