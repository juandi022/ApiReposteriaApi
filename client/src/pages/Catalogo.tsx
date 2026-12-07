import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Eye, History, Pencil, Plus, ShoppingCart, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import LayoutPanel from '../components/LayoutPanel'
import PanelCarrito from '../components/PanelCarrito.tsx'
import PanelMisCompras from '../components/PanelMisCompras.tsx'
import { Alerta } from '../components/Alerta'
import { EncabezadoPagina } from '../components/EncabezadoPagina'
import { EstadoVacio } from '../components/EstadoVacio'
import { TarjetaTabla } from '../components/TarjetaTabla'
import { DetalleProducto } from '../components/catalogo/DetalleProducto'
import { FormularioProducto } from '../components/catalogo/FormularioProducto'
import { TarjetaProducto } from '../components/catalogo/TarjetaProducto'
import { catalogoService } from '../services/catalogoService'
import { useCarrito } from '../hooks/useCarrito'
import type { Producto } from '../types/Producto'
import type { DatosConfirmarCompra } from '../types/Carrito'
import './GestionUsuarios.css' // estilos compartidos (shell, tarjetas, formularios, botones)
import './Catalogo.css'

type Pantalla = 'lista' | 'detalle' | 'agregar' | 'modificar'

export default function Catalogo() {
  const { usuario } = useAuth()
  const esAdmin = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)
  const puedeComprar = Boolean(usuario) && !esAdmin
  const carrito = useCarrito(puedeComprar)
  // `recargar` es estable (useCallback); se usa en el efecto de retorno de PayPal
  // sin arrastrar todo el objeto `carrito` (que cambia en cada render).
  const { recargar: recargarCarrito } = carrito
  const [carritoAbierto, setCarritoAbierto] = useState(false)
  const [comprasAbiertas, setComprasAbiertas] = useState(false)
  const [refrescoCompras, setRefrescoCompras] = useState(0)
  const [parametros] = useSearchParams()

  const [productos, setProductos] = useState<Producto[]>([])
  const [pantalla, setPantalla] = useState<Pantalla>('lista')
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  async function cargar() {
    setCargando(true)
    setError('')
    try {
      setProductos(await catalogoService.listar())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo conectar con la API.')
    } finally {
      setCargando(false)
    }
  }
  useEffect(() => { void cargar() }, [])

  // Resultado del pago al volver de PayPal.
  useEffect(() => {
    const pago = parametros.get('pago')
    if (!pago) return

    const mensajes: Record<string, string> = {
      aprobado: 'Pago aprobado en PayPal. Tu pedido fue confirmado y el stock actualizado.',
      rechazado: 'El pago fue rechazado por PayPal. Tu carrito sigue activo.',
      cancelado: 'Cancelaste el pago en PayPal. Tu carrito sigue activo.',
      'sin-stock': 'El pago se aprobó, pero ya no hay stock suficiente. Contacta al administrador.',
      error: 'No se pudo procesar el pago con PayPal. Inténtalo nuevamente.',
    }

    const texto = mensajes[pago]
    if (!texto) return

    if (pago === 'aprobado') {
      setMensaje(texto)
      void cargar()
      void recargarCarrito(false)
      // El historial se vuelve a pedir al servidor tras una compra exitosa.
      setRefrescoCompras((v) => v + 1)
    } else {
      setError(texto)
    }
  }, [parametros, recargarCarrito])

  const filtrados = useMemo(
    () => productos.filter((p) => `${p.nombre} ${p.descripcion ?? ''}`.toLowerCase().includes(busqueda.toLowerCase())),
    [productos, busqueda],
  )

  function abrir(tipo: Pantalla, producto?: Producto) {
    // La UI oculta estas opciones a los clientes; el backend igual las rechaza con 403.
    if ((tipo === 'agregar' || tipo === 'modificar') && !esAdmin) return
    setError('')
    setMensaje('')
    setSeleccionado(producto ?? null)
    setPantalla(tipo)

    // Al abrir el detalle se refresca el producto desde GET /api/catalogo/:id
    if (tipo === 'detalle' && producto) {
      catalogoService.obtener(producto.id_producto).then(setSeleccionado).catch(() => { /* se queda con el de la lista */ })
    }
  }

  async function alGuardarProducto(mensajeGuardado: string) {
    setMensaje(mensajeGuardado)
    await cargar()
    setPantalla('lista')
  }

  async function confirmarCompra(datos: DatosConfirmarCompra): Promise<string | null> {
    const respuesta = await carrito.confirmar(datos)
    if (respuesta.requiereAprobacion && respuesta.aprobacionUrl) {
      window.location.href = respuesta.aprobacionUrl
      return 'Redirigiendo a PayPal...'
    }
    await cargar()
    return respuesta.mensaje
  }

  async function inactivarProducto(producto: Producto) {
    if (!esAdmin) return
    if (!window.confirm(`¿Inactivar el producto "${producto.nombre}"? Pasará a estado inactivo sin borrarse de la base de datos.`)) {
      return
    }
    setError('')
    setMensaje('')
    try {
      await catalogoService.eliminar(producto.id_producto)
      setMensaje(`El producto "${producto.nombre}" pasó a estado Inactivo.`)
      await cargar()
      if (pantalla !== 'lista') setPantalla('lista')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo inactivar el producto.')
    }
  }

  async function agregarAlCarrito(producto: Producto) {
    setError('')
    setMensaje('')
    const problema = await carrito.agregar(producto.id_producto)
    if (problema) setError(problema)
    else setMensaje(`"${producto.nombre}" se agregó al carrito.`)
  }

  const esFormulario = pantalla === 'agregar' || pantalla === 'modificar'
  const titulo =
    pantalla === 'agregar' ? 'Agregar producto'
    : pantalla === 'modificar' ? 'Modificar producto'
    : 'Detalle del producto'

  return (
    <LayoutPanel
      titulo="Catálogo"
      acciones={puedeComprar && (
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="cart-btn" onClick={() => setComprasAbiertas(true)}>
            <History size={18} /> Mis compras
          </button>
          <button className="cart-btn" onClick={() => setCarritoAbierto(true)}>
            <ShoppingCart size={18} /> Carrito
            {carrito.cantidadTotal > 0 && <b className="cart-badge">{carrito.cantidadTotal}</b>}
          </button>
        </div>
      )}
    >
      {pantalla === 'lista' ? (
        <>
          <EncabezadoPagina
            etiqueta={esAdmin ? 'ADMINISTRACIÓN' : 'NUESTROS PRODUCTOS'}
            titulo="Catálogo de productos"
            descripcion={esAdmin ? 'Administra los productos disponibles en la repostería.' : 'Explora los productos disponibles.'}
            acciones={esAdmin && (
              <button className="primary-btn" onClick={() => abrir('agregar')}>
                <Plus size={18} /> Agregar producto
              </button>
            )}
          />

          <TarjetaTabla
            titulo="Productos"
            descripcion="Consulta los productos activos del catálogo."
            busqueda={busqueda}
            onBusqueda={setBusqueda}
            placeholderBusqueda="Buscar producto..."
            onActualizar={() => void cargar()}
            pie={`Mostrando ${filtrados.length} de ${productos.length} productos`}
          >
            <Alerta>{error}</Alerta>
            <Alerta tipo="exito">{mensaje}</Alerta>

            {cargando ? (
              <EstadoVacio>Cargando productos...</EstadoVacio>
            ) : filtrados.length === 0 ? (
              <EstadoVacio>No se encontraron productos.</EstadoVacio>
            ) : (
              <div className="product-grid">
                {filtrados.map((p) => (
                  <TarjetaProducto
                    key={p.id_producto}
                    producto={p}
                    esAdmin={esAdmin}
                    puedeComprar={puedeComprar}
                    onVer={(producto) => abrir('detalle', producto)}
                    onModificar={(producto) => abrir('modificar', producto)}
                    onInactivar={(producto) => void inactivarProducto(producto)}
                    onAgregarCarrito={(producto) => void agregarAlCarrito(producto)}
                  />
                ))}
              </div>
            )}
          </TarjetaTabla>
        </>
      ) : (
        <div className="form-page">
          <button className="back-btn" onClick={() => setPantalla('lista')}>
            <ArrowLeft size={17} /> Volver al catálogo
          </button>
          <div className="form-card">
            <div className="form-title">
              <div className="form-title-icon">
                {pantalla === 'detalle' ? <Eye /> : pantalla === 'modificar' ? <Pencil /> : <Plus />}
              </div>
              <div>
                <h1>{titulo}</h1>
                <p>{pantalla === 'detalle' ? 'Información completa del producto.' : 'Completa la información solicitada.'}</p>
              </div>
              <button className="close-btn" onClick={() => setPantalla('lista')}><X size={19} /></button>
            </div>

            {esFormulario ? (
              <FormularioProducto
                key={pantalla}
                producto={pantalla === 'modificar' ? seleccionado : null}
                onGuardado={alGuardarProducto}
                onCancelar={() => setPantalla('lista')}
              />
            ) : seleccionado ? (
              <DetalleProducto
                producto={seleccionado}
                esAdmin={esAdmin}
                puedeComprar={puedeComprar}
                error={error}
                mensaje={mensaje}
                onCerrar={() => setPantalla('lista')}
                onModificar={(producto) => abrir('modificar', producto)}
                onInactivar={(producto) => void inactivarProducto(producto)}
                onAgregarCarrito={(producto) => void agregarAlCarrito(producto)}
              />
            ) : null}
          </div>
        </div>
      )}

      {puedeComprar && (
        <PanelCarrito
          abierto={carritoAbierto}
          items={carrito.items}
          metodos={carrito.metodos}
          cantidadTotal={carrito.cantidadTotal}
          total={carrito.total}
          cargando={carrito.cargando}
          ocupado={carrito.ocupado}
          error={carrito.error}
          onCerrar={() => setCarritoAbierto(false)}
          onMas={(i) => void carrito.agregar(i.producto.id_producto)}
          onMenos={(i) => void carrito.quitarUno(i.detalle.id_detalle_carrito)}
          onEliminar={(i) => void carrito.eliminar(i.detalle.id_detalle_carrito)}
          onConfirmar={confirmarCompra}
        />
      )}
      {puedeComprar && (
        <PanelMisCompras
          abierto={comprasAbiertas}
          refresco={refrescoCompras}
          onCerrar={() => setComprasAbiertas(false)}
        />
      )}
    </LayoutPanel>
  )
}
