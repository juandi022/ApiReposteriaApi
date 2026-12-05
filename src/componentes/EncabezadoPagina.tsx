import type { ReactNode } from 'react'

interface EncabezadoPaginaProps {
  /** Texto pequeño sobre el título (p. ej. "ADMINISTRACIÓN" o "TIENDA"). */
  etiqueta?: string
  titulo: string
  descripcion?: string
  /** Acciones alineadas a la derecha (botones "Agregar", "Actualizar", etc.). */
  acciones?: ReactNode
}

/** Encabezado estándar de página: etiqueta, título, descripción y acciones. */
export function EncabezadoPagina({
  etiqueta,
  titulo,
  descripcion,
  acciones,
}: EncabezadoPaginaProps) {
  return (
    <div className="page-heading">
      <div>
        {etiqueta && <span className="eyebrow">{etiqueta}</span>}
        <h1>{titulo}</h1>
        {descripcion && <p>{descripcion}</p>}
      </div>
      {acciones}
    </div>
  )
}
