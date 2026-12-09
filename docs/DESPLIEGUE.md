# Despliegue sin tarjeta: Render + TiDB + GitHub Pages

> **Esta es la guía oficial del despliegue** (versionada junto al código).
> Vista general del proyecto y comandos de desarrollo: [`README.md`](../README.md).
>
> Repo: `juandi022/ApiReposteriaApi`. Ninguno de estos servicios pide tarjeta de
> crédito/débito (verificado dic-2026).
>
> ```
> GitHub Pages ──VITE_API_URL──► Render (Express) ──TLS──► TiDB Cloud (MySQL en la nube)
>  (client/dist/)                    api-reposteria-ia34.onrender.com  gateway-*.tidbcloud.com:4000
> ```

## Estado del código (ya en el repo)

| Archivo | Cambio |
|---|---|
| `server/src/configs/db.ts` | Soporte TLS con `DB_SSL=true` y opcional `DB_CA=<ruta certificado>` (para TiDB). Local sin cambios. |
| `server/src/app.ts` | `GET /api/health` (200 si la BD responde, 503 si no). Además: `trust proxy` (IP real del cliente), CORS limitado a `FRONTEND_URL`, cuerpo JSON de 1 MB, 404 y errores **siempre en JSON sin traza de pila**. |
| `server/src/models/ImagenProducto.ts` | **Nuevo.** Los binarios de las imágenes viven en TiDB (`imagenes_producto`, LONGBLOB) y `/img/<archivo>` los sirve desde ahí; sobreviven a los redeploys de Render free. |
| `server/src/server.ts` | Si la BD falla o tarda más de `LIMITE_ARRANQUE_MS` (60 s), el proceso **sale con código 1** (Render marca el deploy como fallido en vez de quedarse colgado) y apaga bien con SIGTERM. |
| `client/src/main.tsx` | `BrowserRouter` con `basename={import.meta.env.BASE_URL}` (rutas correctas bajo /repo/ en Pages). |
| `client/src/api.ts` | `URL_BACKEND` + `urlApi()` normalizan `VITE_API_URL` (quita barras finales). Aviso si falta la variable y si la API contesta HTML con 200. |
| `client/vite.config.ts` | `base` configurable con `VITE_BASE_PATH` (build para Pages probado ✔). |
| `client/package.json` | `postbuild` copia `client/dist/index.html → client/dist/404.html` (fallback SPA en Pages). |
| `server/package.json` | `tsx` quedó en `dependencies` del workspace, así `npm ci --omit=dev` no rompe el arranque; `start` = `tsx src/server.ts` con cwd `server/`. |
| `server/tsconfig.json` + `npm run typecheck` | **Nuevo.** El backend nunca se tipaba (tsx solo transpila); ahora se puede chequear antes de desplegar. |
| `.github/workflows/deploy-pages.yml` | Compila y publica `client/dist/` a Pages en cada push a `main` o `Frontend`. Valida `VITE_API_URL`/`VITE_BASE_PATH` (con valores por defecto) y comprueba `client/dist/404.html` y la URL embebida. |
| `render.yaml` | Blueprint del web service: `npm ci` + `npm start` (delega a `-w server`), `healthCheckPath: /api/health`, `branch: Frontend` (prueba actual) y variables `PUBLIC_URL`, `RUTA_IMAGENES`. |

`npm run typecheck`, `npm run build` (con y sin `VITE_BASE_PATH`) y `npm run lint` pasan ✔
(verificado el 7-dic-2026 sobre `feat/frontend/componentes`, incluidas las pantallas de roles/funciones/asignaciones).

Prueba de forma desplegada: `client/dist/` servido estático en `http://localhost:8080` contra la API en otro
origen (`:4101`) → login, `/inicio`, `/catalogo`, imágenes de `/img`, `/usuarios`, `/pedidos`,
`/modulos`, `/modulos/{compras,proveedores,roles,funciones,asignaciones}`: 0 errores de consola.

---

## Inventario de variables (lo que vas a ir pegando)

**En Render** (el Blueprint pide una por una las que dicen `sync: false`):

