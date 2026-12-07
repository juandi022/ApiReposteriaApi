import type { ReactNode } from 'react'

/** Bloque centrado para estados "cargando" o "sin resultados" en tablas y grillas. */
export function EstadoVacio({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>
}
