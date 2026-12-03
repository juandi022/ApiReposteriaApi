import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { ArrowLeft, Eye, ImagePlus, Package, Pencil, Plus, RefreshCw, Search, ShoppingCart, X, Store } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { Link, useSearchParams } from 'react-router-dom'
import { catalogoService, moneda, urlImagen, validarImagen } from '../Services/catalogoService'
import { useCarrito } from '../hooks/useCarrito'
import PanelCarrito from '../componentes/PanelCarrito.tsx'
import type { Producto } from '../interfaces/Producto'
import type { DatosConfirmarCompra } from '../interfaces/Carrito'
import './GestionUsuarios.css' // estilos compartidos (shell, tarjetas, formularios, botones)
import './Catalogo.css'

type Pantalla = 'lista' | 'detalle' | 'agregar' | 'modificar'
type Formulario = { nombre: string; descripcion: string; precio: string; stock: string }

const inicial: Formulario = { nombre: '', descripcion: '', precio: '', stock: '0' }

const ROL_ADMIN = 'ADM'

const datosSesion = (usuario: unknown) => {
  const u = usuario as { username?: string; roles?: string[] } | null
  return {
    nombre: u?.username ?? 'Invitado',
    esAdmin: (u?.roles ?? []).some((r) => r.toUpperCase() === ROL_ADMIN),
    estaLogueado: !!u,
  }
}

