import { getToken, urlApi } from '../api'
import type {
  DatosConfirmarCompra,
  RespuestaCarrito,
  RespuestaConfirmarCompra,
  RespuestaHistorialCompras,
  RespuestaMetodosPago,
  RespuestaMisCompras,
  RespuestaPedidosAdmin,
} from '../types/Carrito'

// Ruta absoluta del módulo: con VITE_API_URL definida apunta a la API de Render;
// sin ella queda en el mismo dominio (proxy de Vite en desarrollo).
const BASE = urlApi('/api/carrito')

const textos: Record<number, string> = {
  400: 'No se pudo completar la operación. Revisa la cantidad o el stock.',
  401: 'Tu sesión expiró. Inicia sesión nuevamente.',
  402: 'El pago fue rechazado. Tu carrito sigue activo.',
  403: 'No tienes permiso para realizar esta operación.',
  404: 'No encontramos ese producto en el carrito.',
  409: 'El carrito cambió mientras lo usabas. Vuelve a intentarlo.',
  500: 'Ocurrió un problema en el servidor. Inténtalo más tarde.',
}

// El backend responde con { mensaje } o { error } según el middleware.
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
    const cuerpo = data as { mensaje?: unknown; error?: unknown } | null
    const mensaje = typeof cuerpo?.mensaje === 'string'
      ? cuerpo.mensaje
      : typeof cuerpo?.error === 'string'
        ? cuerpo.error
        : textos[response.status] ?? 'Ocurrió un error inesperado.'
    throw new Error(mensaje)
  }
  return data as T
}

export const carritoService = {
  /** GET /api/carrito/mio: el usuario sale del token. */
  ver: () => peticion<RespuestaCarrito>('/mio'),

  /** POST /api/carrito. Si el producto ya está, el backend suma la cantidad. */
  agregar: (id_producto: number, cantidad = 1) =>
    peticion<{ mensaje: string }>('', 'POST', { id_producto, cantidad }),

  /** PUT /api/carrito/quitar/:id. Resta 1; al llegar a 0 la fila pasa a Inactivo. */
  quitarUno: (id_detalle_carrito: number) =>
    peticion<{ mensaje: string }>(`/quitar/${id_detalle_carrito}`, 'PUT'),

  /** DELETE /api/carrito/:id. Borrado lógico: la fila pasa a Inactivo. */
  eliminar: (id_detalle_carrito: number) =>
    peticion<{ mensaje: string }>(`/${id_detalle_carrito}`, 'DELETE'),

  /** GET /api/carrito/mis-compras: historial persistente del usuario. */
  misCompras: () => peticion<RespuestaMisCompras>('/mis-compras'),

  /** GET /api/carrito/metodos-pago */
  metodosPago: () => peticion<RespuestaMetodosPago>('/metodos-pago'),

  /** POST /api/carrito/confirmar */
  confirmar: (datos: DatosConfirmarCompra) =>
    peticion<RespuestaConfirmarCompra>('/confirmar', 'POST', datos),

  /** GET /api/carrito (administrador) */
  listarPedidos: () => peticion<RespuestaPedidosAdmin>(''),

  /** GET /api/carrito/historial-compras (administrador): compras ya registradas. */
  historialCompras: () => peticion<RespuestaHistorialCompras>('/historial-compras'),

  /** DELETE /api/carrito/pedido/:id (administrador) */
  eliminarPedido: (id_carrito: number) =>
    peticion<{ mensaje: string }>(`/pedido/${id_carrito}`, 'DELETE'),
}
