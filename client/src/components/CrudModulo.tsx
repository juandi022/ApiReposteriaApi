import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { validarCampo, validarFormulario } from '../auth/validaciones'
import { mensajeError } from '../utils/formato'
import type { Opcion, Registro } from '../types'
import { CampoFormulario } from './CampoFormulario'
import {
  formularioInicial,
  normalizarValor,
  prepararCuerpo,
  reglaDeCampo,
  type ClaveRegistro,
  type DatosFormulario,
  type DefinicionCampo,
} from './definicionesCampo'
import { Modal } from './Modal'
import { AlertaValidacion } from './Validacion'

/** Opciones dinámicas (selects) indexadas por nombre de campo. */
export type OpcionesPorCampo = Record<string, Opcion[]>

/** Columna de la tabla de resultados del CRUD. */
export interface Columna {
  titulo: string
  clave: string | ((registro: Registro) => unknown)
  formato?: (valor: unknown, registro: Registro) => ReactNode
}

/** Contratos que debe cumplir el servicio de un módulo para usar el CRUD genérico. */
export interface ServicioCrud {
  listar: (filtros: Record<string, unknown>) => Promise<unknown> | unknown
  crear: (datos: Record<string, unknown>) => Promise<unknown> | unknown
  actualizar: (clave: ClaveRegistro, datos: Record<string, unknown>) => Promise<unknown> | unknown
  eliminar: (clave: ClaveRegistro) => Promise<unknown> | unknown
}

/** Botón extra por fila (más allá de Editar/Inactivar). */
export interface AccionCrud {
  etiqueta: string
  visible?: (registro: Registro) => boolean
  confirmar?: (registro: Registro) => string
  ejecutar?: (registro: Registro) => unknown | Promise<unknown>
}

export interface CrudModuloProps {
  titulo: string
  descripcion: string
  servicio: ServicioCrud
  campos: DefinicionCampo[]
  columnas: Columna[]
  clave: (registro: Registro) => ClaveRegistro
  nombreRegistro?: string
  genero?: 'masculino' | 'femenino'
  inicial?: DatosFormulario
  filtros?: DefinicionCampo[]
  acciones?: AccionCrud[]
  cargarOpciones?: () => Promise<OpcionesPorCampo> | OpcionesPorCampo
  transformar?: (respuesta: unknown, opciones: OpcionesPorCampo) => unknown
  puedeEditar?: (registro: Registro) => boolean
  puedeEliminar?: (registro: Registro) => boolean
  etiquetaRegistro?: (registro: Registro) => string
  /** Auméntalo desde el padre para forzar una recarga de la tabla. */
  refresco?: number
}

/**
 * Pantalla CRUD genérica: listado con filtros, acciones por registro y
 * formulario modal de alta/edición. Los módulos del sistema (compras,
 * proveedores, etc.) la configuran declarando campos, columnas y servicio.
 */
