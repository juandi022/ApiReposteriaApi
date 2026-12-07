import { Package, Trash2, X } from 'lucide-react'
import { formatearFechaHora } from '../../Utils/formato'
import { moneda, urlImagen } from '../../Services/catalogoService'
import type { CarritoAdmin } from '../../interfaces/Carrito'
import { tituloEstado } from './datosPedido'

interface Props {
  pedido: CarritoAdmin
  /** true mientras se cancela este pedido en particular. */
  eliminando: boolean
  onCerrar: () => void
  onCancelar: (pedido: CarritoAdmin) => void
}

/** Ventana emergente con el resumen y los productos de un pedido o carrito. */
export function ModalPedidoDetalle({ pedido, eliminando, onCerrar, onCancelar }: Props) {
  return (
    <div className="pedidos-overlay" onClick={onCerrar}>
      <div
        className="pedidos-modal"
        role="dialog"
        aria-label="Detalle del pedido"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="pedidos-modal-head">
          <div>
            <span className="eyebrow">PEDIDO</span>
            <h2>#{pedido.pedido?.id_pedido ?? pedido.id_carrito}</h2>
          </div>
          <button className="close-btn" onClick={onCerrar} aria-label="Cerrar">
            <X size={19} />
          </button>
        </header>

        <div className="pedidos-resumen">
          <div><span>Cliente</span><strong>{pedido.username}</strong></div>
          <div><span>Correo</span><strong>{pedido.useremail || '—'}</strong></div>
          <div><span>Estado</span><strong>{tituloEstado(pedido)}</strong></div>
          <div><span>Fecha</span><strong>{formatearFechaHora(pedido.fecha)}</strong></div>
          <div>
            <span>Método de pago</span>
            <strong>{pedido.pedido?.metodo_pago || 'Sin pago'}</strong>
          </div>
          <div><span>Total</span><strong>{moneda(pedido.total)}</strong></div>
        </div>

        <div className="pedidos-items">
          {pedido.items.length === 0 ? (
            <div className="empty-state">Este carrito no tiene productos.</div>
          ) : (
            pedido.items.map((item) => {
              const url = urlImagen(item.producto.imagen)
              return (
                <div className="pedido-line" key={item.detalle.id_detalle_carrito}>
                  <div className="pedido-thumb">
                    {url ? <img src={url} alt={item.producto.nombre} /> : <Package size={20} />}
                  </div>
                  <div className="pedido-line-info">
                    <strong>{item.producto.nombre}</strong>
                    <span>{item.detalle.cantidad} × {moneda(item.detalle.precio_unitario)}</span>
                  </div>
                  <strong>{moneda(Number(item.detalle.precio_unitario) * item.detalle.cantidad)}</strong>
                </div>
              )
            })
          )}
        </div>

        <footer className="pedidos-modal-foot">
          <button className="secondary-btn" onClick={onCerrar}>Cerrar</button>
          <button
            className="primary-btn danger"
            disabled={eliminando}
            onClick={() => onCancelar(pedido)}
          >
            <Trash2 size={16} /> Cancelar pedido
          </button>
        </footer>
      </div>
    </div>
  )
}
