// Refleja el modelo Sequelize `Producto` del backend.
// OJO: `precio` llega como string porque es DECIMAL(12,2).
export interface Producto {
  id_producto: number
  nombre: string
  descripcion: string | null
  precio: string
  stock: number
  imagen: string | null // nombre del archivo, no la URL completa
  estado: boolean
}

// Body de POST /api/catalogo/guardar
export interface ProductoNuevo {
  nombre: string
  descripcion?: string
  precio: number
  stock?: number
}

// Body de PUT /api/catalogo/actualizar?id=
export interface ProductoActualizado {
  nombre?: string
  descripcion?: string | null
  precio?: number
  stock?: number
  estado?: boolean
}

// Respuesta de PUT /api/catalogo/imagen?id=
export interface RespuestaImagen {
  message: string
  producto: Producto
  url: string
}