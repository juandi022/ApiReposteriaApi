import { getToken } from '../api'
import type { RespuestaCarrito } from '../interfaces/Carrito'

const BASE_URL = import.meta.env.VITE_API_URL || ''
const BASE = `${BASE_URL}/api/carrito`

const textos: Record<number, string> = {
  400: 'No se pudo completar la operación. Revisa la cantidad o el stock.',
  401: 'Tu sesión expiró. Inicia sesión nuevamente.',
  403: 'No tienes permiso para realizar esta operación.',
  404: 'No encontramos ese producto en el carrito.',
  500: 'Ocurrió un problema en el servidor. Inténtalo más tarde.',
}

// Este módulo del backend responde los errores con { mensaje }, no con { error }.
async function peticion<T>(ruta: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${BASE}${ruta}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor.')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const mensaje = (data as { mensaje?: unknown } | null)?.mensaje
    throw new Error(typeof mensaje === 'string' ? mensaje : textos[response.status] ?? 'Ocurrió un error inesperado.')
  }
  return data as T
}

export const carritoService = {
  /** GET /api/carrito/:usercod (si no hay carrito activo, el backend lo crea) */
  ver: (usercod: number) => peticion<RespuestaCarrito>(`/${usercod}`),

  /** POST /api/carrito. Si el producto ya está, el backend suma la cantidad. */
  agregar: (usercod: number, id_producto: number, cantidad = 1) =>
    peticion<{ mensaje: string }>('', 'POST', { usercod, id_producto, cantidad }),

  /** PUT /api/carrito/quitar/:id. Resta 1; si queda en 0, elimina la fila. */
  quitarUno: (id_detalle_carrito: number) =>
    peticion<{ mensaje: string }>(`/quitar/${id_detalle_carrito}`, 'PUT'),

  /** DELETE /api/carrito/:id. Elimina la fila completa. */
  eliminar: (id_detalle_carrito: number) =>
    peticion<{ mensaje: string }>(`/${id_detalle_carrito}`, 'DELETE'),
}