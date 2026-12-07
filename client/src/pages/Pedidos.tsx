import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CreditCard, Eye, Package, PackageCheck, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import LayoutPanel from '../components/LayoutPanel'
import { Alerta } from '../components/Alerta'
import { EncabezadoPagina } from '../components/EncabezadoPagina'
import { EstadoVacio } from '../components/EstadoVacio'
import { TarjetaResumen } from '../components/TarjetaResumen'
import { TarjetaTabla } from '../components/TarjetaTabla'
import { ModalPedidoDetalle } from '../components/pedidos/ModalPedidoDetalle'
import { claseEstado, tituloEstado } from '../components/pedidos/datosPedido'
import { carritoService } from '../services/carritoService'
import { moneda } from '../services/catalogoService'
import { mensajeError, formatearFechaHora } from '../utils/formato'
import type { CarritoAdmin } from '../types/Carrito'
import './GestionUsuarios.css'
import './Pedidos.css'

export default function Pedidos() {
  const { usuario } = useAuth()
  const esAdmin = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)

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
      setError(mensajeError(e))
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
        .includes(texto),
    )
  }, [pedidos, busqueda])

  const pagados = pedidos.filter((fila) => fila.pedido?.estado === 'Pagado')
  const ingresos = pagados.reduce((suma, fila) => suma + fila.total, 0)

  async function eliminar(fila: CarritoAdmin) {
    const nombre = fila.pedido ? `pedido #${fila.pedido.id_pedido}` : `carrito #${fila.id_carrito}`
    const confirmado = window.confirm(
      `¿Cancelar ${nombre}? Queda inactivo en la base de datos (no se borra) y, si la compra descontó stock, se devolverá al inventario.`,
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
      setError(mensajeError(e))
    } finally {
      setEliminando(null)
    }
  }

  if (!esAdmin) {
    return (
      <LayoutPanel titulo="Pedidos">
        <section className="tarjeta ancha">
          <h1>Acceso restringido</h1>
          <p>Esta página solo está disponible para administradores.</p>
          <Link className="boton primario" to="/inicio">Volver al inicio</Link>
        </section>
      </LayoutPanel>
    )
  }

  return (
    <LayoutPanel titulo="Pedidos">
      <EncabezadoPagina
        etiqueta="ADMINISTRACIÓN"
        titulo="Pedidos y carritos"
        descripcion="Consulta las compras, su estado y cancela pedidos devolviendo el stock (queda registro)."
        acciones={
          <button className="primary-btn" onClick={() => void cargar()} disabled={cargando}>
            <RefreshCw size={18} /> Actualizar
          </button>
        }
      />

      <div className="summary-grid">
        <TarjetaResumen icono={ShoppingBag} etiqueta="Carritos y pedidos" valor={pedidos.length} />
        <TarjetaResumen
          icono={PackageCheck}
          etiqueta="Pedidos pagados"
          valor={pagados.length}
          verde
        />
        <TarjetaResumen
          icono={CreditCard}
          etiqueta="Ingresos cobrados"
          valor={moneda(ingresos)}
        />
      </div>

      <TarjetaTabla
        titulo="Listado de pedidos"
        descripcion="Incluye carritos activos y compras confirmadas."
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        placeholderBusqueda="Buscar cliente o pedido..."
        pie={`Mostrando ${filtrados.length} de ${pedidos.length} registros`}
      >
        <Alerta>{error}</Alerta>
        <Alerta tipo="exito">{mensaje}</Alerta>

        {cargando ? (
          <EstadoVacio>Cargando pedidos...</EstadoVacio>
        ) : filtrados.length === 0 ? (
          <EstadoVacio>No se encontraron pedidos.</EstadoVacio>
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
                    <td>{formatearFechaHora(fila.fecha)}</td>
                    <td><span className={claseEstado(fila)}><i />{tituloEstado(fila)}</span></td>
                    <td>{fila.cantidadTotal}</td>
                    <td><strong>{moneda(fila.total)}</strong></td>
                    <td>
                      <div className="row-actions">
                        <button title="Ver detalle" onClick={() => setSeleccionado(fila)}>
                          <Eye size={17} />
                        </button>
                        <button
                          title="Cancelar pedido (queda inactivo)"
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
      </TarjetaTabla>

      {seleccionado && (
        <ModalPedidoDetalle
          pedido={seleccionado}
          eliminando={eliminando === seleccionado.id_carrito}
          onCerrar={() => setSeleccionado(null)}
          onCancelar={(pedido) => void eliminar(pedido)}
        />
      )}
    </LayoutPanel>
  )
}