| Variable | Obligatoria | Qué pasa si falta |
|---|---|---|
| `DB_HOST`, `DB_USER`, `DB_PASSWORD` | Sí | El arranque falla y el deploy queda en rojo (`Error al conectar con la base de datos`) |
| `DB_PORT` = `4000`, `DB_SSL` = `true`, `DB_NAME` = `reposteria` | Sí | Puerto incorrecto → `connect ETIMEDOUT`; TLS mal → TiDB rechaza la conexión |
| `DB_CA` | No | Solo si el certificado de TiDB no valida con las CA públicas |
| `CLAVE_TOKEN` | Sí | **El servicio no arranca** (exige ≥5 caracteres). Token largo y aleatorio |
| `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Sí | Sembrar con `admin` / `Admin1234.` y dejar un aviso en el log: cuenta conocible públicamente |
| `FRONTEND_URL` | Sí | CORS abierto a todo origen + el retorno de PayPal va a `localhost`. En Pages debe ser la URL base **con el subdirectorio del repo** (ej. `https://juandi022.github.io/ApiReposteriaApi`) |
| `PUBLIC_URL` | Sí | Swagger y los retornos de PayPal quedan en `localhost` |
| `SMTP_HOST`/`SMTP_PORT` (Brevo `2525`) o `BREVO_API_KEY`, más `USUARIO_CORREO`/`CONTRASENA_CORREO` | Para recuperación de clave | En Render free no salen los puertos SMTP 25/465/587: sin relay o API, "¿Olvidaste tu contraseña?" falla con `Connection timeout` (ver *Correos*) |
| `PAYPAL_MODE`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | Para pagar | El checkout reporta PayPal no configurado |
| `PAYPAL_RETURN_URL`, `PAYPAL_CANCEL_URL` | No | Se derivan solas de `PUBLIC_URL` |
| `EXPIRACION_SESION_MINUTOS` (120), `MAX_INTENTOS_LOGIN` (5), `MINUTOS_BLOQUEO_LOGIN` (15), `EXPIRACION_PIN_MINUTOS` (15) | No | Caen a defaults (30 / 3 / 1 / 10 min) |
| `RUTA_IMAGENES` | No | Solo para servir imágenes heredadas de `server/public/img`. Las nuevas se guardan en TiDB (`imagenes_producto`) y sobreviven a los redeploys |
| `LIMITE_ARRANQUE_MS`, `LIMITE_CUERPO_JSON` | No | 60000 ms y 1 MB |
| `PORT` | No la pongas | La inyecta Render |
| `NODE_ENV` | **No la pongas** | Si la fijas, `npm ci` omite devDependencies y el build no tiene `vite`/`tsc` |

**En GitHub Actions** (Settings → Secrets and variables → Actions → *Variables*). El workflow ya trae estos valores como default, así que el sitio funciona incluso si no los creás:

| Variable | Valor |
|---|---|
| `VITE_API_URL` | `https://api-reposteria-ia34.onrender.com` |
| `VITE_BASE_PATH` | `/ApiReposteriaApi/` (debe coincidir con el nombre del repo) |

> `FRONTEND_URL` acepta lista separada por comas para CORS, p. ej.
> `https://juandi022.github.io/ApiReposteriaApi, http://localhost:5173`.
> La **primera** entrada se usa para redirigir de vuelta desde PayPal, así que
> debe ser la URL base del sitio en Pages **con** `/ApiReposteriaApi`.
> Sin ese subdirectorio, PayPal vuelve a `https://juandi022.github.io/catalogo…`
> y GitHub Pages muestra *Site not found* (404).

## FASE 1 — TiDB Cloud (la base de datos en la nube)

