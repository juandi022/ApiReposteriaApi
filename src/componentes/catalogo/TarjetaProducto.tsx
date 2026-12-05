import { Eye, Pencil, Trash2 } from 'lucide-react'
import { moneda } from '../../Services/catalogoService'
import type { Producto } from '../../interfaces/Producto'
import { BotonAgregarCarrito } from './BotonAgregarCarrito'
import { ImagenProducto } from './ImagenProducto'

interface Props {
  producto: Producto
  esAdmin: boolean
  puedeComprar: boolean
  onVer: (producto: Producto) => void
  onModificar: (producto: Producto) => void
  onInactivar: (producto: Producto) => void
  onAgregarCarrito: (producto: Producto) => void
}

/** Tarjeta de producto dentro de la grilla del catálogo. */
export function TarjetaProducto({
  producto,
  esAdmin,
  puedeComprar,
  onVer,
  onModificar,
  onInactivar,
  onAgregarCarrito,
}: Props) {
  return (
    <article className="product-card">
      <ImagenProducto producto={producto} />
      <div className="product-body">
        <h3>{producto.nombre}</h3>
        <p>{producto.descripcion || 'Sin descripción.'}</p>
        <div className="product-meta">
          <strong>{moneda(producto.precio)}</strong>
          <span className={`stock-pill ${producto.stock > 0 ? 'in-stock' : 'out-stock'}`}>
            {producto.stock > 0 ? `${producto.stock} disponibles` : 'Agotado'}
          </span>
        </div>
        <div className="product-actions">
          <button className="secondary-btn" onClick={() => onVer(producto)}>
            <Eye size={15} /> Ver detalle
          </button>
          {esAdmin && (
            <>
              <button className="icon-btn" title="Modificar" onClick={() => onModificar(producto)}>
                <Pencil size={16} />
              </button>
              <button className="icon-btn" title="Inactivar" onClick={() => onInactivar(producto)}>
                <Trash2 size={16} />
              </button>
            </>
          )}
          {puedeComprar && (
            <BotonAgregarCarrito producto={producto} onClick={() => onAgregarCarrito(producto)} />
          )}
        </div>
      </div>
    </article>
  )
}
