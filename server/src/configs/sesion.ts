/**
 * Vigencia de una sesión sin actividad.
 * Se puede ajustar con EXPIRACION_SESION_MINUTOS en el archivo .env.
 */
const minutosConfigurados = Number(process.env.EXPIRACION_SESION_MINUTOS);

export const MINUTOS_INACTIVIDAD_SESION =
  Number.isFinite(minutosConfigurados) && minutosConfigurados > 0
    ? minutosConfigurados
    : 30;

/**
 * Fecha límite de la sesión. Se recalcula con cada petición autenticada para
 * implementar una expiración deslizante por inactividad.
 */
export const crearFechaExpiracionSesion = (): Date =>
  new Date(Date.now() + MINUTOS_INACTIVIDAD_SESION * 60_000);
