import type { Id, UsuarioSesion } from './types'

/** Quita espacios y barras finales: evita que `/`+`/api` quede como `//api`. */
const normalizarOrigen = (valor: unknown): string =>
  String(valor ?? '')
    .trim()
    .replace(/\/+$/, '')

/**
 * Origen del backend (Render). Definirlo en VITE_API_URL.
 * Vacío = mismo dominio: así funciona el proxy de Vite en `npm run dev`,
 * pero en GitHub Pages apunta al propio github.io y todas las rutas fallan.
 */
export const URL_BACKEND = normalizarOrigen(import.meta.env.VITE_API_URL)

/** URL absoluta de una ruta de la API. Ej: urlApi('/api/health'). */
export const urlApi = (ruta: string): string =>
  `${URL_BACKEND}${ruta.startsWith('/') ? ruta : `/${ruta}`}`

const TOKEN_KEY = 'reposteria_token'
const BASE_SEGURIDAD = '/api/security'
/** Prefijo común de las rutas de negocio; ya incluye el origen del backend. */
export const BASE_API = '/api'

export const EVENTO_SESION_EXPIRADA = 'reposteria:sesion-expirada'

// En producción, sin VITE_API_URL el frontend pediría la API a su propio
// dominio (GitHub Pages) y todo fallaría con 404. Se avisa una sola vez.
if (URL_BACKEND === '' && !import.meta.env.DEV) {
  console.warn(
    '[api] VITE_API_URL no está definida: las peticiones irán al dominio del frontend. ' +
      'En GitHub Pages define VITE_API_URL con la URL de la API en Render.',
  )
}

type TextosError = Record<number, string>
type DetalleError = string | { msg?: string; message?: string }

export interface RespuestaErrorApi {
  error?: string | DetalleError[]
  mensaje?: string
  message?: string
  errors?: DetalleError[]
  errores?: DetalleError[]
  [clave: string]: unknown
}

export class ErrorApi extends Error {
  data?: RespuestaErrorApi

  constructor(mensaje: string, data?: RespuestaErrorApi) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.data = data
  }
}

export interface OpcionesApi {
  method?: string
  body?: unknown
  token?: string | null
  base?: string
  textos?: TextosError
}

const mensajes: TextosError = {
  400: 'Revisa los datos ingresados.',
  401: 'Credenciales incorrectas.',
  403: 'No tienes acceso a esta cuenta.',
  404: 'No encontramos esa información.',
  409: 'El correo o el usuario ya está registrado.',
  429: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
  500: 'Ocurrió un problema en el servidor. Inténtalo más tarde.',
}

const textosModulo: TextosError = {
  ...mensajes,
  403: 'No tienes permiso para realizar esta operación.',
  409: 'El registro ya existe o no cumple una regla de negocio.',
}

const textoError = (item: unknown): string => {
  if (typeof item === 'string') return item
  if (item && typeof item === 'object') {
    const detalle = item as { msg?: unknown; message?: unknown }
    if (typeof detalle.msg === 'string') return detalle.msg
    if (typeof detalle.message === 'string') return detalle.message
  }
  return ''
}

const listaDetalles = (valor: unknown): DetalleError[] =>
  Array.isArray(valor) ? (valor as DetalleError[]) : []

const esRespuestaHtml = (response: Response): boolean =>
  (response.headers.get('content-type') || '').includes('html')

const extraerError = async (response: Response, textos: TextosError): Promise<ErrorApi> => {
  let data: RespuestaErrorApi
  try {
    data = (await response.json()) as RespuestaErrorApi
  } catch {
    // Un HTML en vez de JSON casi siempre significa mal despliegue:
    // VITE_API_URL apunta al frontend, o el servicio de la API está caído.
    if (esRespuestaHtml(response)) {
      const mensaje =
        response.status === 404
          ? 'La API no encontró esa ruta. Verifica que el backend esté desplegado y que VITE_API_URL apunte a su URL.'
          : `El servidor respondió una página HTML (HTTP ${response.status}) en lugar de datos. Verifica la URL de la API.`
      return new ErrorApi(mensaje)
    }
    return new ErrorApi(textos[response.status] || 'No se pudo completar la solicitud.')
  }

  const detalles = [...listaDetalles(data.errors), ...listaDetalles(data.errores)]
  const mensaje =
    (detalles.length ? detalles.map(textoError).filter(Boolean).join(' ') : '') ||
    (typeof data.error === 'string' ? data.error : '') ||
    data.mensaje ||
    data.message ||
    textos[response.status] ||
    'No se pudo completar la solicitud.'

  return new ErrorApi(mensaje, data)
}

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY)
export const setToken = (token: string): void => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY)

