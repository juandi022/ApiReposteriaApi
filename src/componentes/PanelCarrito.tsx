import { useEffect, useState } from 'react'
import { Minus, Package, Plus, ShoppingCart, Trash2, X } from 'lucide-react'
import type {
  DatosConfirmarCompra,
  ItemCarrito,
  MetodoPagoCodigo,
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
  const [metodo, setMetodo] = useState<MetodoPagoCodigo>('simulado')
  const [aprobado, setAprobado] = useState(true)
  const [aviso, setAviso] = useState('')

  // Si el método elegido deja de estar disponible, se vuelve al primero.
  useEffect(() => {
    if (!metodos.some((m) => m.codigo === metodo)) {
      setMetodo(metodos[0]?.codigo ?? 'simulado')
    }
  }, [metodos, metodo])

  // Al agregar productos nuevos se limpia el mensaje de la compra anterior.
  useEffect(() => {
    if (items.length > 0) setAviso('')
  }, [items.length])

  if (!abierto) return null

  const metodoActual = metodos.find((m) => m.codigo === metodo)

  const confirmar = async () => {
    setAviso('')
    try {
      const respuesta = await onConfirmar({
        metodo_pago: metodo,
        aprobado: metodo === 'simulado' ? aprobado : undefined,
      })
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
                    <button className="icon-btn" disabled={ocupado} title="Eliminar del carrito" onClick={() => onEliminar(item)}><Trash2 size={15} /></button>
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
              <label className="pay-select">
                <span>Método de pago</span>
                <select
                  value={metodo}
                  disabled={ocupado}
                  onChange={(e) => setMetodo(e.target.value as MetodoPagoCodigo)}
                >
                  {metodos.map((m) => (
                    <option key={m.codigo} value={m.codigo}>{m.nombre}</option>
                  ))}
                </select>
              </label>

              {metodoActual && <small>{metodoActual.descripcion}</small>}

              {metodo === 'simulado' && (
                <div className="pay-options">
                  <label>
                    <input type="radio" checked={aprobado} disabled={ocupado} onChange={() => setAprobado(true)} />
                    Pago aprobado
                  </label>
                  <label>
                    <input type="radio" checked={!aprobado} disabled={ocupado} onChange={() => setAprobado(false)} />
                    Pago rechazado
                  </label>
                </div>
              )}
            </div>
          )}

          <button
            className="primary-btn"
            disabled={ocupado || items.length === 0}
            onClick={() => void confirmar()}
          >
            {ocupado ? 'Procesando...' : metodo === 'paypal' ? 'Pagar con PayPal' : 'Confirmar compra'}
          </button>

          {metodo === 'simulado' && <small>Pago de prueba: no se cobra dinero real.</small>}
        </footer>
      </aside>
    </div>
  )
}
