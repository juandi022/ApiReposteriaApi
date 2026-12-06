import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus, RefreshCw } from 'lucide-react'
import {
  actualizarCompra,
  confirmarCompra,
  crearCompra,
  eliminarCompra,
  listarCompras,
  listarProveedores,
  obtenerCompra,
} from '../api'
import { validarFormulario } from '../auth/validaciones'
import { Alerta } from '../componentes/Alerta'
import { CampoFormulario } from '../componentes/CampoFormulario'
import {
  formularioInicial,
  normalizarValor,
  prepararCuerpo,
  reglaDeCampo,
  type DefinicionCampo,
} from '../componentes/definicionesCampo'
import { EtiquetaEstado } from '../componentes/EtiquetaEstado'
import { Modal } from '../componentes/Modal'
import { AlertaValidacion } from '../componentes/Validacion'
import { moneda } from '../Services/catalogoService'
import type { Id, Registro } from '../tipos'
import { aId, formatearFecha, mensajeError, opcionesDe, texto } from '../Utils/formato'
import { DetalleCompra, type CompraDetalle } from './DetalleCompra'
import './Compras.css'

const OPCIONES_ESTADO = opcionesDe('Borrador', 'Confirmada', 'Anulada')

const CAMPOS: DefinicionCampo[] = [
  {
    nombre: 'id_proveedor',
    etiqueta: 'Proveedor',
    tipo: 'select',
    requerido: true,
    ayuda: 'Solo se pueden usar proveedores activos.',
    placeholder: 'Selecciona un proveedor',
  },
  {
    nombre: 'numero_factura',
    etiqueta: 'Número de factura',
    tipo: 'text',
    requerido: true,
    minLength: 2,
    maxLength: 50,
  },
]

const FILTRO_ESTADO: DefinicionCampo = {
  nombre: 'estado',
  etiqueta: 'Estado',
  tipo: 'select',
  opciones: OPCIONES_ESTADO,
  placeholder: 'Todos los estados',
}

const FILTRO_PROVEEDOR: DefinicionCampo = {
  nombre: 'id_proveedor',
  etiqueta: 'Proveedor',
  tipo: 'select',
  placeholder: 'Todos los proveedores',
}

interface RespuestaOperacion {
  message?: string
  mensaje?: string
  correo_enviado?: boolean
}

const esBorrador = (compra: Registro) => compra.estado === 'Borrador'
const listaDe = (respuesta: unknown): Registro[] =>
  Array.isArray(respuesta) ? (respuesta as Registro[]) : []
const lineasDe = (compra: CompraDetalle | null): Registro[] =>
  compra && Array.isArray(compra.detalles) ? (compra.detalles as Registro[]) : []

