import type { Producto } from './Producto'

/** Estado de un pedido/compra confirmada. Fuente única para toda la app. */
export type EstadoCompra = 'Pendiente' | 'Pagado' | 'Cancelado'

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
  estado: 'Activo' | 'Inactivo' // soft-delete: nunca se borra la fila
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

// Único método de pago habilitado: PayPal real (sandbox/live).
// El resultado aprobado/rechazado lo decide la pasarela, no el usuario.
export type MetodoPagoCodigo = 'paypal'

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
}

export interface PedidoConfirmado {
  id_pedido: number
  total: string
  estado: EstadoCompra
}

export interface RespuestaConfirmarCompra {
  mensaje: string
  pedido: PedidoConfirmado
  requiereAprobacion?: boolean
  aprobacionUrl?: string
}

export interface PedidoAdmin {
  id_pedido: number
  estado: EstadoCompra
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

/* Historial de compras del cliente: GET /api/carrito/mis-compras */

export interface ItemCompraCliente {
  id_producto: number
  nombre: string
  imagen: string | null
  cantidad: number
  precio_unitario: string
  subtotal: string
}

export interface CompraCliente {
  id_pedido: number
  id_carrito: number
  fecha: string
  estado: EstadoCompra
  total: string
  moneda: string
  metodo_pago: string | null
  referencia_pago: string | null
  items: ItemCompraCliente[]
}

export interface RespuestaMisCompras {
  compras: CompraCliente[]
}

/* Historial de compras del administrador: GET /api/carrito/historial-compras */

export interface ItemHistorialCompra {
  id_producto: number
  nombre: string
  imagen: string | null
  cantidad: number
  precio_unitario: string
  subtotal: string
}

export interface PagoHistorial {
  proveedor: string
  estado: string
  referencia_externa: string
  monto: string
  moneda: string
}

export interface CompraHistorial {
  id_pedido: number
  id_carrito: number
  usercod: number
  username: string
  useremail: string
  fecha: string
  estado: EstadoCompra
  total: string
  moneda: string
  metodo_pago: string | null
  referencia_pago: string | null
  stock_descontado: boolean
  cantidadTotal: number
  pago: PagoHistorial | null
  items: ItemHistorialCompra[]
}

export interface RespuestaHistorialCompras {
  compras: CompraHistorial[]
}