1. Entra a <https://tidbcloud.com> → **Sign up with GitHub** (misma cuenta `juandi022`). Sin tarjeta.
2. Crea instancia: **Create Cluster → Starter (MySQL-compatible)** → región `us-east-1` o la más cercana → nombre `reposteria-cloud`.
3. Te dará credenciales: host (tipo `gateway01.us-east-1.prod.aws.tidbcloud.com`), **puerto `4000`** (el que muestra *Connect*; algunas instancias indican `443`), usuario (formato `nombre.tiid`) y contraseña. Guárdalas. **Si el puerto no coincide con el de Connect, la conexión queda en `ETIMEDOUT`.**
4. En el **SQL Editor** de TiDB, crea la base:
   ```sql
   CREATE DATABASE IF NOT EXISTS reposteria CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
5. (Solo si da error de certificado al conectar) Descarga el **CA certificate bundle** y guardalo en `server/certs/tidb-ca.pem`; entonces `DB_CA=./certs/tidb-ca.pem` (la ruta se resuelve desde el cwd del backend, o sea `server/`).

### Prueba local contra la nube (antes de desplegar)
Temporalmente en `server/.env`:
```env
DB_HOST=gateway01.us-east-1.prod.aws.tidbcloud.com
DB_PORT=4000
DB_USER=tu_usuario.tiid
DB_PASSWORD=***
DB_NAME=reposteria
DB_SSL=true
```
Y corre: `npm run dev:api` (es `tsx src/server.ts` con cwd en `server/`, de ahí que lea `server/.env`). Debe imprimir *"Conexion a la base de datos establecida"*, crear tablas (sync) y sembrar admin/roles. Después: `npm run seed:catalogo` y el login de prueba. **Si esto funciona, el 90% del riesgo del despliegue ya murió.** (Ojo: `aplicarMigraciones()` hace `ALTER TABLE` — TiDB lo soporta, pero cualquier error aquí se vería en este paso.)

Si la base está mal configurada, el proceso ahora **se sale con error** en vez de quedarse vivo sin escuchar el puerto: es el mismo comportamiento que vas a ver en los logs de Render.

> Cuando termines, regresa `server/.env` a valores locales para seguir programando.

## FASE 2 — Render (la API Express)

1. <https://render.com> → **Sign up with GitHub**. Sin tarjeta.
2. **New+ → Blueprint** → selecciona `juandi022/ApiReposteriaApi`. Render lee `render.yaml` y te pedirá una por una las variables con `sync: false` (pega los valores: credenciales de TiDB, `CLAVE_TOKEN`, admin, login/SMTP key de Brevo, remitente, PayPal).
   - ⚠️ `DB_PORT` **no** se pregunta: viene fijado en `render.yaml` (`4000`). Debe ser el mismo que muestra *Connect* en TiDB; si tu instancia indica otro, cámbialo en `render.yaml` y haz push antes del deploy. Un puerto equivocado da `connect ETIMEDOUT`.
   - ⚠️ `render.yaml` apunta a la rama **`Frontend`** (la de prueba). Al crear el Blueprint, elige **esa misma rama** en el selector de Render: lee el `render.yaml` de la rama que selecciones. Cuando merges a `main`, cambia `branch` a `main` y vuelve a sincronizar el Blueprint.
   - ⚠️ Si creas el servicio **de nuevo** y el nombre `api-reposteria` ya está ocupado, Render asigna otra URL. En ese caso actualiza `PUBLIC_URL`, `FRONTEND_URL`, `PAYPAL_RETURN_URL`/`PAYPAL_CANCEL_URL` y la variable `VITE_API_URL` de Actions; si no, el CORS, el retorno de PayPal y el frontend siguen apuntando a la URL vieja.
   - Pega también `PUBLIC_URL` y `FRONTEND_URL`: sin ellas el retorno de PayPal y el CORS quedan mal. `FRONTEND_URL` debe incluir el subdirectorio del repo (`https://juandi022.github.io/ApiReposteriaApi`); si usas una lista para CORS, la primera entrada es la que recibe el retorno de PayPal.
3. Si prefieres hacerlo a mano (sin blueprint): **New → Web Service**, Node, build `npm ci`, start `npm start`, health check `/api/health`, y las mismas variables.
4. URL resultante: `https://api-reposteria-ia34.onrender.com` (el nombre lo eliges; puede cambiar si hay colisión).
5. Verifica: `https://api-reposteria-ia34.onrender.com/api/health` → `{"ok":true,"db":"up"}`. El primer arranque corre sync+seed solos.
6. Si el free tier no te deja region `ohio`, usa la que aparezca gratis.
7. `NODE_ENV` **no la definas**: Render la pone sola en tiempo de ejecución. Si la fijas tú en el blueprint, `npm ci` omite devDependencies y el build se queda sin `vite`/`tsc`.

