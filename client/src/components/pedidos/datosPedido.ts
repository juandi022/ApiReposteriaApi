import type { CarritoAdmin, EstadoCompra } from '../../types/Carrito'

/** Texto legible del estado de un pedido/compra. Fuente única para todas las pantallas. */
export const TEXTO_ESTADO_COMPRA: Record<EstadoCompra, string> = {
  Pagado: 'Pagado',
  Pendiente: 'Pago pendiente',
  Cancelado: 'Cancelado',
}

/** Pastilla según estado: pagados/cancelados destacan, el resto es neutro. */
export const claseEstadoCompra = (estado: EstadoCompra): string => {
  if (estado === 'Pagado') return 'state-pill is-active'
  if (estado === 'Cancelado') return 'state-pill is-inactive'
  return 'role-pill'
}

/** Método de pago legible. `sinPago` permite el texto propio de cada pantalla. */
export const textoMetodoPago = (metodo: string | null, sinPago = '—'): string =>
  metodo ? (metodo.toLowerCase() === 'paypal' ? 'PayPal' : metodo) : sinPago

/** Estado visible de una fila: pedido confirmado o carrito en proceso. */
export const tituloEstado = (fila: CarritoAdmin): string =>
  fila.pedido ? TEXTO_ESTADO_COMPRA[fila.pedido.estado] : (fila.estado === 'Activo' ? 'En carrito' : 'Finalizado')

/** Clase de la pastilla para una fila de pedidos y carritos. */
export const claseEstado = (fila: CarritoAdmin): string =>
  fila.pedido ? claseEstadoCompra(fila.pedido.estado) : 'role-pill'