export function CrudModulo({
  titulo,
  descripcion,
  servicio,
  campos,
  columnas,
  clave,
  nombreRegistro = 'Registro',
  genero = 'masculino',
  inicial,
  filtros = [],
  acciones = [],
  cargarOpciones,
  transformar,
  puedeEditar,
  puedeEliminar,
  etiquetaRegistro,
  refresco = 0,
}: CrudModuloProps) {
  const valoresFiltroIniciales = useMemo(
    () => Object.fromEntries(filtros.map((filtro) => [filtro.nombre, filtro.valorInicial ?? ''])),
    [filtros],
  )
  const [filtrosActuales, setFiltrosActuales] = useState<DatosFormulario>(valoresFiltroIniciales)
  const [registros, setRegistros] = useState<Registro[]>([])
  const [opciones, setOpciones] = useState<OpcionesPorCampo>({})
  const [formulario, setFormulario] = useState<DatosFormulario>(
    inicial ?? formularioInicial(campos),
  )
  const [editando, setEditando] = useState<ClaveRegistro | null>(null)
  const [formularioAbierto, setFormularioAbierto] = useState(false)
  const [erroresCampos, setErroresCampos] = useState<Record<string, string>>({})
  const [cargando, setCargando] = useState(false)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const cargar = useCallback(
    async (parametros: Record<string, unknown> = {}) => {
      setCargando(true)
      setError('')
      try {
        const respuesta = await servicio.listar(parametros)
        const opcionesRespuesta: OpcionesPorCampo = cargarOpciones ? await cargarOpciones() : {}
        const lista = transformar ? transformar(respuesta, opcionesRespuesta) : respuesta
        setRegistros(Array.isArray(lista) ? (lista as Registro[]) : [])
        setOpciones(opcionesRespuesta)
      } catch (err) {
        setError(mensajeError(err))
        setRegistros([])
      } finally {
        setCargando(false)
      }
    },
    [servicio, cargarOpciones, transformar],
  )

  useEffect(() => {
    void cargar(filtrosActuales)
  }, [cargar, filtrosActuales, refresco])

  const cambiarCampo = (nombre: string, valor: string) => {
    setError('')
    setFormulario((actual) => ({ ...actual, [nombre]: valor }))
    if (erroresCampos[nombre]) {
      const definicion = campos.find((c) => c.nombre === nombre)
      const msg = definicion ? validarCampo(valor, reglaDeCampo(definicion)) : null
      setErroresCampos((actual) => {
        const copia = { ...actual }
        if (msg) copia[nombre] = msg
        else delete copia[nombre]
        return copia
      })
    }
  }

  const restablecerFormulario = () => {
    setEditando(null)
    setFormulario(inicial ?? formularioInicial(campos))
    setErroresCampos({})
    setError('')
  }

  const nuevo = () => {
    setAviso('')
    restablecerFormulario()
    setFormularioAbierto(true)
  }

  const editar = (registro: Registro) => {
    setEditando(clave(registro))
    setFormulario(
      Object.fromEntries(
        campos.map((campo) => [
          campo.nombre,
          campo.soloCrear ? '' : normalizarValor(campo, registro[campo.nombre]),
        ]),
      ),
    )
    setError('')
    setAviso('')
    setFormularioAbierto(true)
  }

  const cerrarFormulario = () => {
    setFormularioAbierto(false)
    restablecerFormulario()
  }

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault()
    setError('')
    setAviso('')

    const camposActivos = campos.filter(
      (campo) => !campo.auto && !(editando && campo.soloCrear) && !(!editando && campo.soloEdicion),
    )
    const reglas = Object.fromEntries(
      camposActivos.map((campo) => [campo.nombre, reglaDeCampo(campo)]),
    )
    const validacion = validarFormulario(formulario, reglas)
    setErroresCampos(validacion)
    if (Object.keys(validacion).length > 0) {
      return
    }

    setProcesando(true)
    try {
      const cuerpo = prepararCuerpo(campos, formulario, { crear: !editando })
      if (editando) await servicio.actualizar(editando, cuerpo)
      else await servicio.crear(cuerpo)
      setAviso(editando ? 'Registro actualizado correctamente.' : 'Registro creado correctamente.')
      setFormularioAbierto(false)
      restablecerFormulario()
      await cargar(filtrosActuales)
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const eliminar = async (registro: Registro) => {
    const nombre = etiquetaRegistro ? etiquetaRegistro(registro) : nombreRegistro
    if (!window.confirm(`¿Inactivar ${nombre}? El registro pasará a estado inactivo sin borrarse de la base de datos.`)) return
    setProcesando(true)
    setError('')
    setAviso('')
    try {
      const claveRegistro = clave(registro)
      await servicio.eliminar(claveRegistro)
      if (editando && JSON.stringify(editando) === JSON.stringify(claveRegistro)) {
        setFormularioAbierto(false)
        restablecerFormulario()
      }
      setAviso('Registro inactivado correctamente.')
      await cargar(filtrosActuales)
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const ejecutarAccion = async (accion: AccionCrud, registro: Registro) => {
    if (accion.confirmar && !window.confirm(accion.confirmar(registro))) return
    if (!accion.ejecutar) return
    setProcesando(true)
    setError('')
    setAviso('')
    try {
      const mensaje = await accion.ejecutar(registro)
      if (typeof mensaje === 'string') setAviso(mensaje)
      await cargar(filtrosActuales)
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const valorCelda = (columna: Columna, registro: Registro): ReactNode => {
    const valor =
      typeof columna.clave === 'function' ? columna.clave(registro) : registro[columna.clave]
    if (columna.formato) return columna.formato(valor, registro)
    return valor === undefined || valor === null || valor === '' ? '—' : String(valor)
  }

  const tituloFormulario = editando
    ? `Editar ${nombreRegistro}`
    : `${genero === 'femenino' ? 'Nueva' : 'Nuevo'} ${nombreRegistro}`

  return (
    <article className="tarjeta modulo-tarjeta">
      <header className="modulo-cabecera">
        <div>
          <h2>{titulo}</h2>
          <p>{descripcion}</p>
        </div>
        <button type="button" className="boton secundario" onClick={nuevo}>
          {genero === 'femenino' ? 'Nueva' : 'Nuevo'} {nombreRegistro}
        </button>
      </header>

      {aviso && !formularioAbierto && <p className="aviso">{aviso}</p>}
      {error && !formularioAbierto && <p className="error">{error}</p>}

      {filtros.length > 0 && (
        <div className="filtros">
          {filtros.map((filtro) => (
            <CampoFormulario
              key={filtro.nombre}
              prefijo={`filtro-${filtro.nombre}`}
              definicion={{ ...filtro, requerido: false }}
              valor={filtrosActuales[filtro.nombre] ?? ''}
              opciones={
                (filtro.opcionesKey ? opciones[filtro.opcionesKey] : undefined) ??
                filtro.opciones ??
                []
              }
              onChange={(nombre, valor) =>
                setFiltrosActuales((actual) => ({ ...actual, [nombre]: valor }))
              }
            />
          ))}
          <button
            type="button"
            className="boton enlace-boton"
            onClick={() => setFiltrosActuales(valoresFiltroIniciales)}
          >
            Limpiar filtros
          </button>
        </div>
      )}

      <div className="tabla-wrap">
        <table>
          <thead>
            <tr>
              {columnas.map((columna) => (
                <th key={columna.titulo} scope="col">{columna.titulo}</th>
              ))}
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan={columnas.length + 1} className="fila-vacia">Cargando…</td></tr>
            ) : registros.length === 0 ? (
              <tr><td colSpan={columnas.length + 1} className="fila-vacia">No hay registros para mostrar.</td></tr>
            ) : (
              registros.map((registro, indice) => (
                <tr key={Object.values(clave(registro)).join('-') || indice}>
                  {columnas.map((columna) => (
                    <td key={columna.titulo}>{valorCelda(columna, registro)}</td>
                  ))}
                  <td className="acciones-tabla">
                    {acciones
                      .filter((accion) => !accion.visible || accion.visible(registro))
                      .map((accion) => (
                        <button
                          key={accion.etiqueta}
                          type="button"
                          className="boton enlinea"
                          disabled={procesando}
                          onClick={() => void ejecutarAccion(accion, registro)}
                        >
                          {accion.etiqueta}
                        </button>
                      ))}
                    {(!puedeEditar || puedeEditar(registro)) && (
                      <button
                        type="button"
                        className="boton enlinea"
                        disabled={procesando}
                        onClick={() => editar(registro)}
                      >
                        Editar
                      </button>
                    )}
                    {(!puedeEliminar || puedeEliminar(registro)) && (
                      <button
                        type="button"
                        className="boton enlinea peligro"
                        disabled={procesando}
                        onClick={() => void eliminar(registro)}
                      >
                        Inactivar
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal
        abierto={formularioAbierto}
        onCerrar={cerrarFormulario}
        modulo={titulo}
        titulo={tituloFormulario}
        idTitulo="modal-crud-titulo"
        etiquetaCerrar="Cerrar formulario"
        ocupado={procesando}
      >
        <form onSubmit={guardar} noValidate>
          <div className="modal-crud-cuerpo">
            <AlertaValidacion error={error} errores={erroresCampos} />
            <div className="grid-formulario">
              {campos
                .filter((campo) => !(editando && campo.soloCrear))
                .map((campo) => (
                  <CampoFormulario
                    key={campo.nombre}
                    definicion={campo}
                    valor={formulario[campo.nombre] ?? ''}
                    error={erroresCampos[campo.nombre]}
                    opciones={
                      (campo.opcionesKey ? opciones[campo.opcionesKey] : undefined) ??
                      campo.opciones ??
                      []
                    }
                    onChange={cambiarCampo}
                  />
                ))}
            </div>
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
              {procesando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear registro'}
            </button>
          </footer>
        </form>
      </Modal>
    </article>
  )
}
