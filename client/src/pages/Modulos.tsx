import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import { gruposVisibles } from '../components/navegacion'
import { EncabezadoPagina } from '../components/EncabezadoPagina'

/**
 * Índice de módulos del panel administrativo: la puerta de entrada a Compras,
 * Proveedores, Gestión de usuarios y Pedidos. Ruta /modulos (índice del
 * LayoutModulo), protegida por rol ADM igual que sus destinos.
 */
export default function Modulos() {
  const { usuario } = useAuth()
  const esAdministrador = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)

  // La pantalla solo está montada para administradores; el filtro adicional
  // evita mostrar enlaces que el rol del usuario no podría abrir. Se excluye
  // el propio índice, igual que Inicio excluye su enlace.
  const grupos = gruposVisibles(esAdministrador)
    .map((grupo) => ({
      ...grupo,
      enlaces: grupo.enlaces.filter((enlace) => enlace.to !== '/modulos'),
    }))
    .filter((grupo) => grupo.nombre === 'Administración' && grupo.enlaces.length > 0)

  return (
    <>
      <EncabezadoPagina
        etiqueta="MÓDULOS"
        titulo="Módulos de la repostería"
        descripcion="Elegí el módulo que querés gestionar: cada uno administra sus propios registros."
      />

      {grupos.map((grupo) => (
        <nav className="modulos" key={grupo.nombre} aria-label={`Módulos de ${grupo.nombre.toLowerCase()}`}>
          <div className="grupo-modulos">
            <h2>{grupo.nombre}</h2>
            <div className="modulos-grid">
              {grupo.enlaces.map(({ to, etiqueta, descripcion, icono: Icono }) => (
                <Link className="modulo-boton" to={to} key={to}>
                  <span className="modulo-icono"><Icono size={18} /></span>
                  <span className="modulo-texto">
                    <strong>{etiqueta}</strong>
                    <span>{descripcion}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </nav>
      ))}
    </>
  )
}
