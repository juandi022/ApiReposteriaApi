import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { agregarDetalleCompra, confirmarCompra, eliminarDetalleCompra, listarProductos } from '../api'
import { type ReglaCampo } from '../auth/validaciones'
import { Alerta } from '../componentes/Alerta'
import { CampoFormulario } from '../componentes/CampoFormulario'
import { Modal } from '../componentes/Modal'
import { AlertaValidacion } from '../componentes/Validacion'
import { useFormularioValidado } from '../hooks/useFormularioValidado'
import { moneda } from '../Services/catalogoService'
import type { Id, Registro } from '../tipos'
import { aId, mensajeError, texto } from '../Utils/formato'

/** Compra con su proveedor y sus líneas activas, tal como la devuelve GET /compras/compra. */
export interface CompraDetalle extends Registro {
  id_compra?: unknown
  numero_factura?: unknown
  proveedor?: { nombre?: unknown }
  estado?: unknown
  subtotal?: unknown
  impuesto?: unknown
  total?: unknown
  detalles?: unknown
}

interface RespuestaConfirmacion {
  message?: string
  correo_enviado?: boolean
}

type FormularioDetalle = {
  id_producto: string
  cantidad: string
  costo_unitario: string
}

const INICIAL_DETALLE: FormularioDetalle = {
  id_producto: '',
  cantidad: '1',
  costo_unitario: '',
}

const REGLAS_DETALLE: Record<keyof FormularioDetalle, ReglaCampo> = {
  id_producto: { etiqueta: 'Producto', requerido: true, tipo: 'seleccion' },
  cantidad: { etiqueta: 'Cantidad', requerido: true, tipo: 'entero', min: 1 },
  costo_unitario: {
    etiqueta: 'Costo unitario',
    requerido: true,
    tipo: 'numero',
    min: 0,
    exclusivoMin: true,
  },
}

const soloBorrador = (compra: Registro): boolean => compra.estado === 'Borrador'

interface DetalleCompraProps {
  compra: CompraDetalle
  onCerrar: () => void
  /** Recarga el detalle y los totales de la lista después de cada cambio. */
  onRecargar: (idCompra: Id) => Promise<void>
}

/**
 * Detalle propio del módulo de Compras. Mantiene el contrato del backend y
 * agrega validaciones y mensajes sin modificar el componente compartido previo.
 */
