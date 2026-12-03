import { Minus, Package, Plus, ShoppingCart, Trash2, X } from 'lucide-react'
import type { ItemCarrito } from '../interfaces/Carrito'
import { moneda, urlImagen } from '../Services/catalogoService'
import '../paginas/Catalogo.css'

interface Props {
  abierto: boolean
  items: ItemCarrito[]
  cantidadTotal: number
  total: number
  cargando: boolean
  ocupado: boolean
  error: string
  onCerrar: () => void
  onMas: (item: ItemCarrito) => void
  onMenos: (item: ItemCarrito) => void
  onEliminar: (item: ItemCarrito) => void
}

export default function PanelCarrito({
  abierto, items, cantidadTotal, total, cargando, ocupado, error, onCerrar, onMas, onMenos, onEliminar,
}: Props) {
  if (!abierto) return null

  return (
    <div className="cart-overlay" onClick={onCerrar}>
      <aside className="cart-panel" role="dialog" aria-label="Carrito de compras" onClick={(e) => e.stopPropagation()}>
        <header className="cart-head">
          <div className="form-title-icon"><ShoppingCart /></div>
          <div>
            <h2>Mi carrito</h2>
            <p>{cantidadTotal} {cantidadTotal === 1 ? 'producto' : 'productos'}</p>
          </div>
          <button className="close-btn" onClick={onCerrar} aria-label="Cerrar carrito"><X size={19} /></button>
        </header>

        {error && <div className="alert error">{error}</div>}

        <div className="cart-list">
          {cargando ? (
            <div className="empty-state">Cargando carrito...</div>
          ) : items.length === 0 ? (
            <div className="empty-state">Tu carrito está vacío.</div>
          ) : (
            items.map((item) => {
              const { detalle, producto } = item
              const url = urlImagen(producto.imagen)
              const sinMasStock = detalle.cantidad >= producto.stock
              return (
                <div className="cart-item" key={detalle.id_detalle_carrito}>
                  <div className="cart-thumb">
                    {url ? <img src={url} alt={producto.nombre} /> : <Package size={22} />}
                  </div>
                  <div className="cart-info">
                    <strong>{producto.nombre}</strong>
                    <span>{moneda(detalle.precio_unitario)} c/u</span>
                    <div className="qty">
                      <button className="icon-btn" disabled={ocupado} onClick={() => onMenos(item)} aria-label="Quitar una unidad"><Minus size={14} /></button>
                      <b>{detalle.cantidad}</b>
                      <button
                        className="icon-btn"
                        disabled={ocupado || sinMasStock}
                        title={sinMasStock ? 'No hay más stock disponible' : 'Agregar una unidad'}
                        onClick={() => onMas(item)}
                        aria-label="Agregar una unidad"
                      ><Plus size={14} /></button>
                    </div>
                  </div>
                  <div className="cart-side">
                    <strong>{moneda(Number(detalle.precio_unitario) * detalle.cantidad)}</strong>
                    <button className="icon-btn" disabled={ocupado} title="Eliminar del carrito" onClick={() => onEliminar(item)}><Trash2 size={15} /></button>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <footer className="cart-foot">
          <div className="cart-total"><span>Total</span><strong>{moneda(total)}</strong></div>
          {/* Aún no existe endpoint de confirmación de compra en el backend */}
          <button className="primary-btn" disabled>Confirmar compra</button>
          <small>La confirmación de compra aún no está disponible.</small>
        </footer>
      </aside>
    </div>
  )
}