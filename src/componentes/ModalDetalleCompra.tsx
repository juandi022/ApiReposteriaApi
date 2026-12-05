import { useEffect, useState, type FormEvent } from 'react'
import {
  agregarDetalleCompra,
  confirmarCompra,
  eliminarDetalleCompra,
  listarProductos,
} from '../api'
import { type ReglaCampo } from '../auth/validaciones'
import { useFormularioValidado } from '../hooks/useFormularioValidado'
import { aId, mensajeError, texto, textoOpcion } from '../Utils/formato'
import type { Id, Opcion, Registro } from '../tipos'
import { CampoFormulario } from './CampoFormulario'
import { Modal } from './Modal'
import { AlertaValidacion } from './Validacion'

/** Compra con su proveedor y detalles, tal como la devuelve GET /compras/compra. */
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
  id_producto: {
    etiqueta: 'Producto',
    requerido: true,
    tipo: 'seleccion',
  },
  cantidad: {
    etiqueta: 'Cantidad',
    requerido: true,
    tipo: 'entero',
    min: 1,
  },
  costo_unitario: {
    etiqueta: 'Costo unitario',
    requerido: true,
    tipo: 'numero',
    min: 0,
    exclusivoMin: true,
  },
}

const soloBorrador = (compra: Registro): boolean => compra.estado === 'Borrador'

interface ModalDetalleCompraProps {
  compra: CompraDetalle
  onCerrar: () => void
  /** Recarga el detalle y la lista del padre tras cualquier cambio. */
  onRecargar: (idCompra: Id) => Promise<void>
}

/**
 * Ventana de detalle de una compra: totales, productos incluidos y
 * formulario para agregar o quitar líneas mientras esté en "Borrador".
 */
export function ModalDetalleCompra({ compra, onCerrar, onRecargar }: ModalDetalleCompraProps) {
  const [productos, setProductos] = useState<Opcion[]>([])
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const { datos, errores, cambiarCampo, validar, reiniciar } = useFormularioValidado(
    INICIAL_DETALLE,
    () => REGLAS_DETALLE,
  )

  useEffect(() => {
    listarProductos()
      .then((respuesta) => {
        const lista = Array.isArray(respuesta) ? (respuesta as Registro[]) : []
        setProductos(
          lista.map((producto) => ({
            valor: aId(producto.id_producto),
            etiqueta: `${texto(producto.nombre)} · stock ${texto(producto.stock)}`,
          })),
        )
      })
      .catch((err: unknown) => setError(mensajeError(err)))
  }, [])

  const recargar = () => onRecargar(aId(compra.id_compra))

  const agregarProducto = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    setError('')
    if (!validar()) return

    setCargando(true)
    setError('')
    setAviso('')
    try {
      await agregarDetalleCompra(aId(compra.id_compra), {
        id_producto: Number(datos.id_producto),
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
        `¿Quitar ${texto(item.producto, `el producto ${texto(item.id_producto)}`)} de esta compra? El registro pasará a estado inactivo.`,
      )
    )
      return
    setCargando(true)
    setError('')
    setAviso('')
    try {
      await eliminarDetalleCompra(aId(compra.id_compra), aId(item.id_detalle_compra))
      await recargar()
      setAviso(
        'Producto quitado de la compra (queda inactivo como histórico). El backend recalculó los totales.',
      )
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  const confirmarDetalle = async () => {
    if (
      !window.confirm(
        '¿Confirmar esta compra? El inventario se actualizará y se enviará un correo al proveedor.',
      )
    )
      return
    setCargando(true)
    setError('')
    setAviso('')
    try {
      const respuesta = await confirmarCompra(aId(compra.id_compra))
      await recargar()
      setAviso(texto(respuesta?.message, 'Compra confirmada correctamente.'))
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }

  const detalles: Registro[] = Array.isArray(compra.detalles)
    ? (compra.detalles as Registro[])
    : []

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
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

        <div className="totales-compra">
          <div><span>Subtotal</span><strong>{texto(compra.subtotal, '0.00')}</strong></div>
          <div><span>Impuesto</span><strong>{texto(compra.impuesto, '0.00')}</strong></div>
          <div><span>Total</span><strong>{texto(compra.total, '0.00')}</strong></div>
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
                    <td>{texto(item.producto || textoOpcion(productos, item.id_producto))}</td>
                    <td>{texto(item.cantidad)}</td>
                    <td>{texto(item.costo_unitario)}</td>
                    <td>{texto(item.subtotal)}</td>
                    <td className="acciones-tabla">
                      <button
                        type="button"
                        className="boton enlinea peligro"
                        disabled={texto(compra.estado) !== 'Borrador' || cargando}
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
                opciones={productos}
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
            {productos.length === 0 && (
              <p className="ayuda-campo">No hay productos activos disponibles en el catálogo.</p>
            )}
            <div className="acciones-formulario">
              <button type="submit" className="boton primario" disabled={cargando}>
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
        <button type="button" className="boton secundario" onClick={onCerrar} disabled={cargando}>
          Cerrar detalle
        </button>
      </footer>
    </Modal>
  )
}
