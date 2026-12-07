# Despliegue en Oracle Cloud Free Tier — Guía para ApiReposteriaApi

> Investigado: 5 de diciembre de 2026. Límites verificados contra la documentación oficial de Oracle
> ([Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm))
> y reportes actualizados de noviembre 2026.

---

## 1. Qué da Oracle Free Tier en 2026 (lo oficial)

Al registrarte recibes dos cosas:

- **Free Trial**: $300 USD de créditos por 30 días (para probar cualquier servicio).
- **Always Free**: recursos gratuitos **de por vida**, solo en la **región home** que elijas al registrarte.

| Recurso | Límite Always Free |
|---|---|
| **VM Ampere A1 (ARM)** — `VM.Standard.A1.Flex` | 1,500 OCPU-horas + 9,000 GB-horas al mes ≈ **2 OCPUs + 12 GB de RAM** (1 o 2 VMs) |
| VMs AMD micro — `VM.Standard.E2.1.Micro` | 2 instancias de 1/8 OCPU y **1 GB** de RAM |
| Almacenamiento de bloques | **200 GB** total (discos de arranque + volúmenes), 5 backups |
| Base de datos MySQL HeatWave | **1 instancia gestionada gratis con 50 GB** (+50 GB de backup) |
| Autonomous AI Database | 2 instancias (Oracle DB, no MySQL) |
| Object Storage | 20 GB |
| Datos de salida (egress) | **10 TB/mes** (muchísimo para un sitio web) |
| Balanceador de carga | 1 flexible de 10 Mbps |
| Email Delivery | 3,000 correos/mes |
| VCNs (red) | Hasta 2 en cuentas gratuitas |

**Cambios importantes 2026:** antes el Ampere A1 daba 4 OCPUs / 24 GB; ahora las cuentas gratuitas se limitan a **2 OCPUs / 12 GB**. Si durante el trial creas instancias que sumen más de eso, al terminar los 30 días **se deshabilitan y se borran en 30 días** si no actualizas. Crea solo dentro del límite siempre.

**Reglas del registro:**
- Necesitas **número de celular y tarjeta de crédito/débito** (acepta débito tipo crédito; NO acepta prepagadas, virtuales ni de un solo uso). No te cobran a menos que actualices; pueden hacer una retención temporal de ~$25 USD que se libera en 3-5 días.
- **Una sola cuenta gratuita por persona.** Crear varias está prohibido y las cierran.
- **La región home no se puede cambiar después.** Ahí vivirán tus recursos Always Free. Para México conviene elegir una región de EE. UU. cercana (ej. `us-phoenix-1`, `us-ashburn-1`) por latencia y disponibilidad.
- El puerto 25 de salida (SMTP directo) está **bloqueado** por defecto → afecta a Nodemailer (ver §8).

---

## 2. Riesgos que debes conocer (y cómo mitigar)

1. **"Out of host capacity"**: error común al crear instancias Ampere A1 gratis — significa que temporalmente no hay cupo en tu región. Soluciones: intenta en otro **Availability Domain**, reintenta en horarios de poca demanda (madrugada), o persiste varios días. Los recursos Always Free comparten capacidad con clientes de pago.
2. **Reclamación por inactividad**: Oracle puede **recuperar** instancias Always Free que estén 7 días con CPU, red y RAM por debajo del 20%. Un sitio con poco tráfico puede calificar. Mitigación: monitoreo externo que genere tráfico (UptimeRobot pingueando tu sitio cada 5 min), y **siempre tener backups** (mysqldump + backup de volumen de arranque) para poder reconstruir.
3. **Cuenta inactiva**: si no inicias sesión en la consola en ~30 días, pueden marcarla como abandonada. Entra a la consola al menos una vez al mes.
4. **Soporte**: cuentas 100% gratuitas solo tienen foros comunitarios. Si actualizas a **Pay As You Go**, lo Always Free sigue siendo gratis (solo pagas lo que exceda los límites) y ganas tickets de soporte; no hay mensualidad mínima.

---

