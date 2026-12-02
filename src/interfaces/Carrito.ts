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

// GET /api/carrito/:usercod
export interface RespuestaCarrito {
  carrito: Carrito
  productos: ItemCarrito[]
}