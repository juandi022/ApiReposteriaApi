import type {
  AsignacionRol,
  RespuestaAsignacionRol,
  RolApi,
  UsuarioApi,
} from '../interfaces/Usuario'
import { notificarSesionExpirada } from '../api'

const API_URL = import.meta.env.VITE_API_URL || '/api'

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('reposteria_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  const texto = await response.text()
  const data = texto ? JSON.parse(texto) : {}

  if (!response.ok) {
    if (response.status === 401 && token) notificarSesionExpirada()
    const listaErrores = Array.isArray(data.errores)
      ? data.errores
      : Array.isArray(data.error)
        ? data.error
        : null
    const detalle = listaErrores
      ? listaErrores
          .map((item: { msg?: string; message?: string }) => item.msg || item.message)
          .filter(Boolean)
          .join(', ')
      : data.error || data.message || 'No se pudo completar la solicitud'
    throw new Error(detalle || 'No se pudo completar la solicitud')
  }

  return data as T
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body ? { body: JSON.stringify(body) } : {}),
})

const crearAsignacionRol = (body: Record<string, unknown>) =>
  request<RespuestaAsignacionRol>('/roles-usuarios/guardar', json('POST', body))

const actualizarAsignacionRol = (
  usercod: number,
  rolescod: string,
  body: Record<string, unknown>,
) =>
  request<RespuestaAsignacionRol>(
    `/roles-usuarios/actualizar?usercod=${usercod}&rolescod=${encodeURIComponent(rolescod)}`,
    json('PUT', body),
  )

export const usuarioService = {
  listar: () => request<UsuarioApi[]>('/usuarios'),
  roles: () => request<RolApi[]>('/roles'),
  asignaciones: () => request<AsignacionRol[]>('/roles-usuarios'),
  crear: (body: Record<string, unknown>) => request<UsuarioApi>('/usuarios/guardar', json('POST', body)),
  actualizar: (id: number, body: Record<string, unknown>) => request<UsuarioApi>(`/usuarios/actualizar?id=${id}`, json('PUT', body)),
  eliminar: (id: number) => request<{ message: string }>(`/usuarios/eliminar?id=${id}`, { method: 'DELETE' }),
  crearAsignacion: crearAsignacionRol,
  actualizarAsignacion: actualizarAsignacionRol,
  asignarRol: (usercod: number, rolescod: string) =>
    crearAsignacionRol({ usercod, rolescod, roleuserest: 'ACT' }),
  cambiarEstadoRol: (usercod: number, rolescod: string, estado: string) =>
    actualizarAsignacionRol(usercod, rolescod, { roleuserest: estado }),
  quitarRol: (usercod: number, rolescod: string) =>
    request<{ mensaje?: string; message?: string }>(
      `/roles-usuarios/eliminar?usercod=${usercod}&rolescod=${encodeURIComponent(rolescod)}`,
      { method: 'DELETE' },
    ),
}
