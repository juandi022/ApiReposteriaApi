import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { ArrowLeft, Eye, ImagePlus, Package, Pencil, Plus, RefreshCw, Search, ShoppingCart, Trash2, X } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import { validarCampo, validarFormulario, type ReglaCampo } from '../auth/validaciones'
import { useSearchParams } from 'react-router-dom'
import LayoutPanel from '../componentes/LayoutPanel'
import { AlertaValidacion, CampoValidado } from '../componentes/Validacion'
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

const REGLAS_PRODUCTO: Record<keyof Formulario, ReglaCampo> = {
  nombre: {
    etiqueta: 'Nombre del producto',
    requerido: true,
    minLength: 2,
    maxLength: 150,
  },
  precio: {
    etiqueta: 'Precio',
    requerido: true,
    tipo: 'numero',
    min: 0.01,
  },
  stock: {
    etiqueta: 'Stock',
    requerido: true,
    tipo: 'entero',
    min: 0,
  },
  descripcion: {
    etiqueta: 'Descripción',
    maxLength: 255,
  },
}

export default function Catalogo() {
  const { usuario } = useAuth()
  const esAdmin = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)
  const puedeComprar = Boolean(usuario) && !esAdmin
  const carrito = useCarrito(puedeComprar)
  const [carritoAbierto, setCarritoAbierto] = useState(false)
  const [parametros] = useSearchParams()

  const [productos, setProductos] = useState<Producto[]>([])
  const [pantalla, setPantalla] = useState<Pantalla>('lista')
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null)
  const [form, setForm] = useState<Formulario>(inicial)
  const [erroresCampos, setErroresCampos] = useState<Record<string, string>>({})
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
      void carrito.recargar(false)
    } else {
      setError(texto)
    }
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

  function actualizarCampo(campo: keyof Formulario, valor: string) {
    setError('')
    const siguiente = { ...form, [campo]: valor }
    setForm(siguiente)
    if (erroresCampos[campo]) {
      const msg = validarCampo(valor, REGLAS_PRODUCTO[campo])
      setErroresCampos((actual) => {
        const copia = { ...actual }
        if (msg) copia[campo] = msg
        else delete copia[campo]
        return copia
      })
    }
  }

  function abrir(tipo: Pantalla, producto?: Producto) {
    // La UI oculta estas opciones a los clientes; el backend igual las rechaza con 403.
    if ((tipo === 'agregar' || tipo === 'modificar') && !esAdmin) return
    setError('')
    setMensaje('')
    setErroresCampos({})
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
    await cargar()
    return respuesta.mensaje
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')

    const validacion = validarFormulario(form, REGLAS_PRODUCTO)
    setErroresCampos(validacion)
    if (Object.keys(validacion).length > 0) return

    setGuardando(true)
    try {
      if (pantalla === 'agregar') {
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
        await catalogoService.actualizar(seleccionado.id_producto, {
          nombre: form.nombre.trim(),
          descripcion: form.descripcion.trim() || null,
          precio: Number(form.precio),
          stock: Number(form.stock) || 0,
        })
        if (archivo) {
          await catalogoService.subirImagen(seleccionado.id_producto, archivo)
        }
        setMensaje('Producto actualizado correctamente.')
      }
      await cargar()
      setPantalla('lista')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el producto.')
    } finally {
      setGuardando(false)
    }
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
    <LayoutPanel
      titulo="Catálogo"
      acciones={puedeComprar && (
        <button className="cart-btn" onClick={() => setCarritoAbierto(true)}>
          <ShoppingCart size={18} /> Carrito
          {carrito.cantidadTotal > 0 && <b className="cart-badge">{carrito.cantidadTotal}</b>}
        </button>
      )}
    >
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
                              <>
                                <button className="icon-btn" title="Modificar" onClick={() => abrir('modificar', p)}><Pencil size={16} /></button>
                                <button className="icon-btn" title="Inactivar" onClick={() => void inactivarProducto(p)}><Trash2 size={16} /></button>
                              </>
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

                <AlertaValidacion
                  error={error}
                  errores={erroresCampos}
                  aviso={pantalla === 'detalle' ? mensaje : undefined}
                />

                {esFormulario ? (
                  <form onSubmit={guardar} noValidate>
                    <div className="form-grid">
                      <CampoValidado
                        id="producto-nombre"
                        etiqueta="Nombre del producto"
                        requerido
                        error={erroresCampos.nombre}
                      >
                        <input
                          id="producto-nombre"
                          maxLength={150}
                          value={form.nombre}
                          onChange={(e) => actualizarCampo('nombre', e.target.value)}
                          placeholder="Ej. Pastel de chocolate"
                        />
                      </CampoValidado>

                      <CampoValidado
                        id="producto-precio"
                        etiqueta="Precio (L.)"
                        requerido
                        error={erroresCampos.precio}
                      >
                        <input
                          id="producto-precio"
                          type="number"
                          min={0.01}
                          step="0.01"
                          value={form.precio}
                          onChange={(e) => actualizarCampo('precio', e.target.value)}
                          placeholder="0.00"
                        />
                      </CampoValidado>

                      <CampoValidado
                        id="producto-stock"
                        etiqueta="Stock inicial"
                        requerido
                        error={erroresCampos.stock}
                      >
                        <input
                          id="producto-stock"
                          type="number"
                          min={0}
                          step={1}
                          value={form.stock}
                          onChange={(e) => actualizarCampo('stock', e.target.value)}
                        />
                      </CampoValidado>

                      <CampoValidado
                        id="producto-imagen"
                        etiqueta="Imagen (JPG o PNG, máx. 5 MB)"
                      >
                        <input
                          id="producto-imagen"
                          className="file-input"
                          type="file"
                          accept="image/jpeg,image/png"
                          onChange={elegirArchivo}
                        />
                      </CampoValidado>

                      <CampoValidado
                        id="producto-descripcion"
                        etiqueta="Descripción"
                        className="full"
                        error={erroresCampos.descripcion}
                        ayuda={`${form.descripcion.length}/255 caracteres`}
                      >
                        <textarea
                          id="producto-descripcion"
                          maxLength={255}
                          rows={3}
                          value={form.descripcion}
                          onChange={(e) => actualizarCampo('descripcion', e.target.value)}
                          placeholder="Ej. Pastel de 8 porciones"
                        />
                      </CampoValidado>

                      <div className="full image-preview">
                        {vistaPrevia || (seleccionado && urlImagen(seleccionado.imagen)) ? (
                          <img src={vistaPrevia ?? urlImagen(seleccionado!.imagen)!} alt="Vista previa" />
                        ) : (
                          <div className="product-thumb"><ImagePlus size={30} /></div>
                        )}
                      </div>
                    </div>
                    <div className="form-actions">
                      <button type="button" className="secondary-btn" onClick={() => setPantalla('lista')}>Cancelar</button>
                      <button className="primary-btn" type="submit" disabled={guardando}>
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
                        {esAdmin && (
                          <>
                            <button className="primary-btn" onClick={() => abrir('modificar', seleccionado)}><Pencil size={16} /> Modificar</button>
                            <button className="delete-btn" onClick={() => void inactivarProducto(seleccionado)}><Trash2 size={16} /> Inactivar</button>
                          </>
                        )}
                        {puedeComprar && botonCarrito(seleccionado)}
                      </div>
                    </div>
                  </div>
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
    </LayoutPanel>
  )
}
