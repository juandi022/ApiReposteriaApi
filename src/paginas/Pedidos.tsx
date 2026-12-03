import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CreditCard,
  Eye,
  Package,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { carritoService } from '../Services/carritoService'
import { moneda, urlImagen } from '../Services/catalogoService'
import type { CarritoAdmin } from '../interfaces/Carrito'
import './GestionUsuarios.css'
import './Pedidos.css'

const textoError = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado.')

const fechaTexto = (valor: string | null) =>
  valor
    ? new Date(valor).toLocaleString('es-HN', { dateStyle: 'medium', timeStyle: 'short' })
    : '—'

const tituloEstado = (fila: CarritoAdmin) =>
  fila.pedido?.estado ?? (fila.estado === 'Activo' ? 'En carrito' : 'Finalizado')

const claseEstado = (fila: CarritoAdmin) => {
  const estado = fila.pedido?.estado
  if (estado === 'Pagado') return 'state-pill is-active'
  if (estado === 'Cancelado') return 'state-pill is-inactive'
  return 'role-pill'
}

export default function Pedidos() {
  const { usuario } = useAuth()
  const esAdmin = (usuario?.roles ?? []).some((rol) => rol.toUpperCase() === 'ADM')

  const [pedidos, setPedidos] = useState<CarritoAdmin[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [seleccionado, setSeleccionado] = useState<CarritoAdmin | null>(null)
  const [cargando, setCargando] = useState(true)
  const [eliminando, setEliminando] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  const cargar = useCallback(async () => {
    if (!esAdmin) { setCargando(false); return }
    setCargando(true)
    setError('')
    try {
      const data = await carritoService.listarPedidos()
      setPedidos(data.pedidos)
    } catch (e) {
      setError(textoError(e))
    } finally {
      setCargando(false)
    }
  }, [esAdmin])

  useEffect(() => { void cargar() }, [cargar])

  const filtrados = useMemo(() => {
    const texto = busqueda.toLowerCase()
    return pedidos.filter((fila) =>
      `${fila.username} ${fila.useremail} ${fila.estado} ${fila.pedido?.id_pedido ?? ''}`
        .toLowerCase()
        .includes(texto)
    )
  }, [pedidos, busqueda])

  const pagados = pedidos.filter((fila) => fila.pedido?.estado === 'Pagado')
  const ingresos = pagados.reduce((suma, fila) => suma + fila.total, 0)

  async function eliminar(fila: CarritoAdmin) {
    const nombre = fila.pedido ? `pedido #${fila.pedido.id_pedido}` : `carrito #${fila.id_carrito}`
    const confirmado = window.confirm(
      `¿Eliminar ${nombre}? Si la compra descontó stock, se devolverá al inventario.`
    )
    if (!confirmado) return

    setEliminando(fila.id_carrito)
    setError('')
    setMensaje('')
    try {
      const respuesta = await carritoService.eliminarPedido(fila.id_carrito)
      setMensaje(respuesta.mensaje)
      if (seleccionado?.id_carrito === fila.id_carrito) setSeleccionado(null)
      await cargar()
    } catch (e) {
      setError(textoError(e))
    } finally {
      setEliminando(null)
    }
  }

  if (!esAdmin) {
    return (
      <main className="layout app-layout">
        <section className="tarjeta ancha">
          <h1>Acceso restringido</h1>
          <p>Esta página solo está disponible para administradores.</p>
          <Link className="boton primario" to="/inicio">Volver al inicio</Link>
        </section>
      </main>
    )
  }

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><ShoppingBag size={23} /></div>
          <div><strong>Repostería</strong><span>Panel administrativo</span></div>
        </div>
        <div className="side-label">MENÚ PRINCIPAL</div>
        <Link className="nav-item active" to="/pedidos"><ShoppingBag size={18} /> Pedidos y carritos</Link>
        <Link className="nav-item" to="/usuarios">Gestión de usuarios</Link>
        <Link className="nav-item" to="/catalogo">Catálogo</Link>
        <div className="sidebar-bottom">
          <div className="avatar">A</div>
          <div><strong>Administrador</strong><span>Gestión del sistema</span></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><span className="breadcrumb">Administración /</span> <strong>Pedidos</strong></div>
          <span className="top-status"><span /> Sistema de gestión</span>
        </header>

        <section className="page-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">ADMINISTRACIÓN</span>
              <h1>Pedidos y carritos</h1>
              <p>Consulta las compras, su estado y elimina pedidos devolviendo el stock.</p>
            </div>
            <button className="primary-btn" onClick={() => void cargar()} disabled={cargando}>
              <RefreshCw size={18} /> Actualizar
            </button>
          </div>

          <div className="summary-grid">
            <div className="summary-card">
              <div className="summary-icon"><ShoppingBag size={20} /></div>
              <div><span>Carritos y pedidos</span><strong>{pedidos.length}</strong></div>
            </div>
            <div className="summary-card">
              <div className="summary-icon green"><PackageCheck size={20} /></div>
              <div><span>Pedidos pagados</span><strong>{pagados.length}</strong></div>
            </div>
            <div className="summary-card">
              <div className="summary-icon"><CreditCard size={20} /></div>
              <div><span>Ingresos cobrados</span><strong>{moneda(ingresos)}</strong></div>
            </div>
          </div>

          {error && <div className="alert error">{error}</div>}
          {mensaje && <div className="alert success">{mensaje}</div>}

          <div className="table-card">
            <div className="table-toolbar">
              <div>
                <h2>Listado de pedidos</h2>
                <p>Incluye carritos activos y compras confirmadas.</p>
              </div>
              <div className="toolbar-actions">
                <label className="search-box">
                  <Search size={17} />
                  <input
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar cliente o pedido..."
                  />
                </label>
              </div>
            </div>

            {cargando ? (
              <div className="empty-state">Cargando pedidos...</div>
            ) : filtrados.length === 0 ? (
              <div className="empty-state">No se encontraron pedidos.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>PEDIDO</th>
                      <th>CLIENTE</th>
                      <th>FECHA</th>
                      <th>ESTADO</th>
                      <th>PRODUCTOS</th>
                      <th>TOTAL</th>
                      <th className="actions-heading">ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtrados.map((fila) => (
                      <tr key={fila.id_carrito}>
                        <td><strong>#{fila.pedido?.id_pedido ?? fila.id_carrito}</strong></td>
                        <td>
                          <div className="user-cell">
                            <div className="user-avatar"><Package size={18} /></div>
                            <div>
                              <strong>{fila.username}</strong>
                              <span>{fila.useremail}</span>
                            </div>
                          </div>
                        </td>
                        <td>{fechaTexto(fila.fecha)}</td>
                        <td><span className={claseEstado(fila)}><i />{tituloEstado(fila)}</span></td>
                        <td>{fila.cantidadTotal}</td>
                        <td><strong>{moneda(fila.total)}</strong></td>
                        <td>
                          <div className="row-actions">
                            <button title="Ver detalle" onClick={() => setSeleccionado(fila)}>
                              <Eye size={17} />
                            </button>
                            <button
                              title="Eliminar pedido"
                              className="danger-icon"
                              disabled={eliminando === fila.id_carrito}
                              onClick={() => void eliminar(fila)}
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="table-footer">Mostrando {filtrados.length} de {pedidos.length} registros</div>
          </div>
        </section>
      </main>

      {seleccionado && (
        <div className="pedidos-overlay" onClick={() => setSeleccionado(null)}>
          <div className="pedidos-modal" role="dialog" aria-label="Detalle del pedido" onClick={(e) => e.stopPropagation()}>
            <header className="pedidos-modal-head">
              <div>
                <span className="eyebrow">PEDIDO</span>
                <h2>#{seleccionado.pedido?.id_pedido ?? seleccionado.id_carrito}</h2>
              </div>
              <button className="close-btn" onClick={() => setSeleccionado(null)} aria-label="Cerrar">
                <X size={19} />
              </button>
            </header>

            <div className="pedidos-resumen">
              <div><span>Cliente</span><strong>{seleccionado.username}</strong></div>
              <div><span>Correo</span><strong>{seleccionado.useremail || '—'}</strong></div>
              <div><span>Estado</span><strong>{tituloEstado(seleccionado)}</strong></div>
              <div><span>Fecha</span><strong>{fechaTexto(seleccionado.fecha)}</strong></div>
              <div><span>Método de pago</span><strong>{seleccionado.pedido?.metodo_pago || 'Sin pago'}</strong></div>
              <div><span>Total</span><strong>{moneda(seleccionado.total)}</strong></div>
            </div>

            <div className="pedidos-items">
              {seleccionado.items.length === 0 ? (
                <div className="empty-state">Este carrito no tiene productos.</div>
              ) : (
                seleccionado.items.map((item) => {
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
              <button className="secondary-btn" onClick={() => setSeleccionado(null)}>Cerrar</button>
              <button
                className="primary-btn danger"
                disabled={eliminando === seleccionado.id_carrito}
                onClick={() => void eliminar(seleccionado)}
              >
                <Trash2 size={16} /> Eliminar pedido
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  )
}
