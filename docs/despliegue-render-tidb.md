# Despliegue — la guía se mudó al repo

> **La guía oficial ahora está versionada con el código:**
> [`ApiReposteriaApi/docs/DESPLIEGUE.md`](../ApiReposteriaApi/docs/DESPLIEGUE.md)
>
> Así viaja con el repo: la puede seguir cualquiera que lo clone, el CI la ve,
> y no se desincroniza cuando cambia el `render.yaml` o el workflow de Pages.
> Vista general del proyecto y comandos de desarrollo:
> [`ApiReposteriaApi/README.md`](../ApiReposteriaApi/README.md).

Arquitectura objetivo (sin tarjeta):

```
GitHub Pages ──VITE_API_URL──► Render (Express) ──TLS──► TiDB Cloud (MySQL en la nube)
 (dist/)                       api-reposteria.onrender.com   gateway-*.tidbcloud.com:443
```

## Los tres bloqueadores antes de tocar ningún panel

1. **`src/paginas/{Roles,Funciones,Asignaciones,Modulos}.tsx` están sin trackear** en
   `feat/frontend/componentes`, pero `src/AppRouter.tsx` ya los importa. Si se commitea
   sin ellos (`git commit -am`), el build de CI queda roto. Hay que
   `git add` esos cuatro archivos y mergear a `main`: **Pages y el Blueprint de Render
   solo despliegan desde `main`**.
2. **Crear primero TiDB** (cluster Starter + `CREATE DATABASE reposteria`) y probar el
   backend local contra la nube antes del Blueprint:
   `npm run dev:api` con el `.env` apuntando al gateway en puerto 443 con `DB_SSL=true`.
3. **No definir `NODE_ENV` en Render**: la plataforma la pone sola en runtime. Fijarla
   hace que `npm ci` omita devDependencies… y el build se quede sin `vite`/`tsc`.

## Variables que faltan en Render (además de las de TiDB)

| Variable | Qué rompe si no está |
|---|---|
| `CLAVE_TOKEN` | El servicio directamente no arranca |
| `FRONTEND_URL` | CORS abierto a todo origen y el retorno de PayPal va a `localhost` |
| `PUBLIC_URL` | Swagger sin servidor y retornos de PayPal derivados a `localhost` |
| `ADMIN_*` | Se siembra el admin de ejemplo (`admin` / `Admin1234.`) con aviso en el log |
| `USUARIO_CORREO` / `CONTRASENA_CORREO` | "¿Olvidaste tu contraseña?" no puede enviar el PIN |
| `PAYPAL_*` | No se puede pagar (el carrito avisa que la pasarela no está configurada) |

En GitHub Actions (Settings → Secrets and variables → Actions → **Variables**):
`VITE_API_URL` y `VITE_BASE_PATH`. El workflow ya trae valores por defecto, así que el
sitio funciona aunque no se creen; el paso de validación falla si están mal formadas y
avisa si el *base path* no coincide con el nombre del repo (la clásica página en blanco).

## Cómo verificar que el despliegue quedó bien

```bash
curl https://api-reposteria.onrender.com/api/health   # {"ok":true,"db":"up"}
curl https://api-reposteria.onrender.com/api/NOPE     # 404 en JSON, sin traza de pila
curl https://api-reposteria.onrender.com/img/x.png    # 404 en JSON si la imagen no está
```

Y en el sitio de Pages: registro (llega el correo), login, catálogo con imagen, carrito
y `/api-docs` con "Try it out" funcionando sin editar nada.

El paso a paso completo, con la lista de todas las variables y una tabla de
troubleshooting, está en **`ApiReposteriaApi/docs/DESPLIEGUE.md`**.