/** Módulo "Abastecimiento → Compras" con mensajes y acciones específicas. */
export function ComprasModulo() {
  const [compras, setCompras] = useState<Registro[]>([])
  const [proveedores, setProveedores] = useState<Registro[]>([])
  const [filtroEstado, setFiltroEstado] = useState('')
  const [filtroProveedor, setFiltroProveedor] = useState('')
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState('')
  const [aviso, setAviso] = useState('')
  const [advertencia, setAdvertencia] = useState('')
  const [detalle, setDetalle] = useState<CompraDetalle | null>(null)
  const [formularioAbierto, setFormularioAbierto] = useState(false)
  const [editando, setEditando] = useState<Id | null>(null)
  const [formulario, setFormulario] = useState<Record<string, string>>(formularioInicial(CAMPOS))
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [errorFormulario, setErrorFormulario] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    setErrorCarga('')
    try {
      const [respuestaCompras, respuestaProveedores] = await Promise.all([
        listarCompras({ estado: filtroEstado, id_proveedor: filtroProveedor }),
        listarProveedores(),
      ])
      const listaProveedores = listaDe(respuestaProveedores)
      const nombres = new Map(
        listaProveedores.map((proveedor) => [String(proveedor.id_proveedor), texto(proveedor.nombre)]),
      )
      setProveedores(listaProveedores)
      setCompras(
        listaDe(respuestaCompras).map((compra) => ({
          ...compra,
          proveedorNombre: texto(
            (compra.proveedor as { nombre?: unknown } | undefined)?.nombre,
            nombres.get(String(compra.id_proveedor)) ?? `Proveedor #${texto(compra.id_proveedor)}`,
          ),
        })),
      )
    } catch (err) {
      setCompras([])
      setErrorCarga(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }, [filtroEstado, filtroProveedor])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const opcionesProveedores = useMemo(
    () =>
      proveedores.map((proveedor) => ({
        valor: aId(proveedor.id_proveedor),
        etiqueta: `${texto(proveedor.nombre)}${proveedor.estado === 'Inactivo' ? ' (inactivo)' : ''}`,
      })),
    [proveedores],
  )

  const opcionesProveedoresActivos = useMemo(
    () =>
      proveedores
        .filter((proveedor) => proveedor.estado !== 'Inactivo')
        .map((proveedor) => ({ valor: aId(proveedor.id_proveedor), etiqueta: texto(proveedor.nombre) })),
    [proveedores],
  )

  const limpiarMensajes = () => {
    setError('')
    setAviso('')
    setAdvertencia('')
  }

  const abrirNueva = () => {
    setEditando(null)
    setFormulario(formularioInicial(CAMPOS))
    setErrores({})
    setErrorFormulario('')
    setAviso('')
    setAdvertencia('')
    setFormularioAbierto(true)
  }

  const abrirEdicion = (compra: Registro) => {
    setEditando(aId(compra.id_compra))
    setFormulario(
      Object.fromEntries(
        CAMPOS.map((campo) => [campo.nombre, normalizarValor(campo, compra[campo.nombre])]),
      ),
    )
    setErrores({})
    setErrorFormulario('')
    setAviso('')
    setAdvertencia('')
    setFormularioAbierto(true)
  }

  const cerrarFormulario = () => {
    if (procesando) return
    setFormularioAbierto(false)
    setEditando(null)
    setFormulario(formularioInicial(CAMPOS))
    setErrores({})
    setErrorFormulario('')
  }

  const cambiarCampo = (nombre: string, valor: string) => {
    setErrorFormulario('')
    setFormulario((actual) => ({ ...actual, [nombre]: valor }))
    if (errores[nombre]) {
      setErrores((actual) => {
        const copia = { ...actual }
        delete copia[nombre]
        return copia
      })
    }
  }

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    setErrorFormulario('')
    const reglas = Object.fromEntries(CAMPOS.map((campo) => [campo.nombre, reglaDeCampo(campo)]))
    const validacion = validarFormulario(formulario, reglas)
    setErrores(validacion)
    if (Object.keys(validacion).length > 0) return

    setProcesando(true)
    try {
      const cuerpo = prepararCuerpo(CAMPOS, formulario, { crear: editando === null })
      if (editando !== null) {
        await actualizarCompra(editando, cuerpo)
        setAviso(`Compra ${texto(formulario.numero_factura)} actualizada correctamente.`)
      } else {
        await crearCompra(cuerpo)
        setAviso(
          `Compra ${texto(formulario.numero_factura)} creada correctamente en estado Borrador. Agrega productos desde "Ver detalle" antes de confirmarla.`,
        )
      }
      setFormularioAbierto(false)
      setEditando(null)
      setFormulario(formularioInicial(CAMPOS))
      await cargar()
    } catch (err) {
      setErrorFormulario(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const actualizarDetalle = useCallback(async (idCompra: Id) => {
    const respuesta = await obtenerCompra(idCompra)
    setDetalle((respuesta ?? null) as CompraDetalle | null)
  }, [])

  const recargarDetalle = useCallback(
    async (idCompra: Id) => {
      await actualizarDetalle(idCompra)
      await cargar()
    },
    [actualizarDetalle, cargar],
  )

  const verDetalle = async (compra: Registro) => {
    setProcesando(true)
    limpiarMensajes()
    try {
      await actualizarDetalle(aId(compra.id_compra))
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const anular = async (compra: Registro) => {
    if (
      !window.confirm(
        `¿Anular la compra ${texto(compra.numero_factura)}? Pasará al estado Anulada y ya no podrá editarse ni confirmarse. Esta acción no modifica el inventario.`,
      )
    ) {
      return
    }
    setProcesando(true)
    limpiarMensajes()
    try {
      const idCompra = aId(compra.id_compra)
      const respuesta = (await eliminarCompra(idCompra)) as RespuestaOperacion | null
      setAviso(respuesta?.message ?? respuesta?.mensaje ?? 'Compra anulada correctamente.')
      if (detalle && aId(detalle.id_compra) === idCompra) await actualizarDetalle(idCompra)
      await cargar()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const confirmar = async (compra: Registro) => {
    setProcesando(true)
    limpiarMensajes()
    try {
      const idCompra = aId(compra.id_compra)
      const respuestaDetalle = (await obtenerCompra(idCompra)) as CompraDetalle | null
      if (lineasDe(respuestaDetalle).length === 0) {
        setAdvertencia(
          `No puedes confirmar la compra ${texto(compra.numero_factura)} porque no tiene productos. Abre "Ver detalle" y agrega al menos una línea.`,
        )
        return
      }
      if (
        !window.confirm(
          `¿Confirmar la compra ${texto(compra.numero_factura)}? Pasará al estado Confirmada, se actualizará el inventario y se enviará un correo al proveedor.`,
        )
      ) {
        return
      }

      const respuesta = (await confirmarCompra(idCompra)) as RespuestaOperacion | null
      if (detalle && aId(detalle.id_compra) === idCompra) await actualizarDetalle(idCompra)
      if (respuesta?.correo_enviado === false) {
        setAdvertencia(
          respuesta.message ??
            'Compra confirmada e inventario actualizado, pero no se pudo enviar el correo.',
        )
      } else {
        setAviso(respuesta?.message ?? 'Compra confirmada correctamente.')
      }
      await cargar()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  return (
    <>
      <article className="tarjeta modulo-tarjeta">
        <header className="modulo-cabecera">
          <div>
            <h2>Compras</h2>
            <p>Registra compras a proveedores, administra sus productos y confirma el abastecimiento.</p>
          </div>
          <div className="compras-cabecera-acciones">
            <button
              type="button"
              className="boton secundario"
              onClick={() => void cargar()}
              disabled={cargando || procesando}
            >
              <RefreshCw size={15} /> {errorCarga ? 'Reintentar' : 'Actualizar'}
            </button>
            <button
              type="button"
              className="boton secundario"
              onClick={abrirNueva}
              disabled={procesando}
            >
              <Plus size={15} /> Nueva compra
            </button>
          </div>
        </header>

        <Alerta tipo="exito">{aviso}</Alerta>
        <Alerta>{error || errorCarga}</Alerta>
        {advertencia && !error && !errorCarga && (
          <div className="compras-advertencia" role="alert">
            {advertencia}
          </div>
        )}

        <div className="filtros">
          <CampoFormulario
            definicion={FILTRO_ESTADO}
            valor={filtroEstado}
            opciones={OPCIONES_ESTADO}
            prefijo="filtro-compras"
            onChange={(_, valor) => {
              setAviso('')
              setAdvertencia('')
              setFiltroEstado(valor)
            }}
          />
          <CampoFormulario
            definicion={FILTRO_PROVEEDOR}
            valor={filtroProveedor}
            opciones={opcionesProveedores}
            prefijo="filtro-compras"
            onChange={(_, valor) => {
              setAviso('')
              setAdvertencia('')
              setFiltroProveedor(valor)
            }}
          />
          <button
            type="button"
            className="boton enlace-boton"
            onClick={() => {
              setAviso('')
              setAdvertencia('')
              setFiltroEstado('')
              setFiltroProveedor('')
            }}
          >
            Limpiar filtros
          </button>
        </div>

        <div className="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Proveedor</th>
                <th scope="col">Factura</th>
                <th scope="col">Fecha</th>
                <th scope="col">Total</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {cargando ? (
                <tr><td colSpan={7} className="fila-vacia">Cargando compras…</td></tr>
              ) : errorCarga ? (
                <tr>
                  <td colSpan={7} className="fila-vacia">
                    La lista no está disponible por un error de carga. Usa el botón Reintentar.
                  </td>
                </tr>
              ) : compras.length === 0 ? (
                <tr><td colSpan={7} className="fila-vacia">No hay compras que coincidan con los filtros.</td></tr>
              ) : (
                compras.map((compra) => (
                  <tr key={texto(compra.id_compra)}>
                    <td>{texto(compra.id_compra)}</td>
                    <td>{texto(compra.proveedorNombre)}</td>
                    <td>{texto(compra.numero_factura)}</td>
                    <td>{formatearFecha(compra.fecha)}</td>
                    <td>{moneda(texto(compra.total, '0'))}</td>
                    <td><EtiquetaEstado valor={compra.estado} /></td>
                    <td className="acciones-tabla">
                      <button
                        type="button"
                        className="boton enlinea"
                        disabled={procesando}
                        onClick={() => void verDetalle(compra)}
                      >
                        Ver detalle
                      </button>
                      {esBorrador(compra) && (
                        <>
                          <button
                            type="button"
                            className="boton enlinea"
                            disabled={procesando}
                            onClick={() => void confirmar(compra)}
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            className="boton enlinea"
                            disabled={procesando}
                            onClick={() => abrirEdicion(compra)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="boton enlinea peligro"
                            disabled={procesando}
                            onClick={() => void anular(compra)}
                          >
                            Anular
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </article>

      <Modal
        abierto={formularioAbierto}
        onCerrar={cerrarFormulario}
        modulo="Compras"
        titulo={editando !== null ? 'Editar compra' : 'Nueva compra'}
        subtitulo="Las compras se registran en estado Borrador; el inventario solo cambia al confirmarlas."
        idTitulo="modal-compra-titulo"
        etiquetaCerrar="Cerrar formulario de compra"
        ocupado={procesando}
      >
        <form onSubmit={guardar} noValidate>
          <div className="modal-crud-cuerpo">
            <AlertaValidacion error={errorFormulario} errores={errores} />
            <div className="grid-formulario">
              {CAMPOS.map((campo) => (
                <CampoFormulario
                  key={campo.nombre}
                  definicion={campo}
                  valor={formulario[campo.nombre] ?? ''}
                  error={errores[campo.nombre]}
                  opciones={campo.nombre === 'id_proveedor' ? opcionesProveedoresActivos : []}
                  prefijo="compra"
                  onChange={cambiarCampo}
                />
              ))}
            </div>
            {!cargando && opcionesProveedoresActivos.length === 0 && !error && (
              <p className="ayuda-campo">No hay proveedores activos disponibles.</p>
            )}
          </div>
          <footer className="modal-crud-pie">
            <button
              type="button"
              className="boton secundario"
              onClick={cerrarFormulario}
              disabled={procesando}
            >
              Cancelar
            </button>
            <button type="submit" className="boton primario" disabled={procesando}>
              {procesando ? 'Guardando…' : editando !== null ? 'Guardar cambios' : 'Crear compra'}
            </button>
          </footer>
        </form>
      </Modal>

      {detalle && (
        <DetalleCompra
          compra={detalle}
          onCerrar={() => setDetalle(null)}
          onRecargar={recargarDetalle}
        />
      )}
    </>
  )
}
