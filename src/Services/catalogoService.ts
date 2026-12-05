import { api, getToken } from '../api'
import type { Producto, ProductoActualizado, ProductoNuevo, RespuestaImagen } from '../interfaces/Producto'

const BASE_URL = import.meta.env.VITE_API_URL || ''
const BASE_API = '/api'

const textos = {
  400: 'Revisa los datos ingresados.',
  401: 'Tu sesión expiró. Inicia sesión nuevamente.',
  403: 'No tienes permiso para realizar esta operación.',
  404: 'No encontramos ese producto.',
  500: 'Ocurrió un problema en el servidor. Inténtalo más tarde.',
}

export const IMAGEN_TIPOS = ['image/jpeg', 'image/png']
export const IMAGEN_MAX_MB = 5

export const moneda = (valor: string | number) =>
  Number(valor).toLocaleString('es-HN', { style: 'currency', currency: 'HNL' })

/** Las imágenes las sirve el backend en /img/<archivo>. */
export const urlImagen = (imagen: string | null): string | null =>
  imagen ? `${BASE_URL}/img/${imagen}` : null

/** Valida en el cliente lo mismo que valida el backend (JPG/PNG, máx. 5 MB). */
export const validarImagen = (archivo: File): string | null => {
  if (!IMAGEN_TIPOS.includes(archivo.type)) return 'La imagen debe ser JPG o PNG.'
  if (archivo.size > IMAGEN_MAX_MB * 1024 * 1024) return `La imagen no debe superar ${IMAGEN_MAX_MB} MB.`
  return null
}

const mensajeDe = (data: unknown, porDefecto: string): string => {
  const error = (data as { error?: unknown } | null)?.error
  if (typeof error === 'string') return error
  if (Array.isArray(error)) {
    const texto = error.map((e) => (e as { msg?: string })?.msg).filter(Boolean).join(' ')
    if (texto) return texto
  }
  return porDefecto
}

export const catalogoService = {
  /** GET /api/catalogo (público, solo productos activos) */
  async listar(): Promise<Producto[]> {
    return (await api<Producto[]>('/catalogo', { base: BASE_API, textos })) ?? []
  },

  /** GET /api/catalogo/:id (público) */
  async obtener(id: number): Promise<Producto> {
    const producto = await api<Producto>(`/catalogo/${id}`, { base: BASE_API, textos })
    if (!producto) throw new Error('No encontramos ese producto.')
    return producto
  },

  /** POST /api/catalogo/guardar (requiere función CATALOGO_GUARDAR). Crea sin imagen. */
  async crear(datos: ProductoNuevo): Promise<Producto> {
    const producto = await api<Producto>('/catalogo/guardar', {
      method: 'POST',
      body: datos,
      base: BASE_API,
      textos,
    })
    if (!producto) throw new Error('El servidor no devolvió el producto creado.')
    return producto
  },

  /** PUT /api/catalogo/actualizar?id= (requiere función CATALOGO_ACTUALIZAR). */
  async actualizar(id: number, datos: ProductoActualizado): Promise<Producto> {
    const producto = await api<Producto>(`/catalogo/actualizar?id=${id}`, {
      method: 'PUT',
      body: datos,
      base: BASE_API,
      textos,
    })
    if (!producto) throw new Error('El servidor no devolvió el producto actualizado.')
    return producto
  },

  /** DELETE /api/catalogo/eliminar?id= (soft-delete: inactiva el producto). */
  async eliminar(id: number): Promise<{ message: string; producto?: Producto }> {
    return (await api<{ message: string; producto?: Producto }>(`/catalogo/eliminar?id=${id}`, {
      method: 'DELETE',
      base: BASE_API,
      textos,
    })) ?? { message: 'Producto inactivado correctamente.' }
  },

  /**
   * PUT /api/catalogo/imagen?id= (requiere función CATALOGO_IMAGEN).
   * Es multipart/form-data con el campo "imagen", por eso no usa el cliente `api`
   * (que siempre manda JSON) y no se debe fijar Content-Type a mano.
   */
  async subirImagen(id: number, archivo: File): Promise<RespuestaImagen> {
    const formData = new FormData()
    formData.append('imagen', archivo)

    const headers: Record<string, string> = { Accept: 'application/json' }
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`

    let response: Response
    try {
      response = await fetch(`${BASE_URL}${BASE_API}/catalogo/imagen?id=${id}`, {
        method: 'PUT',
        headers,
        body: formData,
      })
    } catch {
      throw new Error('No se pudo conectar con el servidor.')
    }

    const data = await response.json().catch(() => null)
    if (!response.ok) {
      const porDefecto = textos[response.status as keyof typeof textos] ?? 'No se pudo subir la imagen.'
      throw new Error(mensajeDe(data, porDefecto))
    }
    return data as RespuestaImagen
  },
}