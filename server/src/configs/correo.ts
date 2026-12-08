import nodemailer from 'nodemailer';
import './env.js'

const {
  PROVIDER_CORREO,
  USUARIO_CORREO,
  CONTRASENA_CORREO,
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  CORREO_REMITENTE,
  CORREO_NOMBRE,
  BREVO_API_KEY,
} = process.env;

// Render (plan free) bloquea la salida a los puertos SMTP 25, 465 y 587. Hay dos
// formas de enviar correos sin pasar a un plan de pago:
//   1. API HTTPS de Brevo (puerto 443, nunca bloqueado): basta BREVO_API_KEY.
//   2. Relay SMTP en un puerto permitido (Brevo 2525): SMTP_HOST + SMTP_PORT.
// Sin ninguna de las dos se usa el preset de PROVIDER_CORREO (Gmail 465/TLS),
// que es lo que funciona en local y en Render de pago.
const puertoSmtp = Number(SMTP_PORT || 465);
const tlsDirecto = SMTP_SECURE ? SMTP_SECURE === 'true' : puertoSmtp === 465;
const remitente = CORREO_REMITENTE || USUARIO_CORREO;
const nombreRemitente = CORREO_NOMBRE || 'Repostería Ana';
const usarApiBrevo = Boolean(BREVO_API_KEY);

// Sin remitente y credenciales el envío falla en cada recuperación de contraseña.
const correoConfigurado = usarApiBrevo
  ? Boolean(remitente)
  : Boolean(
      (SMTP_HOST || PROVIDER_CORREO) && USUARIO_CORREO && CONTRASENA_CORREO
    );

// Deja en el log de arranque qué vía se va a usar: sin esto, un puerto SMTP
// bloqueado o una variable mal escrita fallan recién al pedir el PIN.
if (usarApiBrevo) {
  if (remitente) {
    console.log(`Correo: API HTTPS de Brevo (remitente: ${remitente})`);
  } else {
    console.warn(
      'AVISO: BREVO_API_KEY está definida pero falta CORREO_REMITENTE (o USUARIO_CORREO); no se podrá enviar correo.'
    );
  }
} else if (correoConfigurado) {
  if (SMTP_HOST && !SMTP_PORT) {
    console.warn(
      'AVISO: SMTP_HOST está definido pero falta SMTP_PORT; se usará 465 (TLS directo).'
    );
  }
  console.log(
    `Correo: ${SMTP_HOST || PROVIDER_CORREO}:${puertoSmtp} (${tlsDirecto ? 'TLS directo' : 'STARTTLS'})`
  );
}

// Configuración del servicio de transporte de correo
const transporter = nodemailer.createTransport({
  ...(SMTP_HOST
    ? { host: SMTP_HOST }
    : { service: PROVIDER_CORREO }),
  port: puertoSmtp,
  secure: tlsDirecto,
  auth: {
    user: USUARIO_CORREO,
    pass: CONTRASENA_CORREO,
  },
  // Sin estos límites, un puerto bloqueado deja la petición colgada ~75 s.
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 15_000,
});

/**
 * Envía el correo con la API HTTPS de Brevo (puerto 443).
 * Lanza un error con el código y el detalle que responde Brevo para que el log
 * diga exactamente qué corregir (535, 525, 550, remitente sin verificar, etc.).
 */
const enviarPorApiBrevo = async (
  destinatario: string,
  asunto: string,
  mensaje: string
): Promise<void> => {
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), 15_000);

  try {
    const respuesta = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY as string,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: nombreRemitente, email: remitente },
        to: [{ email: destinatario }],
        subject: asunto,
        textContent: mensaje,
      }),
      signal: control.signal,
    });

    if (!respuesta.ok) {
      const detalle = (await respuesta.text()).slice(0, 300);
      throw new Error(`Brevo (API) respondió ${respuesta.status}: ${detalle}`);
    }
  } finally {
    clearTimeout(limite);
  }
};

/**
 * Envía un correo electrónico asíncrono
 * @param destinatario Dirección de correo del receptor
 * @param asunto Asunto del correo
 * @param mensaje Contenido del mensaje en texto plano
 * @returns `true` si el correo se envió correctamente, `false` en caso contrario
 */
export const enviarCorreo = async (
  destinatario: string,
  asunto: string,
  mensaje: string
): Promise<boolean> => {
  if (!correoConfigurado) {
    // Sin credenciales el envío no puede intentarse ni contra la API ni por SMTP.
    console.error(
      usarApiBrevo
        ? 'No se puede enviar el correo: falta CORREO_REMITENTE (o USUARIO_CORREO) junto a BREVO_API_KEY.'
        : 'No se puede enviar el correo: faltan SMTP_HOST o PROVIDER_CORREO, USUARIO_CORREO o CONTRASENA_CORREO en el entorno.'
    );
    return false;
  }

  try {
    if (usarApiBrevo) {
      await enviarPorApiBrevo(destinatario, asunto, mensaje);
    } else {
      await transporter.sendMail({
        from: remitente,
        to: destinatario,
        subject: asunto,
        text: mensaje,
      });
    }

    console.log('Correo enviado exitosamente a:', destinatario);
    return true;
  } catch (error) {
    console.error('Error al enviar el correo:', error);
    return false;
  }
};