## 3. Arquitectura recomendada para TU proyecto

Tu stack: **React 19 + Vite** (estáticos), **Express 5 + Sequelize** (API puerto 3001), **MySQL**, uploads con **multer** (`/img`), **Nodemailer**, **PayPal**.

Lo mejor es **una sola VM Ampere A1 (2 OCPU / 12 GB / 47 GB de disco)** con todo adentro:

```
Internet ──► Nginx (:80/:443, IP pública)
              ├── /        ──► archivos estáticos (dist/ de Vite)
              ├── /api/*   ──► proxy a http://127.0.0.1:3001  (Express con PM2)
              ├── /img/*   ──► proxy a http://127.0.0.1:3001  (uploads de multer)
              └── /docs    ──► (opcional) swagger
Express ──► MySQL local (127.0.0.1:3306)
```

Ventaja clave: tu `src/api.ts` usa rutas relativas (`BASE = VITE_API_URL || ''`), así que **el frontend NO necesita cambios**: sirves `dist/` y Nginx manda `/api` e `/img` al backend, igual que hace el proxy de Vite en desarrollo.

*Alternativa:* usar el **MySQL HeatWave Always Free** (gestionado, 50 GB) en lugar de MySQL en la VM. Es más robusto pero requiere configurar red (VCN/peering) entre la VM y la base de datos; para tu proyecto, MySQL local en la VM es más simple y suficiente.

---

## 4. Paso 1 — Crear la cuenta y la instancia

1. Entra a <https://signup.cloud.oracle.com/> → "Start for free". Llena datos, verifica teléfono, agrega tarjeta. **Elige bien la región home.**
2. En la consola: **Compute → Instances → Create instance**.
   - **Name**: `reposteria-srv`
   - **Image**: Ubuntu 22.04 o 24.04 LTS **(etiqueta "Always Free-eligible")** — versión **aarch64/ARM**.
   - **Shape**: `Ampere` → `VM.Standard.A1.Flex` → **2 OCPUs, 12 GB RAM** (no pases de ahí).
   - **Boot volume**: 47 GB (default).
   - **Networking**: crea la **VCN con internet gateway** y **subred pública** ("Create new virtual cloud network"). Marca **"Assign a public IPv4 address"**.
   - **SSH keys**: sube tu llave pública. En Windows (PowerShell):
     ```powershell
     ssh-keygen -t ed25519 -f $HOME\.ssh\oracle_reposteria
     # publica: $HOME\.ssh\oracle_reposteria.pub  → pégala en la consola
     ```
3. **Abrid la seguridad de red** (esto se olvida siempre y es la causa #1 de "no carga mi página"):
   - Ve a la VCN → **Security Lists** → Add Ingress Rules:
     - `0.0.0.0/0` TCP **80** (HTTP)
     - `0.0.0.0/0` TCP **443** (HTTPS)
     - Tu IP pública `/32` TCP **22** (SSH solo para ti)
4. **Reserva tu IP pública** (para que no cambie si reinicas la instancia): Networking → Public IP Addresses → selecciona → **Actions → VNIC → Manage → convertirla en "Reserved public IP"**.
5. Conéctate:
   ```powershell
   ssh -i $HOME\.ssh\oracle_reposteria ubuntu@<IP_PUBLICA>
   ```

> **Tip:** si obtienes "out of capacity" al crear la instancia, prueba otro AD o reintenta más tarde (ver §2).

---

## 5. Paso 2 — Instalar el software (dentro de la VM)

```bash
# Actualizar sistema
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl nginx ufw

# Node.js 22 (NodeSource tiene soporte ARM nativo)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2 tsx

# MySQL Server (no se expone a internet, solo localhost)
sudo apt install -y mysql-server
sudo mysql_secure_installation   # responde: quitar usuarios anónimos, desactivar remote root, recargar tablas
```

Crear la base y el usuario de la aplicación:

```bash
sudo mysql <<'SQL'
CREATE DATABASE reposteria CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'repostapp'@'localhost' IDENTIFIED BY 'CAMBIA_ESTA_CLAVE';
GRANT ALL PRIVILEGES ON reposteria.* TO 'repostapp'@'localhost';
FLUSH PRIVILEGES;
SQL
```

Cortafuegos:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'   # 80 y 443
sudo ufw enable
```

---

## 6. Paso 3 — Desplegar la aplicación

La forma más simple es subir tu código a un repositorio Git (GitHub privado) y clonarlo en la VM. `bcrypt` y `mysql2` tienen módulos nativos: **`npm ci` debe correrse en la VM (ARM), no subas `node_modules` de Windows.**

```bash
cd /home/ubuntu
git clone https://github.com/TU_USUARIO/ApiReposteriaApi.git app
cd app

# Dependencias limpias
npm ci

# Variables de entorno de producción
cp .env.example .env   # si no existe, créalo (ver contenido abajo)
nano .env
```

Contenido sugerido del `.env` de producción (variables detectadas en tu código):

```env
# Base de datos (Config/db.ts)
DB_HOST=localhost
DB_PORT=3306
DB_NAME=reposteria
DB_USER=repostapp
DB_PASSWORD=CAMBIA...ZA]