export function DetalleCompra({ compra, onCerrar, onRecargar }: DetalleCompraProps) {
  const [productos, setProductos] = useState<Registro[]>([])
  const [cargandoProductos, setCargandoProductos] = useState(false)
  const [errorProductos, setErrorProductos] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [advertencia, setAdvertencia] = useState('')
  const { datos, errores, setErrores, cambiarCampo, validar, reiniciar } = useFormularioValidado(
    INICIAL_DETALLE,
    () => REGLAS_DETALLE,
  )

  const cargarProductos = useCallback(async () => {
    setCargandoProductos(true)
    setErrorProductos('')
    try {
      const respuesta = await listarProductos()
      setProductos(Array.isArray(respuesta) ? (respuesta as Registro[]) : [])
    } catch (err) {
      setProductos([])
      setErrorProductos(mensajeError(err))
    } finally {
      setCargandoProductos(false)
    }
  }, [])

  useEffect(() => {
    void cargarProductos()
  }, [cargarProductos])

  const recargar = () => onRecargar(aId(compra.id_compra))
  const cerrar = () => {
    if (!cargando) onCerrar()
  }
  const detalles: Registro[] = Array.isArray(compra.detalles)
    ? (compra.detalles as Registro[])
    : []
  const productosAgregados = new Set(detalles.map((item) => Number(item.id_producto)))
  const opcionesProductos = productos.map((producto) => {
    const agregado = productosAgregados.has(Number(producto.id_producto))
    return {
      valor: aId(producto.id_producto),
      etiqueta: `${texto(producto.nombre)} · stock ${texto(producto.stock)}${
        agregado ? ' · Ya agregado' : ''
      }`,
    }
  })

  const limpiarMensajes = () => {
    setError('')
    setAviso('')
    setAdvertencia('')
  }

  const agregarProducto = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    limpiarMensajes()
    if (!validar()) return

    const idProducto = Number(datos.id_producto)
    if (productosAgregados.has(idProducto)) {
      setErrores((actuales) => ({
        ...actuales,
        id_producto:
          'Este producto ya está agregado a la compra. Quita su línea actual antes de volver a agregarlo.',
      }))
      return
    }

    setCargando(true)
    try {
      await agregarDetalleCompra(aId(compra.id_compra), {
        id_producto: idProducto,
        cantidad: Number(datos.cantidad),
        costo_unitario: Number(datos.costo_unitario),
      })
      await recargar()
      reiniciar()
      setAviso('Producto agregado. El backend recalculó los totales de la compra.')
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  const quitarProducto = async (item: Registro) => {
    if (
      !window.confirm(
        `¿Quitar ${texto(item.producto, `el producto ${texto(item.id_producto)}`)} de esta compra? La línea pasará a estado inactivo y se conservará como histórico.`,
      )
    ) {
      return
    }
    setCargando(true)
    limpiarMensajes()
    try {
      await eliminarDetalleCompra(aId(compra.id_compra), aId(item.id_detalle_compra))
      await recargar()
      setAviso('Producto quitado de la compra. El backend recalculó los totales.')
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  const confirmarDetalle = async () => {
    limpiarMensajes()
    if (detalles.length === 0) {
      setAdvertencia(
        'No puedes confirmar una compra sin productos. Agrega al menos una línea antes de confirmar.',
      )
      return
    }
    if (
      !window.confirm(
        '¿Confirmar esta compra? Pasará al estado Confirmada, se actualizará el inventario y se enviará un correo al proveedor.',
      )
    ) {
      return
    }

    setCargando(true)
    try {
      const respuesta = (await confirmarCompra(
        aId(compra.id_compra),
      )) as RespuestaConfirmacion | null
      await recargar()
      if (respuesta?.correo_enviado === false) {
        setAdvertencia(
          respuesta.message ??
            'Compra confirmada e inventario actualizado, pero no se pudo enviar el correo.',
        )
      } else {
        setAviso(respuesta?.message ?? 'Compra confirmada correctamente.')
      }
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  return (
    <Modal
      abierto
      onCerrar={cerrar}
      modulo="Abastecimiento"
      titulo={`Detalle de la compra #${texto(compra.id_compra)}`}
      subtitulo={
        <>
          {texto(compra.numero_factura)} ·{' '}
          {texto(compra.proveedor?.nombre, 'Proveedor no disponible')} · {texto(compra.estado)}
        </>
      }
      idTitulo="detalle-compra-titulo"
      etiquetaCerrar="Cerrar detalle"
      ocupado={cargando}
      className="modal-crud modal-detalle"
      selectorEnfoque="input, select, textarea, button"
    >
      <div className="modal-crud-cuerpo">
        <AlertaValidacion aviso={aviso} error={error} errores={errores} />
        {advertencia && !error && (
          <div className="compras-advertencia" role="alert">
            {advertencia}
          </div>
        )}

        <div className="totales-compra">
          <div><span>Subtotal</span><strong>{moneda(texto(compra.subtotal, '0'))}</strong></div>
          <div><span>Impuesto</span><strong>{moneda(texto(compra.impuesto, '0'))}</strong></div>
          <div><span>Total</span><strong>{moneda(texto(compra.total, '0'))}</strong></div>
        </div>

        <div className="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Producto</th>
                <th scope="col">Cantidad</th>
                <th scope="col">Costo unitario</th>
                <th scope="col">Subtotal</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {detalles.length === 0 ? (
                <tr><td colSpan={5} className="fila-vacia">Esta compra aún no tiene productos.</td></tr>
              ) : (
                detalles.map((item) => (
                  <tr key={texto(item.id_detalle_compra)}>
                    <td>{texto(item.producto, `Producto #${texto(item.id_producto)}`)}</td>
                    <td>{texto(item.cantidad)}</td>
                    <td>{moneda(texto(item.costo_unitario, '0'))}</td>
                    <td>{moneda(texto(item.subtotal, '0'))}</td>
                    <td className="acciones-tabla">
                      <button
                        type="button"
                        className="boton enlinea peligro"
                        disabled={!soloBorrador(compra) || cargando}
                        onClick={() => void quitarProducto(item)}
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {soloBorrador(compra) && (
          <form className="formulario-detalle" onSubmit={agregarProducto} noValidate>
            <h4>Agregar producto</h4>
            <div className="grid-formulario">
              <CampoFormulario
                prefijo="detalle-producto"
                definicion={{ nombre: 'id_producto', etiqueta: 'Producto', tipo: 'select', requerido: true }}
                valor={datos.id_producto}
                error={errores.id_producto}
                opciones={opcionesProductos}
                onChange={(nombre, valor) => {
                  setError('')
                  cambiarCampo(nombre as keyof FormularioDetalle, valor)
                }}
              />
              <CampoFormulario
                prefijo="detalle-cantidad"
                definicion={{ nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'number', requerido: true, min: 1 }}
                valor={datos.cantidad}
                error={errores.cantidad}
                onChange={(nombre, valor) => {
                  setError('')
                  cambiarCampo(nombre as keyof FormularioDetalle, valor)
                }}
              />
              <CampoFormulario
                prefijo="detalle-costo"
                definicion={{ nombre: 'costo_unitario', etiqueta: 'Costo unitario', tipo: 'number', requerido: true, min: 0.01, step: '0.01' }}
                valor={datos.costo_unitario}
                error={errores.costo_unitario}
                onChange={(nombre, valor) => {
                  setError('')
                  cambiarCampo(nombre as keyof FormularioDetalle, valor)
                }}
              />
            </div>

            {cargandoProductos && <p className="compras-nota-carga">Cargando productos…</p>}
            {!cargandoProductos && errorProductos && (
              <div className="compras-error-productos">
                <Alerta>{errorProductos}</Alerta>
                <button
                  type="button"
                  className="boton secundario"
                  onClick={() => void cargarProductos()}
                >
                  Reintentar carga de productos
                </button>
              </div>
            )}
            {!cargandoProductos && !errorProductos && productos.length === 0 && (
              <p className="ayuda-campo">No hay productos activos disponibles en el catálogo.</p>
            )}

            <div className="acciones-formulario">
              <button
                type="submit"
                className="boton primario"
                disabled={
                  cargando ||
                  cargandoProductos ||
                  Boolean(errorProductos) ||
                  productos.length === 0
                }
              >
                {cargando ? 'Actualizando…' : 'Agregar producto'}
              </button>
              <button
                type="button"
                className="boton secundario"
                onClick={() => void confirmarDetalle()}
                disabled={cargando}
              >
                Confirmar compra
              </button>
            </div>
          </form>
        )}
      </div>

      <footer className="modal-crud-pie">
        <button type="button" className="boton secundario" onClick={cerrar} disabled={cargando}>
          Cerrar detalle
        </button>
      </footer>
    </Modal>
  )
}
