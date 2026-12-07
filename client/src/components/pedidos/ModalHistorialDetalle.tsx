import { Package, X } from 'lucide-react'
import { formatearFechaHora } from '../../utils/formato'
import { moneda, urlImagen } from '../../services/catalogoService'
import { TEXTO_ESTADO_COMPRA, textoMetodoPago } from './datosPedido'
import type { CompraHistorial } from '../../types/Carrito'

interface Props {
  compra: CompraHistorial
  onCerrar: () => void
}

/**
 * Detalle de una compra del historial: cliente, estado de pago y productos.
 * Es de solo lectura; la gestión (cancelar, devolver stock) vive en Pedidos.
 */
export function ModalHistorialDetalle({ compra, onCerrar }: Props) {
  return (
    <div className="pedidos-overlay" onClick={onCerrar}>
      <div
        className="pedidos-modal"
        role="dialog"
        aria-label={`Detalle de la compra ${compra.id_pedido}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="pedidos-modal-head">
          <div>
            <span className="eyebrow">COMPRA</span>
            <h2>#{compra.id_pedido}</h2>
          </div>
          <button className="close-btn" onClick={onCerrar} aria-label="Cerrar">
            <X size={19} />
          </button>
        </header>

        <div className="pedidos-resumen">
          <div><span>Cliente</span><strong>{compra.username}</strong></div>
          <div><span>Correo</span><strong>{compra.useremail || '—'}</strong></div>
          <div><span>Estado</span><strong>{TEXTO_ESTADO_COMPRA[compra.estado]}</strong></div>
          <div><span>Fecha</span><strong>{formatearFechaHora(compra.fecha)}</strong></div>
          <div><span>Método de pago</span><strong>{textoMetodoPago(compra.metodo_pago, 'Sin pago')}</strong></div>
          <div><span>Referencia</span><strong>{compra.referencia_pago || '—'}</strong></div>
          <div><span>Estado del pago</span><strong>{compra.pago?.estado ?? '—'}</strong></div>
          <div><span>Stock descontado</span><strong>{compra.stock_descontado ? 'Sí' : 'No'}</strong></div>
        </div>

        <div className="pedidos-items">
          {compra.items.length === 0 ? (
            <div className="empty-state">Esta compra no quedó con productos registrados.</div>
          ) : (
            compra.items.map((item) => {
              const url = urlImagen(item.imagen)
              return (
                <div className="pedido-line" key={`${compra.id_pedido}-${item.id_producto}`}>
                  <div className="pedido-thumb">
                    {url ? <img src={url} alt={item.nombre} /> : <Package size={20} />}
                  </div>
                  <div className="pedido-line-info">
                    <strong>{item.nombre}</strong>
                    <span>{item.cantidad} × {moneda(item.precio_unitario)}</span>
                  </div>
                  <strong>{moneda(item.subtotal)}</strong>
                </div>
              )
            })
          )}

          <div className="cart-total" style={{ padding: '16px 0 2px', marginTop: 8, borderTop: '1px solid #e6e6e6' }}>
            <span>Total de la compra</span>
            <strong>{moneda(Number(compra.total))}</strong>
          </div>
        </div>

        <footer className="pedidos-modal-foot">
          <button className="secondary-btn" onClick={onCerrar}>Cerrar</button>
        </footer>
      </div>
    </div>
  )
}