# Servidor
PORT=3001

# Autenticación (Configs/passport.ts) — genera uno fuerte:
#   openssl rand -hex 32
CLAVE_TOKEN=<hex-lar…a>

# Seed inicial (Config/seedInicial.ts) — NO dejes los defaults
ADMIN_USERNAME=admin
ADMIN_EMAIL=correo@tuyo.com
ADMIN_PASSWORD=<CONTRE...D]>

# URL pública (Controllers/Carrito, PayPal)
FRONTEND_URL=https://tudominio.com
PAYPAL_MODE=live
PAYPAL_CLIENT_ID=<id-produccion>
PAYPAL_CLIENT_SECRET=<secreto>
PAYPAL_RETURN_URL=https://tudominio.com/api/carrito/paypal/retorno
PAYPAL_CANCEL_URL=https://tudominio.com/api/carrito/paypal/cancelado

# Seguridad de login
EXPIRACION_SESION_MINUTOS=120
MAX_INTENTOS_LOGIN=5
MINUTOS_BLOQUEO_LOGIN=15
EXPIRACION_PIN_MINUTOS=15
```

Compilar el frontend y publicarlo:

```bash
npm run build          # tsc -b && vite build → genera dist/
sudo mkdir -p /var/www/reposteria
sudo cp -r dist /var/www/reposteria/
sudo chown -R $USER:$USER /var/www/reposteria
```

Levantar la API con PM2 (se reinicia sola si cae y al arrancar la VM):

```bash
pm2 start "tsx src/server.ts" --name reposteria-api
pm2 save
pm2 startup            # ejecuta el systemd que te sugiere
pm2 logs reposteria-api --lines 50   # verifica "Conexion a la base de datos establecida"
```

> El primer arranque ejecuta `db.sync()` + migraciones + seed automáticamente (tu `server.ts` ya lo hace), así que no necesitas importar un `.sql`. Para los productos del catálogo: `npm run seed:catalogo`.

---

## 7. Paso 4 — Configurar Nginx

Crea `/etc/nginx/sites-available/reposteria`:

```nginx
server {
    listen 80;
    server_name _;                    # o tudominio.com

    root /var/www/reposteria/dist;
    index index.html;

    # Imágenes subidas con multer: tamaños razonables
    client_max_body_size 15M;

    # SPA de React: rutas que no existen en disco caen a index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /img/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
    }

    # Swagger (si quieres exponerlo; considera restringirlo por IP)
    location /docs/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
    }
}
```

Activar:

```bash
sudo ln -s /etc/nginx/sites-available/reposteria /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Ya debe abrir `http://<IP_PUBLICA>` en el navegador (login, catálogo, etc.).

---

## 8. HTTPS y correo

