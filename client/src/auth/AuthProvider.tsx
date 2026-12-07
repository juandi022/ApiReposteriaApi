import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  cerrarSesion,
  clearToken,
  EVENTO_SESION_EXPIRADA,
  getToken,
  iniciarSesion,
  obtenerPerfil,
  setToken,
} from '../api'
import { AuthContext, type AuthContextValue } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<AuthContextValue['usuario']>(null)
  const [verificando, setVerificando] = useState(true)

  useEffect(() => {
    let activo = true

    if (!getToken()) {
      setVerificando(false)
      return () => {
        activo = false
      }
    }

    obtenerPerfil()
      .then((data) => {
        if (activo) setUsuario(data?.usuario ?? null)
      })
      .catch(() => {
        // El 401 real ya limpia el token en api.ts (notificarSesionExpirada).
        // Aquí NO se borra: un request abortado por recargar o una caída
        // momentánea del backend no deben cerrar la sesión del usuario.
        if (activo) setUsuario(null)
      })
      .finally(() => {
        if (activo) setVerificando(false)
      })

    return () => {
      activo = false
    }
  }, [])

  useEffect(() => {
    const cerrarPorExpiracion = () => {
      setUsuario(null)
      setVerificando(false)
    }

    window.addEventListener(EVENTO_SESION_EXPIRADA, cerrarPorExpiracion)
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, cerrarPorExpiracion)
  }, [])

  const login = useCallback<AuthContextValue['login']>(async (identificador, userpswd) => {
    const data = await iniciarSesion(identificador, userpswd)
    if (!data?.token) throw new Error('El servidor no devolvió un token de acceso.')
    setToken(data.token)

    // El login no devuelve `roles`; el perfil sí. Se pide aquí para tenerlos desde el primer momento.
    try {
      const perfil = await obtenerPerfil()
      setUsuario(perfil?.usuario ?? data.usuario ?? null)
    } catch {
      setUsuario(data.usuario ?? null)
    }
  }, [])

  const logout = useCallback<AuthContextValue['logout']>(async () => {
    try {
      await cerrarSesion()
    } catch {
      // La sesión local se cierra aunque el backend no responda.
    } finally {
      clearToken()
      sessionStorage.setItem('reposteria_aviso', 'Cerraste sesión correctamente.')
      setUsuario(null)
    }
  }, [])

  const valor = useMemo<AuthContextValue>(
    () => ({ usuario, verificando, login, logout }),
    [usuario, verificando, login, logout],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
