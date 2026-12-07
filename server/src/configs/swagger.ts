import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Express } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'API Repostería - Catálogo de productos',
            version: '1.0.0',
            description: 'Documentación de la API de catálogo y envío de imágenes de productos'
        },
        // En localhost el servidor de Express; en el despliegue se usa la URL
        // pública (PUBLIC_URL) o la ruta relativa, que Swagger UI resuelve contra
        // el origen del propio servicio.
        servers: process.env.PUBLIC_URL
            ? [{ url: process.env.PUBLIC_URL.replace(/\/+$/, '') }]
            : [{ url: `http://localhost:${process.env.PORT || 3001}` }, { url: '/' }],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                }
            },
            schemas: {
                Usuario: {
                    type: 'object',
                    properties: {
                        usercod: { type: 'integer', example: 1 },
                        useremail: { type: 'string', format: 'email', example: 'cliente@ejemplo.com' },
                        username: { type: 'string', example: 'cliente' },
                        userpswd: { type: 'string', description: 'Hash de la contraseña almacenado' },
                        userfching: { type: 'string', format: 'date-time' },
                        userpswdest: { type: 'string', example: 'ACT' },
                        userpswdexp: { type: 'string', format: 'date' },
                        userest: { type: 'string', example: 'ACT' },
                        useractcod: { type: 'string', nullable: true },
                        userpswdchg: { type: 'string', format: 'date' },
                        usertipo: { type: 'string', enum: ['PLB', 'ADM', 'AUD'] }
                    }
                },
                Producto: {
                    type: 'object',
                    properties: {
                        id_producto: { type: 'integer', example: 1 },
                        nombre: { type: 'string', example: 'Pastel de chocolate' },
                        descripcion: { type: 'string', nullable: true, example: 'Pastel de 8 porciones' },
                        precio: { type: 'string', example: '350.00' },
                        stock: { type: 'integer', example: 10 },
                        imagen: { type: 'string', nullable: true, example: '1730000000000-123456789.png' },
                        estado: { type: 'boolean', example: true }
                    }
                }
            }
        }
    },
    // Swagger lee los comentarios @swagger de todos los archivos de rutas.
    // Se incluyen .ts (tsx en desarrollo/Render) y .js (si algún día se compila
    // a dist/), así la documentación no queda vacía en silencio.
    apis: [
        path.join(__dirname, '../routes/**/*.ts').replace(/\\/g, '/'),
        path.join(__dirname, '../routes/**/*.js').replace(/\\/g, '/'),
    ]
};

const specs = swaggerJsdoc(options);

export const setupSwagger = (app: Express): void => {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));
};
