import type { ReactNode } from 'react'

interface AlertaProps {
  /** Mensaje a mostrar; si está vacío la alerta no se renderiza. */
  children?: ReactNode
  tipo?: 'error' | 'exito'
}

/** Franja de aviso simple usada sobre tablas y formularios (no reemplaza a AlertaValidacion). */
export function Alerta({ children, tipo = 'error' }: AlertaProps) {
  if (!children) return null
  return <div className={`alert ${tipo === 'exito' ? 'success' : 'error'}`}>{children}</div>
}
