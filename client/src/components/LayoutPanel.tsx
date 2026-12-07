import type { ReactNode } from 'react'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import BarraLateral from './BarraLateral'
import BarraSuperior from './BarraSuperior'
import PiePagina from './PiePagina'
import './LayoutPanel.css'

interface LayoutPanelProps {
  titulo: string
  /** Sección del breadcrumb. Si no se indica, depende del rol. */
  seccion?: string
  /** Acciones extra para la barra superior (por ejemplo, el carrito). */
  acciones?: ReactNode
  children: ReactNode
}

/**
 * Estructura común de todas las pantallas internas: barra lateral, encabezado,
 * contenido y pie de página. Evita repetir el mismo shell en cada página.
 */
export default function LayoutPanel({ titulo, seccion, acciones, children }: LayoutPanelProps) {
  const { usuario } = useAuth()
  const esAdministrador = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)

  return (
    <div className="admin-shell">
      <BarraLateral />
      <main className="main-content">
        <BarraSuperior
          titulo={titulo}
          seccion={seccion ?? (esAdministrador ? 'Administración' : 'Tienda')}
          acciones={acciones}
        />
        <section className="page-content">{children}</section>
        <PiePagina />
      </main>
    </div>
  )
}
