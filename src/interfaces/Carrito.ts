import type { Producto } from './Producto'

export interface Carrito {
  id_carrito: number
  usercod: number
  estado: 'Activo' | 'Finalizado'
}

export interface DetalleCarrito {
  id_detalle_carrito: number
  id_carrito: number
  id_producto: number
  cantidad: number
  precio_unitario: string // DECIMAL llega como string
}

// Cada fila del carrito: el detalle + el producto completo (para nombre, imagen, stock)
export interface ItemCarrito {
  detalle: DetalleCarrito
  producto: Producto
}

// GET /api/carrito/mio
export interface RespuestaCarrito {
  carrito: Carrito
  productos: ItemCarrito[]
  total?: number
  cantidadTotal?: number
}

export type MetodoPagoCodigo = 'simulado' | 'paypal'

export interface MetodoPagoDisponible {
  codigo: MetodoPagoCodigo
  nombre: string
  descripcion: string
}

export interface RespuestaMetodosPago {
  metodos: MetodoPagoDisponible[]
}

export interface DatosConfirmarCompra {
  metodo_pago: MetodoPagoCodigo
  /** Solo aplica al pago simulado. true = aprobado, false = rechazado. */
  aprobado?: boolean
}

export interface PedidoConfirmado {
  id_pedido: number
  total: string
  estado: 'Pendiente' | 'Pagado' | 'Cancelado'
}

export interface RespuestaConfirmarCompra {
  mensaje: string
  pedido: PedidoConfirmado
  requiereAprobacion?: boolean
  aprobacionUrl?: string
}

export interface PedidoAdmin {
  id_pedido: number
  estado: 'Pendiente' | 'Pagado' | 'Cancelado'
  metodo_pago: string | null
  referencia_pago: string | null
  stock_descontado: boolean
  fecha: string | null
}

export interface PagoAdmin {
  proveedor: string
  referencia_externa: string
  estado: string
  monto: string
  moneda: string
}

// Fila de GET /api/carrito (administrador)
export interface CarritoAdmin {
  id_carrito: number
  usercod: number
  username: string
  useremail: string
  estado: 'Activo' | 'Finalizado'
  fecha: string | null
  total: number
  cantidadTotal: number
  items: ItemCarrito[]
  pedido: PedidoAdmin | null
  pago: PagoAdmin | null
}

export interface RespuestaPedidosAdmin {
  pedidos: CarritoAdmin[]
}