## FASE 3 — GitHub Pages (el frontend)

1. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Repo → **Settings → Secrets and variables → Actions → Variables**, crea:
   - `VITE_API_URL` = `https://api-reposteria-ia34.onrender.com`
   - `VITE_BASE_PATH` = `/ApiReposteriaApi/`
   
   El workflow ya tiene estos dos valores como *default*, así que el sitio funciona aunque olvides crear las variables; ponlas igual para poder cambiar la URL de la API sin tocar el código.
3. El workflow `deploy-pages.yml` corre en cada push a `main` o `Frontend`. Antes de compilar valida las dos variables (URL http(s), base path con barras, y avisa si el base path no coincide con el nombre del repo) y después del build comprueba que `client/dist/404.html` exista y que la URL de la API esté embebida en el bundle. También puedes lanzarlo manual: Actions → *Desplegar frontend a GitHub Pages* → Run workflow.
   - Si el job `deploy` falla con `Branch "Frontend" is not allowed to deploy to github-pages`, ve a **Settings → Environments → github-pages → Deployment branches** y elige *All branches* (o agrega `Frontend`).
4. Sitio: **`https://juandi022.github.io/ApiReposteriaApi/`**.

## FASE 4 — PayPal sandbox

En [developer.paypal.com](https://developer.paypal.com) → tu app → creds Live/Sandbox → en Render pon `PAYPAL_*` y sobre todo:
- `PAYPAL_RETURN_URL=https://api-reposteria-ia34.onrender.com/api/carrito/paypal/retorno`
- `PAYPAL_CANCEL_URL=https://api-reposteria-ia34.onrender.com/api/carrito/paypal/cancelado`
- `FRONTEND_URL=https://juandi022.github.io/ApiReposteriaApi`
- `PUBLIC_URL=https://api-reposteria-ia34.onrender.com` (se usa si no defines las `PAYPAL_*_URL`; también arregla el "Try it out" de Swagger)

Con `PUBLIC_URL` definida alcanza: los retornos se arman sola. Si falta, el log avisa y el pago volvería a `localhost`.

## FASE 5 — Que no "duerma" la API

- Crea cuenta gratis en <https://uptimerobot.com> → **Add New Monitor → HTTP(s)** → `https://api-reposteria-ia34.onrender.com/api/health`, intervalo 5 min. Cualquier petición (aunque duerma el servicio) lo despierta; con el ping nunca deberías esperar el cold start de ~1 min.

## Correos

`correo.ts` elige la vía de envío en este orden:

1. **`BREVO_API_KEY` definida** → API HTTPS de Brevo (puerto `443`, que Render free nunca bloquea). Es la opción más confiable: la clave se saca de Brevo → *SMTP & API → API keys* (empieza por `xkeysib-`) y `CORREO_REMITENTE` debe ser un remitente verificado en *Senders*.
2. **`SMTP_HOST` + `SMTP_PORT` definidos** → relay SMTP. En Render free hay que evitar 25/465/587: Brevo ofrece `2525` con `SMTP_SECURE=false` (STARTTLS). `USUARIO_CORREO` y `CONTRASENA_CORREO` son el **login y la SMTP key de Brevo** (no la app password de Gmail).
3. **Sin ninguna de las dos** → preset `PROVIDER_CORREO` (Gmail `465`/TLS). Funciona en local y en Render de pago; en free termina en `Connection timeout` porque el puerto está bloqueado.

Al arrancar, el log dice qué vía quedó activa y con qué remitente:

```
Correo: API HTTPS de Brevo (remitente: tu@gmail.com)
Correo: smtp-relay.brevo.com:2525 (STARTTLS)
```

Si `SMTP_HOST` está definido pero falta `SMTP_PORT`, el log avisa:
`AVISO: SMTP_HOST está definido pero falta SMTP_PORT; se usará 465 (TLS directo).`

> El **plan free de Resend** solo entrega al correo dueño de la cuenta (`onboarding@resend.dev`), así que para enviar a cualquier usuario conviene un proveedor con remitente verificado (Brevo) o Render de pago.

---

## Limitaciones que debes aceptar (gratis sin tarjeta)

1. **Imágenes de productos**: se guardan en TiDB (tabla `imagenes_producto`, LONGBLOB), así **no se pierden** en cada redeploy/reinicio. `productos.imagen` solo guarda el nombre y el frontend sigue usando `/img/<archivo>`. Límite: 5 MB por imagen (JPG/PNG). Las imágenes subidas antes de este cambio vivían en el disco efímero y ya no existen: hay que volver a subirlas desde el panel. `RUTA_IMAGENES` queda solo para servir archivos antiguos que sigan en `server/public/img` en local. Si el nombre no está ni en disco ni en la BD, `/img/<archivo>` responde 404 **en JSON**.
2. **Cold start ~1 min** si no está el uptime ping (y aun así puede pasar cuando el servicio se suspende por inactividad de cuenta). El frontend ahora lo aclara en el propio mensaje de error.
3. **TiDB Starter**: 5 GiB y límites de request units — de sobra para proyecto escolar.
4. **Render free**: 512 MB RAM, 750 h/mes — alcanza para 1 servicio 24/7 (~730 h). No crees un segundo servicio gratis en la cuenta.
5. **Koyeb/Fly/Oracle** ya NO son opciones sin tarjeta en 2026 (Oracle y Koyeb exigen tarjeta; Fly eliminó su free tier).
6. **CORS**: con `FRONTEND_URL` definida la API solo contesta a esos orígenes. Sin cabecera `Origin` (curl, Swagger UI, enlace directo) sigue funcionando. Para otro dominio, agregalo a la lista separada por comas (la primera entrada se usa para el retorno de PayPal).

## Troubleshooting rápido

| Síntoma | Causa probable | Arreglo |
|---|---|---|
| Render: `Error al conectar con la base de datos` y el deploy **falla** (ya no queda colgado) | `DB_SSL` sin `true`, puerto incorrecto, firewall de TiDB o credenciales mal | Revisa env vars; el Starter usa **4000** (no 443). Si es error de certificado, baja el CA y pon `DB_CA` |
| Render: `connect ETIMEDOUT` (sin mensaje de TLS/contraseña) | Se está conectando a un puerto que TiDB no expone (típico: `DB_PORT=443` cuando Connect dice `4000`) o la IP de Render no está permitida | Pon el puerto exacto de *Connect* y revisa TiDB → Settings → Networking (firewall) |
| Render: `Tiempo de espera agotado (60s) en: conexión a la base de datos` | La nube no responde o hay firewall de por medio | Probá desde otra red o subí `LIMITE_ARRANQUE_MS` |
| Render: `AVISO: FRONTEND_URL / PUBLIC_URL no está definida` | Faltan esas variables en el servicio | Ponlas; si no, el retorno de PayPal apunta a `localhost` y el pago nunca se confirma |
| Render: `AVISO: se usará la contraseña de ejemplo para el administrador` | Falta `ADMIN_PASSWORD` | Definí `ADMIN_USERNAME`/`ADMIN_EMAIL`/`ADMIN_PASSWORD` y cambiá la clave al primer login |
| Render: `CORS: origen rechazado https://…` en los logs | El frontend se sirve desde un origen que no está en `FRONTEND_URL` | Agregalo a la lista separada por comas |
| Render: `Error al enviar el correo … Connection timeout` / `ETIMEDOUT` con `command: 'CONN'` | El plan **free** de Render bloquea los puertos SMTP 25/465/587 (Gmail usa 465) y el puerto configurado cae ahí | Define `BREVO_API_KEY` (API HTTPS, 443) o el relay en `2525` (`SMTP_HOST`/`SMTP_PORT`/`SMTP_SECURE=false`); ver *Correos* |
| Render: `Error al enviar el correo: Error: Brevo (API) respondió 401` | `BREVO_API_KEY` inválida, revocada o con espacios al pegar | Genera otra *API key* en Brevo y pégala sin espacios |
| Render: `Error al enviar el correo: Error: Brevo (API) respondió 400 … sender` | `CORREO_REMITENTE` no está verificado en Brevo | Verifica el remitente en *Senders & Domains* o usa uno ya verificado |
| Render: `Greeting never received` (`GREETING_TIMEOUT`) | El puerto y el TLS no coinciden: 465 exige `SMTP_SECURE=true`; 2525/587 usan `false` (STARTTLS) | Ajusta `SMTP_PORT`/`SMTP_SECURE`; el log de arranque muestra `host:puerto (modo)` |
| El sitio dice *"La API no encontró esa ruta / devolvió una página web en lugar de datos"* | `VITE_API_URL` apunta al frontend o faltó en el build | Corregí la variable en Actions → Variables y re-deployá |
| El sitio dice *"No se pudo conectar con el servidor"* | Servicio dormido o caído | UptimeRobot + esperar el cold start; `Render → Logs → "Servidor corriendo en el puerto"` |
| API responde lentísima la 1ª vez | Servicio dormido | UptimeRobot + espera; con `healthCheckPath` Render no enruta tráfico hasta que la BD conteste |
| Página en blanco con CSS/JS 404 | `VITE_BASE_PATH` no coincide con el nombre del repo | Debe ser `/NombreExactoRepo/` (el workflow ahora lo avisa en el log) |
| Pages: `Branch "Frontend" is not allowed to deploy to github-pages due to environment protection rules` | El entorno `github-pages` solo permite el branch por defecto | Settings → Environments → github-pages → *Deployment branches* → *All branches* (o agrega `Frontend`) |
| Al volver de PayPal aparece *Site not found* de GitHub Pages (`https://usuario.github.io/catalogo?pago=…`) | `FRONTEND_URL` sin el subdirectorio del repo | Pon `https://usuario.github.io/ApiReposteriaApi` (sin barra final) y reinicia el servicio |
| F5 en /login o un enlace profundo devuelve HTTP 404 pero igual carga la app | Es el fallback normal de Pages: sirve `404.html` (copia del index) | No es un error; el navegador renderiza la SPA. Si ves el 404 de GitHub, el `404.html` no se publicó |
| Login funciona pero imágenes rotas (404) | La imagen es anterior al cambio a TiDB: `productos.imagen` apunta a un archivo que estaba en el disco efímero y se perdió | Vuelve a subirla desde el panel: se guarda en `imagenes_producto` y ya no se pierde. Verifica con `GET /img/<archivo>` (200 con `Content-Type: image/*`) |
| TiDB: error de FK/ALTER | Quirk de versión | Prueba FASE 1 desde local primero; si falla, ajustamos `migraciones.ts` |

---

## Antes de cada deploy (chequeo rápido)

```bash
npm run typecheck   # frontend Y backend (tsx no chequea tipos al ejecutar)
npm run lint
npm run build       # con VITE_BASE_PATH y VITE_API_URL del entorno de Pages
```

Con la API arriba, tres comprobaciones que deben responder en JSON:

```bash
curl https://api-reposteria-ia34.onrender.com/api/health   # {"ok":true,"db":"up"}
curl https://api-reposteria-ia34.onrender.com/api/NOPE     # 404 {"error":...}, sin traza de pila
curl https://api-reposteria-ia34.onrender.com/img/x.png    # 404 {"error":...} si la imagen se perdió
```

## Orden de ejecución recomendado

1. [ ] Commitear y mergear a `main` lo que está staged: la mudanza a workspaces (`client/` + `server/`, 133 renames) más las pantallas nuevas y las docs. `git commit -am` **no alcanza**: los archivos nuevos de `client/` y `server/` ya están agregados, pero conviene revisar `git status` antes. El workflow de Pages y el Blueprint de Render **solo corren sobre `main`**.
2. [ ] Borrar o ignorar la carpeta `src/` vieja si queda algún residuo, y verificar `npm ci` desde un clone limpio (el `package-lock.json` debe incluir los workspaces; si no, `npm install` y commitear el lock).
2. [ ] FASE 1 (TiDB) + prueba local contra la nube.
3. [ ] Push a `main` → FASE 2 (Blueprint Render) → health OK.
4. [ ] FASE 3 (variables Pages) → sitio arriba.
5. [ ] Prueba E2E: registro + correo, login, catálogo, carrito, PayPal sandbox.
6. [ ] FASE 5 (UptimeRobot) + FASE 4 (PayPal live cuando aplique).
