import { useCallback, useEffect, useState } from 'react'
import { History, Package, RefreshCw, X } from 'lucide-react'
import { carritoService } from '../Services/carritoService'
import { moneda, urlImagen } from '../Services/catalogoService'
import { AlertaValidacion } from './Validacion'
import type { CompraCliente } from '../interfaces/Carrito'
import '../paginas/Catalogo.css'
import '../paginas/Pedidos.css'

interface Props {
  abierto: boolean
  onCerrar: () => void
  /** Cambia tras pagar para que el historial se vuelva a leer del servidor. */
  refresco?: number
}

const claseEstado = (estado: CompraCliente['estado']): string => {
  if (estado === 'Pagado') return 'state-pill is-active'
  if (estado === 'Cancelado') return 'state-pill is-inactive'
  return 'role-pill'
}

const textoEstado: Record<CompraCliente['estado'], string> = {
  Pagado: 'Pagado',
  Pendiente: 'Pago pendiente',
  Cancelado: 'Cancelado',
}

const fechaTexto = (valor: string | null): string => {
  if (!valor) return '—'
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime())
    ? valor
    : fecha.toLocaleString('es-HN', { dateStyle: 'medium', timeStyle: 'short' })
}

/**
 * Historial de compras del cliente. Se lee siempre del servidor (MySQL),
 * por lo que persiste aunque se recargue la página.
 */
export default function PanelMisCompras({ abierto, onCerrar, refresco = 0 }: Props) {
  const [compras, setCompras] = useState<CompraCliente[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const data = await carritoService.misCompras()
      setCompras(data.compras)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar tu historial de compras.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    if (abierto) void cargar()
  }, [abierto, cargar, refresco])

  if (!abierto) return null

  return (
    <div className="pedidos-overlay" onClick={onCerrar}>
      <div
        className="pedidos-modal"
        role="dialog"
        aria-label="Mis compras"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="pedidos-modal-head">
          <div>
            <span className="eyebrow">TU HISTORIAL</span>
            <h2>Mis compras</h2>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="icon-btn" onClick={() => void cargar()} title="Actualizar" aria-label="Actualizar historial">
              <RefreshCw size={16} />
            </button>
            <button className="close-btn" onClick={onCerrar} aria-label="Cerrar"><X size={19} /></button>
          </div>
        </header>

        <div style={{ padding: '12px 22px 0' }}>
          <AlertaValidacion error={error} />
        </div>

        <div className="pedidos-items">
          {cargando ? (
            <div className="empty-state">Cargando tus compras...</div>
          ) : compras.length === 0 ? (
            <div className="empty-state">
              <History size={22} style={{ display: 'block', margin: '0 auto 8px' }} />
              Aún no tienes compras registradas.
            </div>
          ) : (
            compras.map((compra) => (
              <article key={compra.id_pedido} style={{ marginBottom: 18 }}>
                <div className="pedidos-resumen" style={{ padding: '12px 0', borderLeft: 'none', borderRight: 'none' }}>
                  <div><span>Pedido</span><strong>#{compra.id_pedido}</strong></div>
                  <div><span>Fecha</span><strong>{fechaTexto(compra.fecha)}</strong></div>
                  <div><span>Estado</span><strong><span className={claseEstado(compra.estado)}><i />{textoEstado[compra.estado]}</span></strong></div>
                  <div><span>Método de pago</span><strong>{compra.metodo_pago === 'paypal' ? 'PayPal' : (compra.metodo_pago ?? '—')}</strong></div>
                </div>

                {compra.items.length === 0 ? (
                  <div className="empty-state">Este pedido no quedó con productos registrados.</div>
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

                <div className="cart-total" style={{ padding: '10px 0 0' }}>
                  <span>Total del pedido</span>
                  <strong>{moneda(Number(compra.total))}</strong>
                </div>
              </article>
            ))
          )}
        </div>

        <footer className="pedidos-modal-foot">
          <button className="secondary-btn" onClick={onCerrar}>Cerrar</button>
        </footer>
      </div>
    </div>
  )
}
