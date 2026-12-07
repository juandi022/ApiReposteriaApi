import type { ReactNode } from 'react'

interface BarraSuperiorProps {
  titulo: string
  seccion: string
  /** Acciones propias de la pantalla, por ejemplo el botón del carrito. */
  acciones?: ReactNode
}

/** Encabezado reutilizable de las pantallas internas del panel. */
export default function BarraSuperior({ titulo, seccion, acciones }: BarraSuperiorProps) {
  return (
    <header className="topbar">
      <div>
        <span className="breadcrumb">{seccion} /</span> <strong>{titulo}</strong>
      </div>
      <div className="topbar-actions">
        {acciones}
        <span className="top-status"><span /> Sistema de gestión</span>
      </div>
    </header>
  )
}
