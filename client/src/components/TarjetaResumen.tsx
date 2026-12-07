import type { ComponentType, ReactNode } from 'react'

interface TarjetaResumenProps {
  icono: ComponentType<{ size?: number | string }>
  etiqueta: string
  valor: ReactNode
  /** Variante verde, usada para métricas "positivas" (activos, pagados). */
  verde?: boolean
}

/** Tarjeta de métrica rápida usada en las filas de resumen de cada módulo. */
export function TarjetaResumen({ icono: Icono, etiqueta, valor, verde = false }: TarjetaResumenProps) {
  return (
    <div className="summary-card">
      <div className={verde ? 'summary-icon green' : 'summary-icon'}>
        <Icono size={20} />
      </div>
      <div>
        <span>{etiqueta}</span>
        <strong>{valor}</strong>
      </div>
    </div>
  )
}
