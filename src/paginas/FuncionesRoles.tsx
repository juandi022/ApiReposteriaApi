import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { KeyRound, Pencil, Plus, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import {
  actualizarFuncionRol,
  crearFuncionRol,
  eliminarFuncionRol,
  listarFunciones,
  listarFuncionesRoles,
  listarRoles,
  type FuncionApi,
  type FuncionRolApi,
} from '../api'
import { validarFormulario, type ReglaCampo } from '../auth/validaciones'
import { Alerta } from '../componentes/Alerta'
import { CampoFormulario } from '../componentes/CampoFormulario'
import { normalizarValor, type DefinicionCampo } from '../componentes/definicionesCampo'
import { EtiquetaEstado } from '../componentes/EtiquetaEstado'
import { Modal } from '../componentes/Modal'
import { AlertaValidacion } from '../componentes/Validacion'
import type { RolApi } from '../interfaces/Usuario'
import { formatearFechaHora, mensajeError, texto } from '../Utils/formato'
import './FuncionesRoles.css'

const OPCIONES_ESTADO = [
  { valor: 'ACT', etiqueta: 'Activo' },
  { valor: 'INA', etiqueta: 'Inactivo' },
]

const CAMPO_ROL: DefinicionCampo = {
  nombre: 'rolescod',
  etiqueta: 'Rol',
  tipo: 'select',
  requerido: true,
  placeholder: 'Selecciona un rol',
}

const CAMPO_FUNCION: DefinicionCampo = {
  nombre: 'fncod',
  etiqueta: 'Función',
  tipo: 'select',
  requerido: true,
  placeholder: 'Selecciona una función',
}

const CAMPO_ESTADO: DefinicionCampo = {
  nombre: 'fnrolest',
  etiqueta: 'Estado',
  tipo: 'select',
  requerido: true,
  opciones: OPCIONES_ESTADO,
  valorInicial: 'ACT',
}

const CAMPO_EXPIRA: DefinicionCampo = {
  nombre: 'fnexp',
  etiqueta: 'Expiración',
  tipo: 'datetime-local',
  ayuda: 'Opcional. Si se deja vacío, la asignación no expira por fecha.',
}

const CAMPO_BUSQUEDA: DefinicionCampo = {
  nombre: 'busqueda',
  etiqueta: 'Buscar',
  tipo: 'search',
  placeholder: 'Rol, función o descripción',
}

const CAMPO_FILTRO_ROL: DefinicionCampo = {
  nombre: 'rol',
  etiqueta: 'Filtrar por rol',
  tipo: 'select',
  placeholder: 'Todos los roles',
}

const CAMPO_FILTRO_ESTADO: DefinicionCampo = {
  nombre: 'estado',
  etiqueta: 'Filtrar por estado',
  tipo: 'select',
  placeholder: 'Todos los estados',
  opciones: OPCIONES_ESTADO,
}

const REGLAS: Record<string, ReglaCampo> = {
  rolescod: { etiqueta: 'Rol', requerido: true, tipo: 'seleccion' },
  fncod: { etiqueta: 'Función', requerido: true, tipo: 'seleccion' },
  fnrolest: { etiqueta: 'Estado', requerido: true, tipo: 'seleccion' },
  fnexp: { etiqueta: 'Expiración', tipo: 'fecha-hora' },
}

interface Borrador {
  rolescod: string
  fncod: string
  fnrolest: string
  fnexp: string
}

interface ClaveAsignacion {
  rolescod: string
  fncod: string
}

const BORRADOR_VACIO: Borrador = {
  rolescod: '',
  fncod: '',
  fnrolest: 'ACT',
  fnexp: '',
}

const estadoVisible = (valor: string | null | undefined) =>
  valor === 'INA' ? 'Inactivo' : 'Activo'

const estadoCodigo = (valor: string | null | undefined) =>
  valor === 'INA' ? 'INA' : 'ACT'

export function FuncionesRolesModulo() {
  const [funciones, setFunciones] = useState<FuncionApi[]>([])
  const [roles, setRoles] = useState<RolApi[]>([])
  const [asignaciones, setAsignaciones] = useState<FuncionRolApi[]>([])
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState('')
  const [aviso, setAviso] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtroRol, setFiltroRol] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [modalAbierto, setModalAbierto] = useState(false)
  const [editando, setEditando] = useState<ClaveAsignacion | null>(null)
  const [borrador, setBorrador] = useState<Borrador>(BORRADOR_VACIO)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [errorFormulario, setErrorFormulario] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    setErrorCarga('')
    try {
      const [listaFunciones, listaRoles, listaAsignaciones] = await Promise.all([
        listarFunciones(),
        listarRoles(),
        listarFuncionesRoles(),
      ])
      setFunciones(listaFunciones ?? [])
      setRoles(listaRoles ?? [])
      setAsignaciones(listaAsignaciones ?? [])
    } catch (err) {
      setFunciones([])
      setRoles([])
      setAsignaciones([])
      setErrorCarga(mensajeError(err))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargar()
  }, [cargar])

  const rolesPorCodigo = useMemo(
    () => new Map(roles.map((rol) => [rol.rolescod, rol])),
    [roles],
  )

  const funcionesPorCodigo = useMemo(
    () => new Map(funciones.map((funcion) => [funcion.fncod, funcion])),
    [funciones],
  )

  const opcionesRoles = useMemo(
    () =>
      roles.map((rol) => ({
        valor: rol.rolescod,
        etiqueta: `${rol.rolescod} — ${rol.rolesdsc}${rol.rolesest === 'INA' ? ' (inactivo)' : ''}`,
      })),
    [roles],
  )

  const opcionesFunciones = useMemo(
    () =>
      funciones.map((funcion) => ({
        valor: funcion.fncod,
        etiqueta: `${funcion.fncod} — ${funcion.fndsc}`,
      })),
    [funciones],
  )

  const funcionesDisponibles = useMemo(() => {
    if (!borrador.rolescod) return opcionesFunciones
    const ocupadas = new Set(
      asignaciones
        .filter(
          (asignacion) =>
            asignacion.rolescod === borrador.rolescod && asignacion.fnrolest !== 'INA',
        )
        .map((asignacion) => asignacion.fncod),
    )
    return opcionesFunciones.filter((opcion) => !ocupadas.has(String(opcion.valor)))
  }, [asignaciones, borrador.rolescod, opcionesFunciones])

  const filas = useMemo(
    () =>
      asignaciones
        .map((asignacion) => ({
          ...asignacion,
          rolNombre: rolesPorCodigo.get(asignacion.rolescod)?.rolesdsc ?? asignacion.rolescod,
          funcionNombre:
            funcionesPorCodigo.get(asignacion.fncod)?.fndsc ?? asignacion.fncod,
        }))
        .sort((a, b) =>
          `${a.rolNombre} ${a.funcionNombre}`.localeCompare(
            `${b.rolNombre} ${b.funcionNombre}`,
            'es',
          ),
        ),
    [asignaciones, funcionesPorCodigo, rolesPorCodigo],
  )

  const filtradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase()
    return filas.filter((fila) => {
      if (filtroRol && fila.rolescod !== filtroRol) return false
      if (filtroEstado && estadoCodigo(fila.fnrolest) !== filtroEstado) return false
      if (!termino) return true
      return `${fila.rolescod} ${fila.rolNombre} ${fila.fncod} ${fila.funcionNombre}`
        .toLowerCase()
        .includes(termino)
    })
  }, [busqueda, filas, filtroEstado, filtroRol])

  const activas = asignaciones.filter(
    (asignacion) => asignacion.fnrolest !== 'INA',
  ).length
  const rolesAsignados = new Set(
    asignaciones
      .filter((asignacion) => asignacion.fnrolest !== 'INA')
      .map((asignacion) => asignacion.rolescod),
  ).size

  const limpiarFiltros = () => {
    setBusqueda('')
    setFiltroRol('')
    setFiltroEstado('')
  }

  const abrirNueva = () => {
    setEditando(null)
    setBorrador(BORRADOR_VACIO)
    setErrores({})
    setErrorFormulario('')
    setAviso('')
    setModalAbierto(true)
  }

  const abrirEdicion = (asignacion: FuncionRolApi) => {
    setEditando({ rolescod: asignacion.rolescod, fncod: asignacion.fncod })
    setBorrador({
      rolescod: asignacion.rolescod,
      fncod: asignacion.fncod,
      fnrolest: asignacion.fnrolest ?? 'ACT',
      fnexp: normalizarValor(CAMPO_EXPIRA, asignacion.fnexp),
    })
    setErrores({})
    setErrorFormulario('')
    setAviso('')
    setModalAbierto(true)
  }

  const cerrarModal = () => {
    if (guardando) return
    setModalAbierto(false)
    setEditando(null)
    setBorrador(BORRADOR_VACIO)
    setErrores({})
    setErrorFormulario('')
  }

  const cambiarCampo = (nombre: string, valor: string) => {
    setErrorFormulario('')
    setBorrador((actual) => {
      const siguiente = { ...actual, [nombre]: valor }
      if (nombre === 'rolescod' && !editando) {
        const yaAsignada = asignaciones.some(
          (asignacion) =>
            asignacion.rolescod === valor &&
            asignacion.fncod === actual.fncod &&
            asignacion.fnrolest !== 'INA',
        )
        if (yaAsignada) siguiente.fncod = ''
      }
      return siguiente
    })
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
    const validacion = validarFormulario(borrador, REGLAS)

    if (!editando && borrador.rolescod && borrador.fncod) {
      const duplicada = asignaciones.some(
        (asignacion) =>
          asignacion.rolescod === borrador.rolescod &&
          asignacion.fncod === borrador.fncod &&
          asignacion.fnrolest !== 'INA',
      )
      if (duplicada) {
        validacion.fncod = 'Esta función ya está asignada al rol seleccionado.'
      }
    }

    setErrores(validacion)
    if (Object.keys(validacion).length > 0) return

    setGuardando(true)
    try {
      const fnexp = borrador.fnexp ? new Date(borrador.fnexp).toISOString() : null
      if (editando) {
        const respuesta = await actualizarFuncionRol(editando.rolescod, editando.fncod, {
          fnrolest: borrador.fnrolest,
          fnexp,
        })
        setAviso(respuesta?.mensaje ?? 'Asignación actualizada correctamente.')
      } else {
        const respuesta = await crearFuncionRol({
          rolescod: borrador.rolescod,
          fncod: borrador.fncod,
          fnrolest: borrador.fnrolest,
          fnexp,
        })
        setAviso(respuesta?.mensaje ?? 'Asignación creada correctamente.')
      }
      setModalAbierto(false)
      setEditando(null)
      setBorrador(BORRADOR_VACIO)
      await cargar()
    } catch (err) {
      setErrorFormulario(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  const alternarEstado = async (asignacion: FuncionRolApi) => {
    const activa = asignacion.fnrolest !== 'INA'
    if (
      activa &&
      !window.confirm(
        `¿Inactivar la función ${texto(asignacion.fncod)} del rol ${texto(asignacion.rolescod)}?`,
      )
    ) {
      return
    }
    setProcesando(true)
    setError('')
    setAviso('')
    try {
      if (activa) {
        await eliminarFuncionRol(asignacion.rolescod, asignacion.fncod)
        setAviso('Asignación inactivada correctamente.')
      } else {
        await actualizarFuncionRol(asignacion.rolescod, asignacion.fncod, {
          fnrolest: 'ACT',
        })
        setAviso('Asignación reactivada correctamente.')
      }
      await cargar()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  return (
    <article className="tarjeta modulo-tarjeta funciones-roles-modulo">
      <header className="modulo-cabecera">
        <div>
          <h2>Funciones y roles</h2>
          <p>Consulta y administra qué funciones tiene asignadas cada rol.</p>
        </div>
        <div className="funciones-roles-cabecera-acciones">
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
            disabled={cargando || procesando}
          >
            <Plus size={15} /> Nueva asignación
          </button>
        </div>
      </header>

      <div className="funciones-roles-resumen">
        <div>
          <ShieldCheck size={18} />
          <span>Asignaciones activas</span>
          <strong>{activas}</strong>
        </div>
        <div>
          <Users size={18} />
          <span>Roles con funciones</span>
          <strong>{rolesAsignados}</strong>
        </div>
        <div>
          <KeyRound size={18} />
          <span>Funciones registradas</span>
          <strong>{funciones.length}</strong>
        </div>
      </div>

      {aviso && <p className="aviso">{aviso}</p>}
      {(error || errorCarga) && <Alerta>{error || errorCarga}</Alerta>}

      <div className="filtros">
        <CampoFormulario
          definicion={CAMPO_BUSQUEDA}
          valor={busqueda}
          onChange={(_, valor) => setBusqueda(valor)}
          prefijo="filtro-asignacion"
        />
        <CampoFormulario
          definicion={CAMPO_FILTRO_ROL}
          valor={filtroRol}
          onChange={(_, valor) => setFiltroRol(valor)}
          opciones={opcionesRoles}
          prefijo="filtro-asignacion"
        />
        <CampoFormulario
          definicion={CAMPO_FILTRO_ESTADO}
          valor={filtroEstado}
          onChange={(_, valor) => setFiltroEstado(valor)}
          opciones={OPCIONES_ESTADO}
          prefijo="filtro-asignacion"
        />
        <button type="button" className="boton enlace-boton" onClick={limpiarFiltros}>
          Limpiar filtros
        </button>
      </div>

      <div className="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Rol</th>
              <th scope="col">Función</th>
              <th scope="col">Estado</th>
              <th scope="col">Expiración</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={5} className="fila-vacia">Cargando asignaciones…</td>
              </tr>
            ) : errorCarga ? (
              <tr>
                <td colSpan={5} className="fila-vacia">
                  La lista no está disponible por un error de carga. Usa el botón Reintentar.
                </td>
              </tr>
            ) : filtradas.length === 0 ? (
              <tr>
                <td colSpan={5} className="fila-vacia">
                  No hay asignaciones que coincidan con los filtros.
                </td>
              </tr>
            ) : (
              filtradas.map((fila) => {
                const activa = fila.fnrolest !== 'INA'
                return (
                  <tr key={`${fila.rolescod}-${fila.fncod}`}>
                    <td>
                      <div className="funciones-roles-detalle">
                        <strong>{fila.rolNombre}</strong>
                        <span>{fila.rolescod}</span>
                      </div>
                    </td>
                    <td>
                      <div className="funciones-roles-detalle">
                        <strong>{fila.funcionNombre}</strong>
                        <span>{fila.fncod}</span>
                      </div>
                    </td>
                    <td>
                      <EtiquetaEstado valor={estadoVisible(fila.fnrolest)} />
                    </td>
                    <td>{formatearFechaHora(fila.fnexp)}</td>
                    <td className="acciones-tabla">
                      <button
                        type="button"
                        className="boton enlinea"
                        onClick={() => abrirEdicion(fila)}
                        disabled={procesando}
                      >
                        <Pencil size={13} /> Editar
                      </button>
                      <button
                        type="button"
                        className={`boton enlinea${activa ? ' peligro' : ''}`}
                        onClick={() => void alternarEstado(fila)}
                        disabled={procesando}
                      >
                        {activa ? 'Inactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="funciones-roles-pie">
        Mostrando {filtradas.length} de {asignaciones.length} asignaciones.
      </p>

      <Modal
        abierto={modalAbierto}
        onCerrar={cerrarModal}
        modulo="Funciones y roles"
        titulo={editando ? 'Editar asignación' : 'Nueva asignación'}
        subtitulo={
          editando
            ? 'El rol y la función no se pueden cambiar; puedes ajustar el estado y la expiración.'
            : 'Selecciona un rol y una función para crear la asignación.'
        }
        idTitulo="modal-asignacion-titulo"
        etiquetaCerrar="Cerrar formulario de asignación"
        ocupado={guardando}
      >
        <form onSubmit={guardar} noValidate>
          <div className="modal-crud-cuerpo">
            <AlertaValidacion error={errorFormulario} errores={errores} />
            <div className="grid-formulario">
              <CampoFormulario
                definicion={CAMPO_ROL}
                valor={borrador.rolescod}
                onChange={cambiarCampo}
                opciones={opcionesRoles}
                deshabilitado={Boolean(editando)}
                error={errores.rolescod}
                prefijo="asignacion"
              />
              <CampoFormulario
                definicion={CAMPO_FUNCION}
                valor={borrador.fncod}
                onChange={cambiarCampo}
                opciones={editando ? opcionesFunciones : funcionesDisponibles}
                deshabilitado={Boolean(editando)}
                error={errores.fncod}
                prefijo="asignacion"
              />
              <CampoFormulario
                definicion={CAMPO_ESTADO}
                valor={borrador.fnrolest}
                onChange={cambiarCampo}
                opciones={OPCIONES_ESTADO}
                error={errores.fnrolest}
                prefijo="asignacion"
              />
              <CampoFormulario
                definicion={CAMPO_EXPIRA}
                valor={borrador.fnexp}
                onChange={cambiarCampo}
                error={errores.fnexp}
                prefijo="asignacion"
              />
            </div>
            {!editando && borrador.rolescod && funcionesDisponibles.length === 0 && (
              <p className="funciones-roles-nota">
                Este rol ya tiene todas las funciones activas asignadas.
              </p>
            )}
          </div>

          <footer className="modal-crud-pie">
            <button
              type="button"
              className="boton secundario"
              onClick={cerrarModal}
              disabled={guardando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="boton primario"
              disabled={guardando || (!editando && funcionesDisponibles.length === 0)}
            >
              {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear asignación'}
            </button>
          </footer>
        </form>
      </Modal>
    </article>
  )
}
