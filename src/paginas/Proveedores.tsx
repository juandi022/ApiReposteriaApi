import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Plus, RefreshCw, Search } from 'lucide-react'
import {
  actualizarProveedor,
  crearProveedor,
  eliminarProveedor,
  listarProveedores,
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
import type { Id, Registro } from '../tipos'
import { aId, mensajeError, opcionesDe, texto } from '../Utils/formato'
import './Proveedores.css'

const OPCIONES_ESTADO = opcionesDe('Activo', 'Inactivo')

const CAMPOS: DefinicionCampo[] = [
  { nombre: 'nombre', etiqueta: 'Nombre', tipo: 'text', requerido: true, minLength: 2, maxLength: 120 },
  { nombre: 'contacto', etiqueta: 'Contacto', tipo: 'text', maxLength: 120 },
  {
    nombre: 'telefono',
    etiqueta: 'Teléfono',
    tipo: 'text',
    tipoValidacion: 'telefono',
    maxLength: 20,
    placeholder: 'Ej. 9999-9999',
  },
  {
    nombre: 'correo',
    etiqueta: 'Correo electrónico',
    tipo: 'email',
    maxLength: 120,
    placeholder: 'proveedor@dominio.com',
  },
  { nombre: 'direccion', etiqueta: 'Dirección', tipo: 'text', maxLength: 255 },
  {
    nombre: 'estado',
    etiqueta: 'Estado',
    tipo: 'select',
    requerido: true,
    opciones: OPCIONES_ESTADO,
    valorInicial: 'Activo',
  },
]

const CAMPO_BUSQUEDA: DefinicionCampo = {
  nombre: 'busqueda',
  etiqueta: 'Buscar proveedor',
  tipo: 'search',
  placeholder: 'Nombre, contacto o correo',
}

const CAMPO_FILTRO_ESTADO: DefinicionCampo = {
  nombre: 'estado',
  etiqueta: 'Filtrar por estado',
  tipo: 'select',
  opciones: OPCIONES_ESTADO,
  placeholder: 'Todos los estados',
}

interface RespuestaOperacion {
  message?: string
  mensaje?: string
}

const listaDe = (respuesta: unknown): Registro[] =>
  Array.isArray(respuesta) ? (respuesta as Registro[]) : []

/** Módulo "Red de suministro → Proveedores" con búsqueda y reactivación. */
export function ProveedoresModulo() {
  const [proveedores, setProveedores] = useState<Registro[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState('')
  const [aviso, setAviso] = useState('')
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
      const respuesta = await listarProveedores({ estado: filtroEstado })
      setProveedores(listaDe(respuesta))
    } catch (err) {
      setProveedores([])
      setErrorCarga(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }, [filtroEstado])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const filtrados = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase('es')
    if (!termino) return proveedores
    return proveedores.filter((proveedor) =>
      [proveedor.nombre, proveedor.contacto, proveedor.correo].some((valor) =>
        texto(valor, '').toLocaleLowerCase('es').includes(termino),
      ),
    )
  }, [busqueda, proveedores])

  const abrirNuevo = () => {
    setEditando(null)
    setFormulario(formularioInicial(CAMPOS))
    setErrores({})
    setErrorFormulario('')
    setAviso('')
    setFormularioAbierto(true)
  }

  const abrirEdicion = (proveedor: Registro) => {
    setEditando(aId(proveedor.id_proveedor))
    setFormulario(
      Object.fromEntries(
        CAMPOS.map((campo) => [campo.nombre, normalizarValor(campo, proveedor[campo.nombre])]),
      ),
    )
    setErrores({})
    setErrorFormulario('')
    setAviso('')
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
        await actualizarProveedor(editando, cuerpo)
        setAviso(`Proveedor ${texto(formulario.nombre)} actualizado correctamente.`)
      } else {
        await crearProveedor(cuerpo)
        setAviso(`Proveedor ${texto(formulario.nombre)} creado correctamente.`)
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

  const inactivar = async (proveedor: Registro) => {
    if (
      !window.confirm(
        `¿Inactivar el proveedor ${texto(proveedor.nombre)}? Pasará al estado Inactivo sin borrarse de la base de datos.`,
      )
    ) {
      return
    }
    setProcesando(true)
    setError('')
    setAviso('')
    try {
      const respuesta = (await eliminarProveedor(
        aId(proveedor.id_proveedor),
      )) as RespuestaOperacion | null
      setAviso(respuesta?.message ?? respuesta?.mensaje ?? 'Proveedor inactivado correctamente.')
      await cargar()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const reactivar = async (proveedor: Registro) => {
    if (
      !window.confirm(
        `¿Reactivar el proveedor ${texto(proveedor.nombre)}? Volverá al estado Activo y podrá utilizarse en compras nuevas.`,
      )
    ) {
      return
    }
    setProcesando(true)
    setError('')
    setAviso('')
    try {
      await actualizarProveedor(aId(proveedor.id_proveedor), { estado: 'Activo' })
      setAviso(`Proveedor ${texto(proveedor.nombre)} reactivado correctamente.`)
      await cargar()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  return (
    <article className="tarjeta modulo-tarjeta">
      <header className="modulo-cabecera">
        <div>
          <h2>Proveedores</h2>
          <p>Organiza la información de los proveedores de la repostería.</p>
        </div>
        <div className="proveedores-cabecera-acciones">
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
            onClick={abrirNuevo}
            disabled={procesando}
          >
            <Plus size={15} /> Nuevo proveedor
          </button>
        </div>
      </header>

      <Alerta tipo="exito">{aviso}</Alerta>
      <Alerta>{error}</Alerta>
      {errorCarga ? (
        <div className="proveedores-error-carga">
          <Alerta>{errorCarga}</Alerta>
          <button
            type="button"
            className="boton secundario"
            onClick={() => void cargar()}
            disabled={cargando}
          >
            Reintentar carga
          </button>
        </div>
      ) : null}

      <div className="filtros">
        <CampoFormulario
          definicion={CAMPO_BUSQUEDA}
          valor={busqueda}
          prefijo="filtro-proveedores"
          onChange={(_, valor) => setBusqueda(valor)}
        />
        <CampoFormulario
          definicion={CAMPO_FILTRO_ESTADO}
          valor={filtroEstado}
          opciones={OPCIONES_ESTADO}
          prefijo="filtro-proveedores"
          onChange={(_, valor) => {
            setAviso('')
            setFiltroEstado(valor)
          }}
        />
        <button
          type="button"
          className="boton enlace-boton"
          onClick={() => {
            setBusqueda('')
            setFiltroEstado('')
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
              <th scope="col">Nombre</th>
              <th scope="col">Contacto</th>
              <th scope="col">Teléfono</th>
              <th scope="col">Correo</th>
              <th scope="col">Dirección</th>
              <th scope="col">Estado</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr><td colSpan={8} className="fila-vacia">Cargando proveedores…</td></tr>
            ) : errorCarga ? (
              <tr>
                <td colSpan={8} className="fila-vacia">
                  La lista no está disponible por un error de carga. Usa Reintentar carga.
                </td>
              </tr>
            ) : filtrados.length === 0 ? (
              <tr>
                <td colSpan={8} className="fila-vacia">
                  {proveedores.length === 0
                    ? 'No hay proveedores registrados con el estado seleccionado.'
                    : 'No hay proveedores que coincidan con la búsqueda.'}
                </td>
              </tr>
            ) : (
              filtrados.map((proveedor) => {
                const inactivo = proveedor.estado === 'Inactivo'
                return (
                  <tr key={texto(proveedor.id_proveedor)}>
                    <td>{texto(proveedor.id_proveedor)}</td>
                    <td>{texto(proveedor.nombre)}</td>
                    <td>{texto(proveedor.contacto)}</td>
                    <td>{texto(proveedor.telefono)}</td>
                    <td>{texto(proveedor.correo)}</td>
                    <td>{texto(proveedor.direccion)}</td>
                    <td><EtiquetaEstado valor={proveedor.estado} /></td>
                    <td className="acciones-tabla">
                      <button
                        type="button"
                        className="boton enlinea"
                        disabled={procesando}
                        onClick={() => abrirEdicion(proveedor)}
                      >
                        Editar
                      </button>
                      {inactivo ? (
                        <button
                          type="button"
                          className="boton enlinea"
                          disabled={procesando}
                          onClick={() => void reactivar(proveedor)}
                        >
                          Reactivar
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="boton enlinea peligro"
                          disabled={procesando}
                          onClick={() => void inactivar(proveedor)}
                        >
                          Inactivar
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {!cargando && !error && (
        <p className="ayuda-campo">
          <Search size={13} aria-hidden="true" /> Mostrando {filtrados.length} de {proveedores.length} proveedores.
        </p>
      )}

      <Modal
        abierto={formularioAbierto}
        onCerrar={cerrarFormulario}
        modulo="Proveedores"
        titulo={editando !== null ? 'Editar proveedor' : 'Nuevo proveedor'}
        idTitulo="modal-proveedor-titulo"
        etiquetaCerrar="Cerrar formulario de proveedor"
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
                  opciones={campo.nombre === 'estado' ? OPCIONES_ESTADO : []}
                  prefijo="proveedor"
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
              {procesando ? 'Guardando…' : editando !== null ? 'Guardar cambios' : 'Crear proveedor'}
            </button>
          </footer>
        </form>
      </Modal>
    </article>
  )
}
