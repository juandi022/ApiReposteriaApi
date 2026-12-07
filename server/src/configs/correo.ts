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
} = process.env;

// Sin estas variables el envío falla en cada recuperación de contraseña.
const correoConfigurado = Boolean(
  (SMTP_HOST || PROVIDER_CORREO) && USUARIO_CORREO && CONTRASENA_CORREO
);

// Render (plan free) bloquea la salida a los puertos SMTP 25, 465 y 587: con
// Gmail en 465 el envío queda en "Connection timeout". Si se define SMTP_HOST y
// SMTP_PORT se usa un relay en un puerto permitido (por ejemplo Brevo en 2525)
// sin cambiar nada más; sin SMTP_HOST se mantiene el preset de PROVIDER_CORREO
// (Gmail en 465/TLS), que es lo que funciona en local.
const puertoSmtp = Number(SMTP_PORT || 465);
const tlsDirecto = SMTP_SECURE ? SMTP_SECURE === 'true' : puertoSmtp === 465;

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
    // Sin PROVIDER_CORREO / USUARIO_CORREO / CONTRASENA_CORREO el envío no puede
    // intentarse ni contra el servidor de SMTP.
    console.error(
      'No se puede enviar el correo: faltan SMTP_HOST o PROVIDER_CORREO, USUARIO_CORREO o CONTRASENA_CORREO en el entorno.'
    );
    return false;
  }

  try {
    const mailOptions = {
      from: CORREO_REMITENTE || USUARIO_CORREO,
      to: destinatario,
      subject: asunto,
      text: mensaje,
    };

    await transporter.sendMail(mailOptions);
    console.log('Correo enviado exitosamente a:', destinatario);
    return true;
  } catch (error) {
    console.error('Error al enviar el correo:', error);
    return false;
  }
};