import type { AsignacionRol, RolApi, UsuarioApi } from '../types/Usuario'
import { BASE_API, URL_BACKEND, notificarSesionExpirada, urlApi } from '../api'

// urlApi ya agrega el origen del backend: con VITE_API_URL definida en GitHub
// Pages las rutas quedan en https://<api>.onrender.com/api/usuarios.
const url = (path: string) => urlApi(`${BASE_API}${path}`)

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('reposteria_token')
  const response = await fetch(url(path), {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  }).catch(() => {
    throw new Error(
      URL_BACKEND
        ? 'No se pudo conectar con el servidor. Revisa que la API esté encendida (el primer arranque en Render puede tardar 1 minuto).'
        : 'No se pudo conectar con el servidor local. Verifica que la API esté corriendo en localhost:3001 (npm run dev:api).',
    )
  })

  const texto = await response.text()
  let data: Record<string, unknown>
  try {
    data = texto ? (JSON.parse(texto) as Record<string, unknown>) : {}
  } catch {
    // HTML en la respuesta: API caída, cold start o URL mal configurada.
    if (!response.ok) {
      throw new Error(`El servidor respondió con un error HTTP ${response.status} sin datos legibles.`)
    }
    throw new Error('El servidor respondió datos que no se pudieron leer. Verifica la URL de la API.')
  }

  if (!response.ok) {
    if (response.status === 401 && token) notificarSesionExpirada()
    const detalle = Array.isArray(data.error)
      ? data.error.map((item: { msg?: string }) => item.msg).filter(Boolean).join(', ')
      : typeof data.error === 'string'
        ? data.error
        : typeof data.message === 'string'
          ? data.message
          : 'No se pudo completar la solicitud'
    throw new Error(detalle || 'No se pudo completar la solicitud')
  }

  return data as T
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body ? { body: JSON.stringify(body) } : {}),
})

export const usuarioService = {
  listar: () => request<UsuarioApi[]>('/usuarios'),
  roles: () => request<RolApi[]>('/roles'),
  asignaciones: () => request<AsignacionRol[]>('/roles-usuarios'),
  crear: (body: Record<string, unknown>) => request<UsuarioApi>('/usuarios/guardar', json('POST', body)),
  actualizar: (id: number, body: Record<string, unknown>) => request<UsuarioApi>(`/usuarios/actualizar?id=${id}`, json('PUT', body)),
  eliminar: (id: number) => request<{ message: string }>(`/usuarios/eliminar?id=${id}`, { method: 'DELETE' }),
  asignarRol: (usercod: number, rolescod: string) => request('/roles-usuarios/guardar', json('POST', { usercod, rolescod, roleuserest: 'ACT' })),
  cambiarEstadoRol: (usercod: number, rolescod: string, estado: string) => request(`/roles-usuarios/actualizar?usercod=${usercod}&rolescod=${encodeURIComponent(rolescod)}`, json('PUT', { roleuserest: estado })),
  quitarRol: (usercod: number, rolescod: string) => request(`/roles-usuarios/eliminar?usercod=${usercod}&rolescod=${encodeURIComponent(rolescod)}`, { method: 'DELETE' }),
}