/** Limpia la sesión local y avisa a React para que vuelva al login. */
export const notificarSesionExpirada = (): void => {
  clearToken()
  window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
}

/**
 * Cliente único para todas las peticiones.
 * Por defecto usa /api/security para no alterar el flujo de autenticación.
 */
export const api = async <T = unknown>(
  path: string,
  {
    method = 'GET',
    body,
    token,
    base = BASE_SEGURIDAD,
    textos = mensajes,
  }: OpcionesApi = {},
): Promise<T | null> => {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body) headers['Content-Type'] = 'application/json'

  const authToken = token === undefined ? getToken() : token
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  let response: Response
  try {
    response = await fetch(urlApi(`${base}${path}`), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error(
      URL_BACKEND
        ? 'No se pudo conectar con el servidor. Revisa que la API esté encendida (el primer arranque en Render puede tardar 1 minuto).'
        : 'No se pudo conectar con el servidor. Verifica que el backend esté encendido.',
    )
  }

  if (!response.ok) {
    if (response.status === 401 && authToken) {
      notificarSesionExpirada()
    }
    throw await extraerError(response, textos)
  }
  if (response.status === 204) return null

  const texto = await response.text()
  if (!texto) return null
  try {
    return JSON.parse(texto) as T
  } catch {
    // 200 con HTML: la ruta terminó en el frontend (VITE_API_URL mal puesta)
    // o en un portal cautivo/proxy. Mejor avisar que devolver basura.
    if (esRespuestaHtml(response)) {
      throw new ErrorApi(
        'La dirección de la API devolvió una página web en lugar de datos. Verifica VITE_API_URL.',
      )
    }
    return texto as T
  }
}

const apiModulo = <T = unknown>(path: string, opciones: OpcionesApi = {}) =>
  api<T>(path, { ...opciones, base: BASE_API, textos: textosModulo })

export const construirQuery = (parametros: Record<string, unknown> = {}): string => {
  const query = new URLSearchParams()
  Object.entries(parametros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== '') query.append(clave, String(valor))
  })
  const texto = query.toString()
  return texto ? `?${texto}` : ''
}

/* Autenticación */

export interface RespuestaLogin {
  token?: string
  usuario?: UsuarioSesion
}

export const iniciarSesion = (identificador: string, userpswd: string) => {
  const campo = identificador.includes('@') ? 'useremail' : 'username'
  return api<RespuestaLogin>('/iniciarsesion', {
    method: 'POST',
    body: { [campo]: identificador, userpswd },
    token: null,
  })
}

export interface DatosRegistro {
  useremail: string
  username: string
  userpswd: string
}

export const registro = (datos: DatosRegistro) =>
  api<unknown>('/registro', { method: 'POST', body: datos, token: null })

export interface DatosEnvioPin {
  username: string
  useremail: string
}

export const enviarPin = (datos: DatosEnvioPin) =>
  api<unknown>('/enviar-pin', { method: 'POST', body: datos, token: null })

export interface DatosActualizarContrasena extends DatosEnvioPin {
  pin: string
  userpswdNueva: string
}

export const actualizarContrasena = (datos: DatosActualizarContrasena) =>
  api<unknown>('/actualizar-contrasena', { method: 'POST', body: datos, token: null })

export const obtenerPerfil = () => api<{ usuario?: UsuarioSesion }>('/perfil')
export const cerrarSesion = () => api<unknown>('/cerrarsesion', { method: 'POST' })

/* Red de suministro: proveedores */