export default function Catalogo() {
  const { usuario } = useAuth()
  const { nombre: nombreUsuario, esAdmin, estaLogueado } = datosSesion(usuario)
  const puedeComprar = estaLogueado && !esAdmin
  const carrito = useCarrito(puedeComprar)
  const [carritoAbierto, setCarritoAbierto] = useState(false)
  const [parametros] = useSearchParams()

  const [productos, setProductos] = useState<Producto[]>([])
  const [pantalla, setPantalla] = useState<Pantalla>('lista')
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null)
  const [form, setForm] = useState<Formulario>(inicial)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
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
      aprobado: 'Pago aprobado. Tu pedido fue confirmado y el stock actualizado.',
      rechazado: 'El pago fue rechazado. Tu carrito sigue activo.',
      cancelado: 'Cancelaste el pago. Tu carrito sigue activo.',
      'sin-stock': 'El pago se aprobó, pero ya no hay stock suficiente. Contacta al administrador.',
      error: 'No se pudo procesar el pago con PayPal. Inténtalo nuevamente.',
    }

    const texto = mensajes[pago]
    if (!texto) return

    if (pago === 'aprobado') setMensaje(texto)
    else setError(texto)
  }, [parametros])

  // Vista previa de la imagen elegida (se libera la URL al cambiar o desmontar)
  useEffect(() => {
    if (!archivo) { setVistaPrevia(null); return }
    const url = URL.createObjectURL(archivo)
    setVistaPrevia(url)
    return () => URL.revokeObjectURL(url)
  }, [archivo])

  const filtrados = useMemo(
    () => productos.filter((p) => `${p.nombre} ${p.descripcion ?? ''}`.toLowerCase().includes(busqueda.toLowerCase())),
    [productos, busqueda],
  )

  function abrir(tipo: Pantalla, producto?: Producto) {
    // La UI oculta estas opciones a los clientes; el backend igual las rechaza con 403.
    if ((tipo === 'agregar' || tipo === 'modificar') && !esAdmin) return
    setError('')
    setMensaje('')
    setArchivo(null)
    setSeleccionado(producto ?? null)
    setForm(
      producto
        ? {
            nombre: producto.nombre,
            descripcion: producto.descripcion ?? '',
            precio: String(Number(producto.precio)),
            stock: String(producto.stock),
          }
        : inicial,
    )
    setPantalla(tipo)

    // Al abrir el detalle se refresca el producto desde GET /api/catalogo/:id
    if (tipo === 'detalle' && producto) {
      catalogoService.obtener(producto.id_producto).then(setSeleccionado).catch(() => { /* se queda con el de la lista */ })
    }
  }

  function elegirArchivo(e: ChangeEvent<HTMLInputElement>) {
    const elegido = e.target.files?.[0]
    if (!elegido) return
    const problema = validarImagen(elegido)
    if (problema) {
      setError(problema)
      e.target.value = ''
      return
    }
    setError('')
    setArchivo(elegido)
  }

  async function confirmarCompra(datos: DatosConfirmarCompra): Promise<string | null> {
    const respuesta = await carrito.confirmar(datos)
    if (respuesta.requiereAprobacion && respuesta.aprobacionUrl) {
      window.location.href = respuesta.aprobacionUrl
      return 'Redirigiendo a PayPal...'
    }
    return respuesta.mensaje
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      if (pantalla === 'agregar') {
        // 1) se crea el producto (JSON) y 2) se sube la imagen aparte (multipart)
        const nuevo = await catalogoService.crear({
          nombre: form.nombre.trim(),
          descripcion: form.descripcion.trim() || undefined,
          precio: Number(form.precio),
          stock: Number(form.stock) || 0,
        })
        let aviso = 'Producto agregado correctamente.'
        if (archivo) {
          try {
            await catalogoService.subirImagen(nuevo.id_producto, archivo)
          } catch (err) {
            aviso = `Producto creado, pero la imagen no se pudo subir: ${err instanceof Error ? err.message : 'error desconocido'}`
          }
        }
        setMensaje(aviso)
      } else if (pantalla === 'modificar' && seleccionado) {
        // Hoy el backend solo permite cambiar la imagen de un producto existente.
        if (archivo) await catalogoService.subirImagen(seleccionado.id_producto, archivo)
        setMensaje('Imagen actualizada correctamente.')
      }
      await cargar()
      setPantalla('lista')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el producto.')
    } finally {
      setGuardando(false)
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
  const soloImagen = pantalla === 'modificar'
  const titulo =
    pantalla === 'agregar' ? 'Agregar producto'
    : pantalla === 'modificar' ? 'Modificar producto'
    : 'Detalle del producto'

  const botonCarrito = (producto: Producto) => (
    <button
      className="primary-btn"
      disabled={producto.stock <= 0}
      onClick={() => agregarAlCarrito(producto)}
    >
      <ShoppingCart size={16} /> {producto.stock <= 0 ? 'Sin stock' : 'Agregar al carrito'}
    </button>
  )

  const imagen = (producto: Producto, grande = false) => {
    const url = urlImagen(producto.imagen)
    return (
      <div className={`product-thumb ${grande ? 'is-large' : ''}`}>
        {url ? <img src={url} alt={producto.nombre} loading="lazy" /> : <Package size={grande ? 54 : 34} />}
      </div>
    )
  }

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Store size={23} /></div>
          <div><strong>Repostería</strong><span>{esAdmin ? 'Panel administrativo' : 'Tienda'}</span></div>
        </div>
        <div className="side-label">MENÚ PRINCIPAL</div>
        <div className="nav-item active"><Package size={18} /> Catálogo</div>
        <Link className="nav-item" to="/"><ArrowLeft size={18} /> Volver al inicio</Link>
        <div className="sidebar-bottom">
          <div className="avatar">{nombreUsuario.charAt(0).toUpperCase()}</div>
          <div><strong>{nombreUsuario}</strong><span>{esAdmin ? 'Administrador' : estaLogueado ? 'Cliente' : 'Visitante'}</span></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><span className="breadcrumb">{esAdmin ? 'Administración' : 'Tienda'} /</span> <strong>Catálogo</strong></div>
          <div className="topbar-right">
            {puedeComprar && (
              <button className="cart-btn" onClick={() => setCarritoAbierto(true)}>
                <ShoppingCart size={18} /> Carrito
                {carrito.cantidadTotal > 0 && <b className="cart-badge">{carrito.cantidadTotal}</b>}
              </button>
            )}
            <span className="top-status"><span /> Sistema de gestión</span>
          </div>
        </header>

        <section className="page-content">
          {pantalla === 'lista' ? (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">{esAdmin ? 'ADMINISTRACIÓN' : 'NUESTROS PRODUCTOS'}</span>
                  <h1>Catálogo de productos</h1>
                  <p>{esAdmin ? 'Administra los productos disponibles en la repostería.' : 'Explora los productos disponibles.'}</p>
                </div>
                {esAdmin && (
                  <button className="primary-btn" onClick={() => abrir('agregar')}><Plus size={18} /> Agregar producto</button>
                )}
              </div>

              <div className="table-card">
                <div className="table-toolbar">
                  <div><h2>Productos</h2><p>Consulta los productos activos del catálogo.</p></div>
                  <div className="toolbar-actions">
                    <label className="search-box"><Search size={17} /><input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar producto..." /></label>
                    <button className="icon-btn" title="Actualizar" onClick={() => void cargar()}><RefreshCw size={17} /></button>
                  </div>
                </div>

                {error && <div className="alert error">{error}</div>}
                {mensaje && <div className="alert success">{mensaje}</div>}

                {cargando ? (
                  <div className="empty-state">Cargando productos...</div>
                ) : filtrados.length === 0 ? (
                  <div className="empty-state">No se encontraron productos.</div>
                ) : (
                  <div className="product-grid">
                    {filtrados.map((p) => (
                      <article className="product-card" key={p.id_producto}>
                        {imagen(p)}
                        <div className="product-body">
                          <h3>{p.nombre}</h3>
                          <p>{p.descripcion || 'Sin descripción.'}</p>
                          <div className="product-meta">
                            <strong>{moneda(p.precio)}</strong>
                            <span className={`stock-pill ${p.stock > 0 ? 'in-stock' : 'out-stock'}`}>
                              {p.stock > 0 ? `${p.stock} disponibles` : 'Agotado'}
                            </span>
                          </div>
                          <div className="product-actions">
                            <button className="secondary-btn" onClick={() => abrir('detalle', p)}><Eye size={15} /> Ver detalle</button>
                            {esAdmin && (
                              <button className="icon-btn" title="Modificar" onClick={() => abrir('modificar', p)}><Pencil size={16} /></button>
                            )}
                            {puedeComprar && botonCarrito(p)}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
                <div className="table-footer">Mostrando {filtrados.length} de {productos.length} productos</div>
              </div>
            </>
          ) : (
            <div className="form-page">
              <button className="back-btn" onClick={() => setPantalla('lista')}><ArrowLeft size={17} /> Volver al catálogo</button>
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

                {error && <div className="alert error">{error}</div>}
                {mensaje && pantalla === 'detalle' && <div className="alert success">{mensaje}</div>}

                {esFormulario ? (
                  <form onSubmit={guardar}>
                    <div className="form-grid">
                      <label>Nombre del producto
                        <input required maxLength={150} disabled={soloImagen} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Pastel de chocolate" />
                      </label>
                      <label>Precio
                        <input required type="number" min={0} step="0.01" disabled={soloImagen} value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} placeholder="0.00" />
                      </label>
                      <label>Stock
                        <input type="number" min={0} step={1} disabled={soloImagen} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
                      </label>
                      <label>Imagen (JPG o PNG, máx. 5 MB)
                        <input className="file-input" type="file" accept="image/jpeg,image/png" onChange={elegirArchivo} />
                      </label>
                      <label className="full">Descripción
                        <textarea maxLength={255} rows={3} disabled={soloImagen} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Ej. Pastel de 8 porciones" />
                        <small>{form.descripcion.length}/255 caracteres</small>
                      </label>
                      <div className="full image-preview">
                        {vistaPrevia || (seleccionado && urlImagen(seleccionado.imagen)) ? (
                          <img src={vistaPrevia ?? urlImagen(seleccionado!.imagen)!} alt="Vista previa" />
                        ) : (
                          <div className="product-thumb"><ImagePlus size={30} /></div>
                        )}
                      </div>
                    </div>
                    {soloImagen && (
                      <div className="privacy-note" style={{ marginTop: 16 }}>
                        Por ahora solo se puede cambiar la imagen: el backend aún no tiene un endpoint para actualizar los demás datos.
                      </div>
                    )}
                    <div className="form-actions">
                      <button type="button" className="secondary-btn" onClick={() => setPantalla('lista')}>Cancelar</button>
                      <button className="primary-btn" type="submit" disabled={guardando || (soloImagen && !archivo)}>
                        {guardando ? 'Guardando...' : 'Guardar producto'}
                      </button>
                    </div>
                  </form>
                ) : seleccionado ? (
                  <div className="product-detail">
                    {imagen(seleccionado, true)}
                    <div className="detail-list single">
                      <div><span>Nombre</span><strong>{seleccionado.nombre}</strong></div>
                      <div><span>Precio</span><strong>{moneda(seleccionado.precio)}</strong></div>
                      <div><span>Disponibilidad</span><strong>{seleccionado.stock > 0 ? `${seleccionado.stock} unidades` : 'Agotado'}</strong></div>
                      <div><span>Descripción</span><strong>{seleccionado.descripcion || 'Sin descripción.'}</strong></div>
                      {esAdmin && <div><span>Código de producto</span><strong>#{seleccionado.id_producto}</strong></div>}
                      <div className="form-actions">
                        <button className="secondary-btn" onClick={() => setPantalla('lista')}>Cerrar</button>
                        {esAdmin && <button className="primary-btn" onClick={() => abrir('modificar', seleccionado)}><Pencil size={16} /> Modificar</button>}
                        {puedeComprar && botonCarrito(seleccionado)}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </section>
      </main>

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
    </div>
  )
}