import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, CreditCard, Eye, RefreshCw, ShoppingBag, Users } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import LayoutPanel from '../components/LayoutPanel'
import { Alerta } from '../components/Alerta'
import { EncabezadoPagina } from '../components/EncabezadoPagina'
import { EstadoVacio } from '../components/EstadoVacio'
import { TarjetaResumen } from '../components/TarjetaResumen'
import { TarjetaTabla } from '../components/TarjetaTabla'
import { ModalHistorialDetalle } from '../components/pedidos/ModalHistorialDetalle'
import { TEXTO_ESTADO_COMPRA, claseEstadoCompra, textoMetodoPago } from '../components/pedidos/datosPedido'
import { carritoService } from '../services/carritoService'
import { moneda } from '../services/catalogoService'
import { mensajeError, formatearFechaHora } from '../utils/formato'
import type { CompraHistorial, EstadoCompra } from '../types/Carrito'
import './GestionUsuarios.css'
import './Pedidos.css'
import './HistorialCompras.css'

type FiltroEstado = 'Todos' | EstadoCompra

const FILTROS_ESTADO: FiltroEstado[] = ['Todos', 'Pagado', 'Pendiente', 'Cancelado']

/**
 * Historial de compras (solo administrador): todas las compras confirmadas por
 * los clientes, con estado de pago y detalle. Es de consulta; la gestión de
 * pedidos y stock sigue en la pantalla de Pedidos.
 */
export default function HistorialCompras() {
  const { usuario } = useAuth()
  const esAdmin = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)

  const [compras, setCompras] = useState<CompraHistorial[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<FiltroEstado>('Todos')
  const [seleccionado, setSeleccionado] = useState<CompraHistorial | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    if (!esAdmin) { setCargando(false); return }
    setCargando(true)
    setError('')
    try {
      const data = await carritoService.historialCompras()
      setCompras(data.compras)
    } catch (e) {
      setError(mensajeError(e))
    } finally {
      setCargando(false)
    }
  }, [esAdmin])

  useEffect(() => { void cargar() }, [cargar])

  const filtradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()
    return compras.filter((compra) => {
      if (filtro !== 'Todos' && compra.estado !== filtro) return false
      if (!texto) return true
      return `${compra.username} ${compra.useremail} #${compra.id_pedido} ${compra.metodo_pago ?? ''}`
        .toLowerCase()
        .includes(texto)
    })
  }, [compras, busqueda, filtro])

  const pagadas = compras.filter((compra) => compra.estado === 'Pagado')
  const ingresos = pagadas.reduce((suma, compra) => suma + Number(compra.total), 0)
  const clientes = new Set(compras.map((compra) => compra.usercod)).size

  if (!esAdmin) {
    return (
      <LayoutPanel titulo="Historial de compras">
        <section className="tarjeta ancha">
          <h1>Acceso restringido</h1>
          <p>Esta página solo está disponible para administradores.</p>
          <Link className="boton primario" to="/inicio">Volver al inicio</Link>
        </section>
      </LayoutPanel>
    )
  }

  return (
    <LayoutPanel titulo="Historial de compras">
      <EncabezadoPagina
        etiqueta="ADMINISTRACIÓN"
        titulo="Historial de compras"
        descripcion="Consulta todas las compras registradas por los clientes, sus productos y pagos."
        acciones={
          <button className="primary-btn" onClick={() => void cargar()} disabled={cargando}>
            <RefreshCw size={18} /> Actualizar
          </button>
        }
      />

      <div className="summary-grid">
        <TarjetaResumen icono={ShoppingBag} etiqueta="Compras registradas" valor={compras.length} />
        <TarjetaResumen icono={Banknote} etiqueta="Compras pagadas" valor={pagadas.length} verde />
        <TarjetaResumen icono={CreditCard} etiqueta="Ingresos cobrados" valor={moneda(ingresos)} />
        <TarjetaResumen icono={Users} etiqueta="Clientes con compras" valor={clientes} />
      </div>

      <TarjetaTabla
        titulo="Compras por cliente"
        descripcion="Cada compra queda registrada en la base aunque se recargue la página."
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        placeholderBusqueda="Buscar cliente, correo o pedido..."
        pie={`Mostrando ${filtradas.length} de ${compras.length} compras`}
      >
        <Alerta>{error}</Alerta>

        <div className="filtros-estado" role="group" aria-label="Filtrar por estado">
          {FILTROS_ESTADO.map((opcion) => (
            <button
              key={opcion}
              type="button"
              className={`chip-filtro${filtro === opcion ? ' activo' : ''}`}
              onClick={() => setFiltro(opcion)}
            >
              {opcion === 'Todos' ? 'Todos' : TEXTO_ESTADO_COMPRA[opcion]}
            </button>
          ))}
        </div>

        {cargando ? (
          <EstadoVacio>Cargando historial...</EstadoVacio>
        ) : filtradas.length === 0 ? (
          <EstadoVacio>No se encontraron compras con ese criterio.</EstadoVacio>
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
                  <th>PAGO</th>
                  <th>TOTAL</th>
                  <th className="actions-heading">ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map((compra) => (
                  <tr key={compra.id_pedido}>
                    <td><strong>#{compra.id_pedido}</strong></td>
                    <td>
                      <div className="user-cell">
                        <div className="user-avatar"><Users size={18} /></div>
                        <div>
                          <strong>{compra.username}</strong>
                          <span>{compra.useremail}</span>
                        </div>
                      </div>
                    </td>
                    <td>{formatearFechaHora(compra.fecha)}</td>
                    <td>
                      <span className={claseEstadoCompra(compra.estado)}><i />{TEXTO_ESTADO_COMPRA[compra.estado]}</span>
                    </td>
                    <td>{compra.cantidadTotal}</td>
                    <td>{textoMetodoPago(compra.metodo_pago)}</td>
                    <td><strong>{moneda(Number(compra.total))}</strong></td>
                    <td>
                      <div className="row-actions">
                        <button title="Ver detalle" onClick={() => setSeleccionado(compra)}>
                          <Eye size={17} />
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
        <ModalHistorialDetalle compra={seleccionado} onCerrar={() => setSeleccionado(null)} />
      )}
    </LayoutPanel>
  )
}