export const listarProveedores = (filtros: Record<string, unknown> = {}) =>
  apiModulo(`/proveedores${construirQuery(filtros)}`)
export const crearProveedor = (datos: Record<string, unknown>) =>
  apiModulo('/proveedores/guardar', { method: 'POST', body: datos })
export const actualizarProveedor = (id: Id, datos: Record<string, unknown>) =>
  apiModulo(`/proveedores/actualizar${construirQuery({ id })}`, { method: 'PUT', body: datos })
export const eliminarProveedor = (id: Id) =>
  apiModulo(`/proveedores/eliminar${construirQuery({ id })}`, { method: 'DELETE' })

/* Abastecimiento: compras y sus detalles */

export const listarCompras = (filtros: Record<string, unknown> = {}) =>
  apiModulo(`/compras${construirQuery(filtros)}`)
export const obtenerCompra = (id: Id) => apiModulo(`/compras/compra${construirQuery({ id })}`)
export const crearCompra = (datos: Record<string, unknown>) =>
  apiModulo('/compras/guardar', { method: 'POST', body: datos })
export const actualizarCompra = (id: Id, datos: Record<string, unknown>) =>
  apiModulo(`/compras/actualizar${construirQuery({ id })}`, { method: 'PUT', body: datos })
export const eliminarCompra = (id: Id) =>
  apiModulo(`/compras/eliminar${construirQuery({ id })}`, { method: 'DELETE' })
export const agregarDetalleCompra = (id: Id, datos: Record<string, unknown>) =>
  apiModulo(`/compras/detalle/guardar${construirQuery({ id })}`, { method: 'POST', body: datos })
export const eliminarDetalleCompra = (id: Id, idDetalle: Id) =>
  apiModulo(`/compras/detalle/eliminar${construirQuery({ id, id_detalle: idDetalle })}`, {
    method: 'DELETE',
  })
export const confirmarCompra = (id: Id) =>
  apiModulo<{ message?: string }>(`/compras/confirmar${construirQuery({ id })}`, { method: 'PUT' })

/* Catálogo: solo se usa para elegir productos al registrar una compra */

export const listarProductos = () => apiModulo('/catalogo')

/* Autorización RBAC: roles, funciones y asignaciones rol-función */

export const listarRoles = () => apiModulo('/roles')
export const crearRol = (datos: Record<string, unknown>) =>
  apiModulo('/roles/guardar', { method: 'POST', body: datos })
export const actualizarRol = (rolescod: Id, datos: Record<string, unknown>) =>
  apiModulo(`/roles/actualizar${construirQuery({ rolescod })}`, { method: 'PUT', body: datos })
export const eliminarRol = (rolescod: Id) =>
  apiModulo(`/roles/eliminar${construirQuery({ rolescod })}`, { method: 'DELETE' })

export const listarFunciones = () => apiModulo('/funciones')
export const crearFuncion = (datos: Record<string, unknown>) =>
  apiModulo('/funciones/guardar', { method: 'POST', body: datos })
export const actualizarFuncion = (fncod: Id, datos: Record<string, unknown>) =>
  apiModulo(`/funciones/actualizar${construirQuery({ fncod })}`, { method: 'PUT', body: datos })
export const eliminarFuncion = (fncod: Id) =>
  apiModulo(`/funciones/eliminar${construirQuery({ fncod })}`, { method: 'DELETE' })

export const listarFuncionesRoles = () => apiModulo('/funciones-roles')
export const crearFuncionRol = (datos: Record<string, unknown>) =>
  apiModulo('/funciones-roles/guardar', { method: 'POST', body: datos })
export const actualizarFuncionRol = (
  rolescod: Id,
  fncod: Id,
  datos: Record<string, unknown>,
) =>
  apiModulo(`/funciones-roles/actualizar${construirQuery({ rolescod, fncod })}`, {
    method: 'PUT',
    body: datos,
  })
export const eliminarFuncionRol = (rolescod: Id, fncod: Id) =>
  apiModulo(`/funciones-roles/eliminar${construirQuery({ rolescod, fncod })}`, { method: 'DELETE' })
