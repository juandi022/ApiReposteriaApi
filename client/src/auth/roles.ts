export const ROL_ADMINISTRADOR = 'ADM'
export const ROL_CLIENTE = 'CLI'

export const ROLES_ADMINISTRADOR = [ROL_ADMINISTRADOR] as const

/**
 * Indica si el usuario tiene al menos uno de los roles permitidos.
 * Los roles vienen del perfil que entrega el backend (`/api/security/perfil`).
 */
export const tieneRol = (
  roles: readonly string[] | undefined,
  permitidos: readonly string[],
): boolean => Boolean(roles?.some((rol) => permitidos.includes(rol)))
