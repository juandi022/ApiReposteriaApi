import { RefreshCw, Search } from 'lucide-react'
import type { ReactNode } from 'react'

interface TarjetaTablaProps {
  titulo: string
  descripcion?: string
  /** Si se pasa, se muestra el cuadro de búsqueda controlado por el padre. */
  busqueda?: string
  onBusqueda?: (valor: string) => void
  placeholderBusqueda?: string
  /** Si se pasa, se muestra el botón de actualizar. */
  onActualizar?: () => void
  /** Contenido entre la barra de herramientas y el pie (tabla, alertas, grillas). */
  children: ReactNode
  /** Línea inferior del estilo "Mostrando X de Y". */
  pie?: ReactNode
}

/**
 * Contenedor estándar de listados: barra de herramientas con título,
 * búsqueda y refresco, cuerpo libre y pie de conteo.
 */
export function TarjetaTabla({
  titulo,
  descripcion,
  busqueda,
  onBusqueda,
  placeholderBusqueda = 'Buscar...',
  onActualizar,
  children,
  pie,
}: TarjetaTablaProps) {
  return (
    <div className="table-card">
      <div className="table-toolbar">
        <div>
          <h2>{titulo}</h2>
          {descripcion && <p>{descripcion}</p>}
        </div>
        <div className="toolbar-actions">
          {onBusqueda && (
            <label className="search-box">
              <Search size={17} />
              <input
                value={busqueda ?? ''}
                onChange={(e) => onBusqueda(e.target.value)}
                placeholder={placeholderBusqueda}
              />
            </label>
          )}
          {onActualizar && (
            <button className="icon-btn" title="Actualizar" onClick={onActualizar}>
              <RefreshCw size={17} />
            </button>
          )}
        </div>
      </div>
      {children}
      {pie && <div className="table-footer">{pie}</div>}
    </div>
  )
}
