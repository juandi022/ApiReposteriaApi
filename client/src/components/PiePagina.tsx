import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'

/** Pie de página reutilizable. También adapta su texto al rol del usuario. */
export default function PiePagina() {
  const { usuario } = useAuth()
  const esAdministrador = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)
  const anio = new Date().getFullYear()

  return (
    <footer className="panel-footer">
      <span>© {anio} Repostería · {esAdministrador ? 'Panel administrativo' : 'Tienda en línea'}</span>
      <nav aria-label="Enlaces del pie de página">
        <Link to="/inicio">Inicio</Link>
        <Link to="/catalogo">Catálogo</Link>
        {esAdministrador && <Link to="/pedidos">Pedidos</Link>}
      </nav>
      <span>Sistema de gestión</span>
    </footer>
  )
}
