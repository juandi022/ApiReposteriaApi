# Repostería — sistema de gestión (API + frontend)

Aplicación de escritorio web para una repostería: tienda con catálogo y carrito
(con pago PayPal en moneda local → USD), y panel administrativo de usuarios,
roles, funciones, proveedores, compras y pedidos.

Monorepo con **npm workspaces**, cada mitad con su propia carpeta y `package.json`:

| Capa | Tecnología |
|---|---|
| Frontend (`client/`) | React 19, React Router 7, Vite 8, Tailwind 4, lucide-react, TypeScript 7, ESLint 10 |
| Backend (`server/`) | Express 5, Sequelize 6 (dialecto MySQL), Passport-JWT, express-validator, Nodemailer, multer, Swagger |
| Datos | MySQL local o TiDB Cloud (MySQL compatible, TLS en el puerto que indica *Connect*; Starter: 4000) |
| Despliegue | GitHub Pages (frontend) + Render (API) — ver [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md) |

---

## Estructura

```
client/                         FRONTEND (Vite + TypeScript)
  index.html, vite.config.ts
  src/
    main.tsx, AppRouter.tsx     arranque y rutas del frontend
    api.ts                      cliente HTTP único (URL base, token, errores)
    types/                      tipos compartidos (index.ts, Usuario, Producto, Carrito)
    auth/                       AuthProvider, guards de ruta, validaciones de formulario
    pages/                      pantallas (Login, Catalogo, Pedidos, Roles, Compras, …)
    components/                 UI reutilizable (CrudModulo, PanelCarrito, TablaUsuarios, …)
    services/                   acceso a datos del frontend (usuarioService, catalogoService, carritoService)
    hooks/                      useFormularioValidado, useCarrito
    utils/                      formateo (moneda, fechas)
    styles/                     index.css, estilos.css
server/                         BACKEND (Express + Sequelize)
  src/
    server.ts, app.ts           arranque y armado del backend
    routes/                     una carpeta por módulo (/api/usuarios, /api/catalogo, …)
    controllers/                lógica de cada endpoint
    models/                     modelos Sequelize (usuarios, roles, funciones, productos, pedidos, sesiones, …)
    configs/                    db, passport, permisos, roles, seedInicial, correo, archivos (multer), swagger, migraciones
    services/                   pasarela de pago y correos
    utils/                      errores de negocio
  public/img/                   imágenes heredadas en disco (las nuevas van a TiDB)
  scripts/                      seed del catálogo (.sql + .ts), datos de prueba para Swagger
  .env                          secretos locales (no se commitea)
docs/DESPLIEGUE.md              guía de despliegue (Render + TiDB + Pages)
```

## Requisitos

- Node.js **22.12 o superior** (Vite 8 lo exige; ver `engines` en `package.json`).
- MySQL local **o** un cluster TiDB Cloud Starter (sin tarjeta).
- Para el envío de correos: una *app password* de Gmail (requiere 2FA). En Render free hay que usar un relay en el puerto `2525` (ver `docs/DESPLIEGUE.md` → *Correos*).

## Puesta en marcha local

`npm install` (instala ambos workspaces) y después un `.env` en `server/` (no se commitea) con lo mínimo:

```env
# base de datos
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_clave
DB_NAME=reposteria
# en la nube (TiDB) hacen falta además:
# DB_SSL=true  DB_PORT=4000  DB_USER=usuario.tiid

# firma de los JWT: mínimo 5 caracteres, usar uno largo y aleatorio
CLAVE_TOKEN=cambia-esto-por-un-secreto-largo

# opcional: si la base está vacía se crea este admin (si no se define,
# se usan admin / admin@test.com / Admin1234. → cambiar la clave al entrar)
ADMIN_USERNAME=admin
ADMIN_EMAIL=admin@reposteria.test
ADMIN_PASSWORD=<una contraseña fuerte>

# opcional: PayPal sandbox y correos
PAYPAL_MODE=sandbox
PAYPAL_CLIENT_ID=
PAYPAL_CLIENT_SECRET=
PAYPAL_TIPO_CAMBIO_HNL_USD=0.04

# correos: en local con Gmail (app password)
PROVIDER_CORREO=gmail
USUARIO_CORREO=
CONTRASENA_CORREO=

# correos en Render free (bloquea 25/465/587): usa una de estas dos
# 1) API HTTPS de Brevo (recomendada, puerto 443)
# BREVO_API_KEY=xkeysib-...
# CORREO_REMITENTE=tu@gmail.com
# 2) relay SMTP de Brevo en 2525
# SMTP_HOST=smtp-relay.brevo.com
# SMTP_PORT=2525
# SMTP_SECURE=false
```

En desarrollo se necesitan **dos procesos** (el Vite proxy manda `/api` y `/img` al backend):

```bash
npm run dev:api     # Express en http://localhost:3001 (sync + seed automáticos)
npm run dev         # Vite en http://localhost:5173 (abre el navegador)
```

