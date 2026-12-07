import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import { gruposVisibles, rutaActiva } from './navegacion'

/**
 * Barra lateral reutilizable.
 * Comparte la lista de navegación con la pantalla de inicio y filtra las
 * opciones según el rol: el administrador ve los módulos de gestión, el
 * cliente solo ve su inicio y el catálogo.
 */
export default function BarraLateral() {
  const { usuario, logout } = useAuth()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const [cerrando, setCerrando] = useState(false)

  const esAdministrador = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)
  const nombre = usuario?.username ?? 'Invitado'
  const grupos = gruposVisibles(esAdministrador)

  const cerrar = async () => {
    setCerrando(true)
    await logout()
    navegar('/login', {
      replace: true,
      state: { mensaje: 'Cerraste sesión correctamente.' },
    })
  }

  return (
    <aside className="sidebar" aria-label="Navegación principal">
      <Link className="brand" to="/inicio">
        <div className="brand-mark"><ShieldCheck size={23} /></div>
        <div>
          <strong>Repostería</strong>
          <span>{esAdministrador ? 'Panel administrativo' : 'Tienda'}</span>
        </div>
      </Link>

      <nav className="sidebar-nav">
        {grupos.map((grupo) => (
          <div className="nav-group" key={grupo.nombre}>
            <div className="side-label">{grupo.nombre.toUpperCase()}</div>
            {grupo.enlaces.map(({ to, etiqueta, icono: Icono }) => {
              const activo = rutaActiva(to, pathname)
              return (
                <Link
                  key={to}
                  to={to}
                  className={`nav-item${activo ? ' active' : ''}`}
                  aria-current={activo ? 'page' : undefined}
                >
                  <Icono size={18} /> {etiqueta}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="user-chip">
          <div className="avatar">{nombre.charAt(0).toUpperCase()}</div>
          <div>
            <strong>{nombre}</strong>
            <span>{esAdministrador ? 'Administrador' : usuario ? 'Cliente' : 'Visitante'}</span>
          </div>
        </div>
        <button type="button" className="logout-btn" onClick={cerrar} disabled={cerrando}>
          <LogOut size={15} /> {cerrando ? 'Cerrando…' : 'Cerrar sesión'}
        </button>
      </div>
    </aside>
  )
}
