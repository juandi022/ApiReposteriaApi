import { Pencil, Trash2 } from 'lucide-react'
import { moneda } from '../../Services/catalogoService'
import type { Producto } from '../../interfaces/Producto'
import { AlertaValidacion } from '../Validacion'
import { BotonAgregarCarrito } from './BotonAgregarCarrito'
import { ImagenProducto } from './ImagenProducto'

interface Props {
  producto: Producto
  esAdmin: boolean
  puedeComprar: boolean
  error?: string
  mensaje?: string
  onCerrar: () => void
  onModificar: (producto: Producto) => void
  onInactivar: (producto: Producto) => void
  onAgregarCarrito: (producto: Producto) => void
}

/** Pantalla de detalle de un producto con sus acciones disponibles por rol. */
export function DetalleProducto({
  producto,
  esAdmin,
  puedeComprar,
  error,
  mensaje,
  onCerrar,
  onModificar,
  onInactivar,
  onAgregarCarrito,
}: Props) {
  return (
    <>
      <AlertaValidacion error={error} aviso={mensaje} />
      <div className="product-detail">
        <ImagenProducto producto={producto} grande />
        <div className="detail-list single">
          <div><span>Nombre</span><strong>{producto.nombre}</strong></div>
          <div><span>Precio</span><strong>{moneda(producto.precio)}</strong></div>
          <div>
            <span>Disponibilidad</span>
            <strong>{producto.stock > 0 ? `${producto.stock} unidades` : 'Agotado'}</strong>
          </div>
          <div>
            <span>Descripción</span>
            <strong>{producto.descripcion || 'Sin descripción.'}</strong>
          </div>
          {esAdmin && (
            <div><span>Código de producto</span><strong>#{producto.id_producto}</strong></div>
          )}
          <div className="form-actions">
            <button className="secondary-btn" onClick={onCerrar}>Cerrar</button>
            {esAdmin && (
              <>
                <button className="primary-btn" onClick={() => onModificar(producto)}>
                  <Pencil size={16} /> Modificar
                </button>
                <button className="delete-btn" onClick={() => onInactivar(producto)}>
                  <Trash2 size={16} /> Inactivar
                </button>
              </>
            )}
            {puedeComprar && (
              <BotonAgregarCarrito producto={producto} onClick={() => onAgregarCarrito(producto)} />
            )}
          </div>
        </div>
      </div>
    </>
  )
}
