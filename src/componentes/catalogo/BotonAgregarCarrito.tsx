import { ShoppingCart } from 'lucide-react'
import type { Producto } from '../../interfaces/Producto'

interface Props {
  producto: Producto
  onClick: () => void
}

/** Botón "Agregar al carrito"; se deshabilita cuando el producto está agotado. */
export function BotonAgregarCarrito({ producto, onClick }: Props) {
  const agotado = producto.stock <= 0
  return (
    <button className="primary-btn" disabled={agotado} onClick={onClick}>
      <ShoppingCart size={16} /> {agotado ? 'Sin stock' : 'Agregar al carrito'}
    </button>
  )
}
