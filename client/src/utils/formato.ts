import type { Opcion } from '../types'

/** Convierte cualquier error en un mensaje legible para el usuario. */
export function mensajeError(err: unknown): string {
  return err instanceof Error ? err.message : 'No se pudo completar la solicitud.'
}

/** Convierte un valor desconocido a texto, con un marcador cuando está vacío. */
export function texto(valor: unknown, porDefecto = '—'): string {
  if (valor === undefined || valor === null || valor === '') return porDefecto
  return String(valor)
}

/** Normaliza identificadores: números se conservan, el resto se pasa a string. */
export function aId(valor: unknown): string | number {
  if (typeof valor === 'number') return valor
  return valor === undefined || valor === null ? '' : String(valor)
}

/** Da formato corto de fecha (ej. 5 dic 2026) para tablas y detalles. */
export function formatearFecha(valor: unknown): string {
  if (!valor) return '—'
  const fecha = valor instanceof Date ? valor : new Date(String(valor))
  if (Number.isNaN(fecha.getTime())) return String(valor)
  return new Intl.DateTimeFormat('es-HN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(fecha)
}

/** Da formato completo de fecha y hora (ej. 5 dic 2026 14:30) para movimientos. */
export function formatearFechaHora(valor: unknown): string {
  if (!valor) return '—'
  const fecha = valor instanceof Date ? valor : new Date(String(valor))
  if (Number.isNaN(fecha.getTime())) return String(valor)
  return new Intl.DateTimeFormat('es-HN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(fecha)
}

/** Lista fija de opciones para selects que solo repiten su propio texto. */
export function opcionesDe(...valores: string[]): Opcion[] {
  return valores.map((valor) => ({ valor, etiqueta: valor }))
}

/** Devuelve la etiqueta visible de una opción a partir de su valor crudo. */
export function textoOpcion(opciones: Opcion[] = [], valor: unknown): string {
  if (valor === undefined || valor === null || valor === '') return '—'
  const encontrada = opciones.find((opcion) => String(opcion.valor) === String(valor))
  return encontrada?.etiqueta || String(valor)
}
