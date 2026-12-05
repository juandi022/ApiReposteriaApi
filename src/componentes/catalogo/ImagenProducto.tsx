import { Package } from 'lucide-react'
import { urlImagen } from '../../Services/catalogoService'
import type { Producto } from '../../interfaces/Producto'

interface Props {
  producto: Producto
  /** Versión grande usada en la pantalla de detalle. */
  grande?: boolean
}

/** Miniatura del producto; muestra un ícono de paquete cuando no tiene imagen. */
export function ImagenProducto({ producto, grande = false }: Props) {
  const url = urlImagen(producto.imagen)
  return (
    <div className={`product-thumb ${grande ? 'is-large' : ''}`}>
      {url ? (
        <img src={url} alt={producto.nombre} loading="lazy" />
      ) : (
        <Package size={grande ? 54 : 34} />
      )}
    </div>
  )
}
