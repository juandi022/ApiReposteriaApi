import type { CarritoAdmin } from '../../interfaces/Carrito'

/** Estado visible de una fila: pedido confirmado o carrito en proceso. */
export const tituloEstado = (fila: CarritoAdmin): string =>
  fila.pedido?.estado ?? (fila.estado === 'Activo' ? 'En carrito' : 'Finalizado')

/** Clase de la pastilla según estado; los pagados/cancelados destacan, el resto es neutro. */
export const claseEstado = (fila: CarritoAdmin): string => {
  const estado = fila.pedido?.estado
  if (estado === 'Pagado') return 'state-pill is-active'
  if (estado === 'Cancelado') return 'state-pill is-inactive'
  return 'role-pill'
}