El primer arranque crea las tablas (`db.sync()`), aplica las migraciones suaves de
soft-delete y siembra roles/funciones/admin. Para cargar el catálogo de ejemplo:
`npm run seed:catalogo` (idempotente).

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Frontend con Vite (proxy a `:3001`) |
| `npm run dev:api` | Backend con `tsx watch` |
| `npm start` | Backend (lo que corre Render) |
| `npm run build` | `tsc -b` + `vite build` en `client/` → `client/dist/`, y copia `index.html` a `404.html` (fallback SPA en Pages) |
| `npm run preview` | Sirve `client/dist/` para revisar el build |
| `npm run typecheck` | Tipos del frontend **y** del backend; `tsx` no chequea tipos al ejecutar |
| `npm run lint` | ESLint del frontend |
| `npm run seed:catalogo` | Carga `server/scripts/seed-catalogo.sql` contra la base del `.env` |
| `npm exec -w server -- tsx scripts/seed-test-data.ts` | Datos marcados `TEST SWAGGER` para probar la API; **imprime** la contraseña temporal del usuario que crea. (No usar `npx tsx server/scripts/...`: el `.env` solo se encuentra si el comando corre dentro del workspace `server`.) |

## Autenticación y permisos

- **Login** → `POST /api/security/iniciarsesion` con `username` o `useremail` + `userpswd`.
  Devuelve un JWT que el frontend guarda en `localStorage` (`reposteria_token`) y envía
  como `Authorization: Bearer …`. Cada request autenticado renueva la sesión
  (`EXPIRACION_SESION_MINUTOS`, default 30).
- **Contraseñas**: bcrypt; política mínima 8 caracteres con mayúscula, número y símbolo.
  Se guarda vencimiento a 90 días.
- **Bloqueo por intentos**: `MAX_INTENTOS_LOGIN` intentos fallidos (default 3) bloquean
  `MINUTOS_BLOQUEO_LOGIN` (default 1) por cuenta, no por IP.
- **Recuperación**: `POST /api/security/enviar-pin` manda un PIN de 4 dígitos por correo
  (`EXPIRACION_PIN_MINUTOS`, default 10) y `POST /api/security/actualizar-contrasena` lo usa.
- **Roles**: `ADM` (Administrador) y `CLI` (Cliente). El alta pública (`/api/security/registro`)
  crea usuarios `PLB` con el rol `CLI`.
- **Funciones**: el código de cada función **es la ruta API literal**
  (p. ej. `CATALOGO_GUARDAR: '/api/catalogo/guardar'`), y se resuelve en cada request por la cadena
  `roles_usuarios → roles → funciones_roles → funciones`, así cambiar un permiso surte efecto
  sin reenviar el token.
- **Frontend**: las rutas se filtran por rol (`RutaConRoles`); un usuario sin permiso va a
  `/acceso-denegado`. Pantallas de administrador: `/usuarios`, `/pedidos`, `/historial-compras`
  y `/modulos/*` (compras, proveedores, roles, funciones, asignaciones). Cliente: `/inicio`,
  `/catalogo`, carrito y mis compras.

## API

Prefijos montados en `app.ts`: `/api/usuarios`, `/api/funciones`, `/api/roles`,
`/api/proveedores`, `/api/compras`, `/api/funciones-roles`, `/api/roles-usuarios`,
`/api/security`, `/api/catalogo`, `/api/carrito`.

| Ruta | Para qué |
|---|---|
| `GET /api/health` | Sondeo de vida: 200 si la BD responde, 503 si no (Render no enruta tráfico hasta que funciona) |
| `GET /api-docs` | Swagger UI |
| `GET /img/<archivo>` | Sirve la imagen del producto desde TiDB (o desde disco si es heredada) |
| `PUT /api/catalogo/imagen?id=` | Sube la imagen (multipart, campo **`imagen`**, JPG/PNG, 5 MB) |

Los errores y los 404 responden **siempre en JSON**, sin traza de pila.

## Antes de commitear o desplegar

```bash
npm run typecheck && npm run lint && npm run build
```

Y el despliegue completo (TiDB → Render → Pages → PayPal sandbox), paso a paso y con la
lista de variables que hay que pegar en cada panel, está en
**[docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)**.

## Limitaciones conocidas

- Las imágenes de productos se guardan en TiDB (`imagenes_producto`, LONGBLOB, máx. 5 MB), así
  que sobreviven a los redeploys del plan gratis de Render. Las subidas anteriores al cambio
  vivían en el disco efímero y hay que volver a subirlas.
- El servicio gratuito de Render duerme por inactividad: el primer request puede tardar
  ~1 minuto (por eso existe `/api/health` + un ping externo).
- Los importes se muestran en HNL; PayPal no opera con esa moneda y convierte con
  `PAYPAL_TIPO_CAMBIO_HNL_USD` (aproximado por defecto).
