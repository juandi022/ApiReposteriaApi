import { useEffect, useState } from 'react'
import { CreditCard, Minus, Package, Plus, ShoppingCart, Trash2, X } from 'lucide-react'
import type {
  DatosConfirmarCompra,
  ItemCarrito,
  MetodoPagoDisponible,
} from '../interfaces/Carrito'
import { moneda, urlImagen } from '../Services/catalogoService'
import '../paginas/Catalogo.css'

interface Props {
  abierto: boolean
  items: ItemCarrito[]
  metodos: MetodoPagoDisponible[]
  cantidadTotal: number
  total: number
  cargando: boolean
  ocupado: boolean
  error: string
  onCerrar: () => void
  onMas: (item: ItemCarrito) => void
  onMenos: (item: ItemCarrito) => void
  onEliminar: (item: ItemCarrito) => void
  onConfirmar: (datos: DatosConfirmarCompra) => Promise<string | null>
}

export default function PanelCarrito({
  abierto, items, metodos, cantidadTotal, total, cargando, ocupado, error,
  onCerrar, onMas, onMenos, onEliminar, onConfirmar,
}: Props) {
  const [aviso, setAviso] = useState('')

  // Al agregar productos nuevos se limpia el mensaje de la compra anterior.
  useEffect(() => {
    if (items.length > 0) setAviso('')
  }, [items.length])

  if (!abierto) return null

  // Único método de pago: PayPal real (su descripción viene del backend).
  const paypal = metodos.find((m) => m.codigo === 'paypal')

  const confirmar = async () => {
    setAviso('')
    try {
      const respuesta = await onConfirmar({ metodo_pago: 'paypal' })
      if (respuesta) setAviso(respuesta)
    } catch {
      // El mensaje de error se muestra con la prop `error`.
    }
  }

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
        {aviso && <div className="alert success">{aviso}</div>}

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
                    <button className="icon-btn" disabled={ocupado} title="Quitar del carrito (queda inactivo)" onClick={() => onEliminar(item)}><Trash2 size={15} /></button>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <footer className="cart-foot">
          <div className="cart-total"><span>Total</span><strong>{moneda(total)}</strong></div>

          {items.length > 0 && (
            <div className="cart-pay">
              <div className="pay-method">
                <span className="pay-method-icon"><CreditCard size={18} /></span>
                <div>
                  <b>{paypal?.nombre ?? 'PayPal'}</b>
                  <small>{paypal?.descripcion ?? 'Pago seguro procesado por PayPal (cobro en USD).'}</small>
                </div>
              </div>
            </div>
          )}

          <button
            className="primary-btn"
            disabled={ocupado || items.length === 0}
            onClick={() => void confirmar()}
          >
            {ocupado ? 'Procesando...' : 'Pagar con PayPal'}
          </button>
        </footer>
      </aside>
    </div>
  )
}