### HTTPS (necesitas un dominio)
- Compra un dominio barato (`.com` ~$10/año) o usa uno gratis (DuckDNS). Crea un **registro A** apuntando a tu IP pública de Oracle.
- Certificado gratis con Let's Encrypt:
  ```bash
  sudo apt install -y certbot python3-certbot-nginx
  sudo certbot --nginx -d tudominio.com
  sudo certbot renew --dry-run
  ```
- En PayPal (dashboard developer) agrega la **Return/Cancel URL** con `https://tudominio.com`.

### Correo (Nodemailer)
Oracle **bloquea el puerto 25 de salida** en cuentas free. Opciones:
1. **Recomendado y simple:** Gmail con contraseña de aplicación (SMTP 465/587 sí permitidos). En tu cuenta Google: Seguridad → Contraseñas de aplicación; en los servicios de `correoCompra.ts`/`correoCambiarContra.ts` usa `host: smtp.gmail.com`, `port: 465`, `secure: true`.
2. **OCI Email Delivery**: 3,000 correos/mes gratis, pero requiere configurar el servicio y credenciales SMTP de Oracle (sender verificado).

---

## 9. Mantenimiento obligatorio en Oracle Free

| Tarea | Cómo |
|---|---|
| **Backups de BD** | `crontab -e`: `0 3 * * * mysqldump -u repostapp -p'...' reposteria | gzip > /home/ubuntu/backups/db-$(date +\%F).sql.gz` |
| **Backup de uploads** | los archivos de multer (probablemente `uploads/` o similar) súmalos al cron o a un **volume backup** del boot volume (5 gratis en la consola) |
| **Evitar reclaim por idle** | mantén tráfico: UptimeRobot (gratis) pingueando tu `/api/health` o tu home cada 5 min; revisa métricas en la consola |
| **Actividad de cuenta** | inicia sesión en la consola ≥1 vez al mes |
| **Actualizaciones** | `sudo unattended-upgrades install` y reinicia si se pide |
| **Ver límites usados** | Menú → Governance & Administration → **Limits, Quotas and Usage** |
| **Desplegar cambios** | `cd app && git pull && npm ci && npm run build && sudo cp -r dist /var/www/reposteria/ && pm2 restart reposteria-api` |

---

## 10. Checklist final antes de "lanzar"

- [ ] VM creada con shape `VM.Standard.A1.Flex` ≤ 2 OCPU / 12 GB (imagen Ubuntu Always Free-eligible)
- [ ] Security List de la VCN con ingress 80/443 y SSH restringido a tu IP
- [ ] IP pública **reservada**
- [ ] `.env` en la VM con `CLAVE_TOKEN`, `ADMIN_PASSWORD` y credenciales de BD distintas a las de desarrollo
- [ ] MySQL escuchando solo en localhost (`sudo ss -ltn` → 3306 en 127.0.0.1)
- [ ] `pm2 startup` configurado (la API revive tras reboot)
- [ ] Nginx sirviendo `dist/` con `try_files` (el login profundo `/ruta` debe funcionar con F5)
- [ ] HTTPS con certbot y URLs de PayPal actualizadas al dominio
- [ ] SMTP de Gmail (o Email Delivery) probado con un registro real
- [ ] Cron de backups + prueba de restauración hecha
- [ ] UptimeRobot (o similar) configurado

---

## 11. Plan B (si no quieres administrar un servidor)

Si la VM te parece mucha carga, para este proyecto en específico también puedes:
- **Frontend** (solo `dist/`): gratis en Cloudflare Pages / Netlify / Vercel.
- **API + BD**: requiere servidor con Node + MySQL — no hay hosting gratuito de MySQL persistente confiable en 2026; Oracle A1 sigue siendo la mejor opción gratuita, o TiDB Serverless (compatible con MySQL/Sequelize) como BD separada.

---

### Fuentes
- Documentación oficial Oracle: *Always Free Resources* (docs.oracle.com, consultada dic-2026)
- Oracle Cloud Free Tier y FAQ (oracle.com/cloud/free)
- Análisis actualizado nov-2026: klymentiev.com/blog/oracle-cloud-free-tier (verifica el cambio de 4→2 OCPUs y reglas de reclaim)
