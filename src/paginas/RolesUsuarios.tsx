import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { KeyRound, Pencil, Plus, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import { validarFormulario, type ReglaCampo } from '../auth/validaciones'
import { ROL_ADMINISTRADOR } from '../auth/roles'
import { Alerta } from '../componentes/Alerta'
import { CampoFormulario } from '../componentes/CampoFormulario'
import { normalizarValor, type DefinicionCampo } from '../componentes/definicionesCampo'
import { EtiquetaEstado } from '../componentes/EtiquetaEstado'
import { Modal } from '../componentes/Modal'
import { AlertaValidacion } from '../componentes/Validacion'
import type { AsignacionRol, RolApi, UsuarioApi } from '../interfaces/Usuario'
import { usuarioService } from '../Services/usuarioService'
import { formatearFechaHora, mensajeError, texto } from '../Utils/formato'
import './RolesUsuarios.css'

const OPCIONES_ESTADO = [
  { valor: 'ACT', etiqueta: 'Activo' },
  { valor: 'INA', etiqueta: 'Inactivo' },
]

const CAMPO_USUARIO: DefinicionCampo = {
  nombre: 'usercod',
  etiqueta: 'Usuario',
  tipo: 'select',
  requerido: true,
  placeholder: 'Selecciona un usuario',
}

const CAMPO_ROL: DefinicionCampo = {
  nombre: 'rolescod',
  etiqueta: 'Rol',
  tipo: 'select',
  requerido: true,
  placeholder: 'Selecciona un rol',
}

const CAMPO_ESTADO: DefinicionCampo = {
  nombre: 'roleuserest',
  etiqueta: 'Estado',
  tipo: 'select',
  requerido: true,
  opciones: OPCIONES_ESTADO,
  valorInicial: 'ACT',
}

const CAMPO_FECHA_ASIGNACION: DefinicionCampo = {
  nombre: 'roleuserfch',
  etiqueta: 'Fecha de asignación',
  tipo: 'datetime-local',
  ayuda: 'Opcional. Se propone la fecha actual; puedes cambiarla o vaciarla.',
}

const CAMPO_EXPIRACION: DefinicionCampo = {
  nombre: 'roleuserexp',
  etiqueta: 'Expiración',
  tipo: 'datetime-local',
  ayuda: 'Opcional. Sin fecha, la asignación no expira por tiempo.',
}

const CAMPO_BUSQUEDA: DefinicionCampo = {
  nombre: 'busqueda',
  etiqueta: 'Buscar',
  tipo: 'search',
  placeholder: 'Usuario, correo o rol',
}

const CAMPO_FILTRO_USUARIO: DefinicionCampo = {
  nombre: 'usuario',
  etiqueta: 'Filtrar por usuario',
  tipo: 'select',
  placeholder: 'Todos los usuarios',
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
  usercod: { etiqueta: 'Usuario', requerido: true, tipo: 'seleccion' },
  rolescod: { etiqueta: 'Rol', requerido: true, tipo: 'seleccion' },
  roleuserest: { etiqueta: 'Estado', requerido: true, tipo: 'seleccion' },
  roleuserfch: { etiqueta: 'Fecha de asignación', tipo: 'fecha-hora' },
  roleuserexp: { etiqueta: 'Expiración', tipo: 'fecha-hora' },
}

interface Borrador {
  usercod: string
  rolescod: string
  roleuserest: string
  roleuserfch: string
  roleuserexp: string
}

interface ClaveAsignacion {
  usercod: number
  rolescod: string
}

const ahoraLocal = () => {
  const fecha = new Date()
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 16)
}

const borradorVacio = (): Borrador => ({
  usercod: '',
  rolescod: '',
  roleuserest: 'ACT',
  roleuserfch: ahoraLocal(),
  roleuserexp: '',
})

const estadoVisible = (valor: string | null | undefined) =>
  valor === 'INA' ? 'Inactivo' : 'Activo'

const estadoCodigo = (valor: string | null | undefined) =>
  valor === 'INA' ? 'INA' : 'ACT'

const fechaVencida = (valor: string | null | undefined) => {
  if (!valor) return false
  const fecha = new Date(valor)
  return !Number.isNaN(fecha.getTime()) && fecha.getTime() <= Date.now()
}

const aIso = (valor: string) => {
  if (!valor) return null
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString()
}

export function RolesUsuariosModulo() {
  const [usuarios, setUsuarios] = useState<UsuarioApi[]>([])
  const [roles, setRoles] = useState<RolApi[]>([])
  const [asignaciones, setAsignaciones] = useState<AsignacionRol[]>([])
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [errorCarga, setErrorCarga] = useState('')
  const [aviso, setAviso] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtroUsuario, setFiltroUsuario] = useState('')
  const [filtroRol, setFiltroRol] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [modalAbierto, setModalAbierto] = useState(false)
  const [editando, setEditando] = useState<ClaveAsignacion | null>(null)
  const [borrador, setBorrador] = useState<Borrador>(borradorVacio)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [errorFormulario, setErrorFormulario] = useState('')
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    setErrorCarga('')
    try {
      const [listaUsuarios, listaRoles, listaAsignaciones] = await Promise.all([
        usuarioService.listar(),
        usuarioService.roles(),
        usuarioService.asignaciones(),
      ])
      setUsuarios(listaUsuarios ?? [])
      setRoles(listaRoles ?? [])
      setAsignaciones(listaAsignaciones ?? [])
    } catch (err) {
      setUsuarios([])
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

  const usuariosPorCodigo = useMemo(
    () => new Map(usuarios.map((usuario) => [Number(usuario.usercod), usuario])),
    [usuarios],
  )

  const rolesPorCodigo = useMemo(
    () => new Map(roles.map((rol) => [rol.rolescod, rol])),
    [roles],
  )

  const opcionesUsuarios = useMemo(
    () =>
      usuarios.map((usuario) => ({
        valor: usuario.usercod,
        etiqueta: `${usuario.username} — ${usuario.useremail}${
          usuario.userest === 'INA' ? ' (inactivo)' : ''
        }`,
      })),
    [usuarios],
  )

  const opcionesRoles = useMemo(
    () =>
      roles.map((rol) => ({
        valor: rol.rolescod,
        etiqueta: `${rol.rolescod} — ${rol.rolesdsc}${
          rol.rolesest === 'INA' ? ' (inactivo)' : ''
        }`,
      })),
    [roles],
  )

  const opcionesRolesActivos = useMemo(
    () =>
      roles
        .filter((rol) => rol.rolesest !== 'INA')
        .map((rol) => ({
          valor: rol.rolescod,
          etiqueta: `${rol.rolescod} — ${rol.rolesdsc}`,
        })),
    [roles],
  )

  const rolesDisponibles = useMemo(() => {
    if (!borrador.usercod) return opcionesRolesActivos
    const ocupados = new Set(
      asignaciones
        .filter(
          (asignacion) =>
            Number(asignacion.usercod) === Number(borrador.usercod) &&
            estadoCodigo(asignacion.roleuserest) === 'ACT',
        )
        .map((asignacion) => asignacion.rolescod),
    )
    return opcionesRolesActivos.filter((opcion) => !ocupados.has(String(opcion.valor)))
  }, [asignaciones, borrador.usercod, opcionesRolesActivos])

  const filas = useMemo(
    () =>
      asignaciones
        .map((asignacion) => {
          const usuario = usuariosPorCodigo.get(Number(asignacion.usercod))
          const rol = rolesPorCodigo.get(asignacion.rolescod)
          return {
            ...asignacion,
            usuarioNombre: usuario?.username ?? `Usuario #${asignacion.usercod}`,
            usuarioEmail: usuario?.useremail ?? '',
            rolNombre: rol?.rolesdsc ?? asignacion.rolescod,
            rolEstado: rol?.rolesest ?? null,
            vencida: fechaVencida(asignacion.roleuserexp),
          }
        })
        .sort((a, b) =>
          `${a.usuarioNombre} ${a.rolNombre}`.localeCompare(
            `${b.usuarioNombre} ${b.rolNombre}`,
            'es',
          ),
        ),
    [asignaciones, rolesPorCodigo, usuariosPorCodigo],
  )

  const filtradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase()
    return filas.filter((fila) => {
      if (filtroUsuario && String(fila.usercod) !== filtroUsuario) return false
      if (filtroRol && fila.rolescod !== filtroRol) return false
      if (filtroEstado && estadoCodigo(fila.roleuserest) !== filtroEstado) return false
      if (!termino) return true
      return `${fila.usercod} ${fila.usuarioNombre} ${fila.usuarioEmail} ${fila.rolescod} ${fila.rolNombre}`
        .toLowerCase()
        .includes(termino)
    })
  }, [busqueda, filas, filtroEstado, filtroRol, filtroUsuario])

  const activas = asignaciones.filter(
    (asignacion) => estadoCodigo(asignacion.roleuserest) === 'ACT',
  ).length
  const usuariosConRoles = new Set(
    asignaciones
      .filter((asignacion) => estadoCodigo(asignacion.roleuserest) === 'ACT')
      .map((asignacion) => Number(asignacion.usercod)),
  ).size
  const rolesDisponiblesTotal = roles.filter((rol) => rol.rolesest !== 'INA').length

  const administradoresActivos = useMemo(() => {
    const codigos = new Set<number>()
    asignaciones.forEach((asignacion) => {
      const usuario = usuariosPorCodigo.get(Number(asignacion.usercod))
      const rol = rolesPorCodigo.get(asignacion.rolescod)
      if (
        asignacion.rolescod === ROL_ADMINISTRADOR &&
        estadoCodigo(asignacion.roleuserest) === 'ACT' &&
        !fechaVencida(asignacion.roleuserexp) &&
        usuario?.userest !== 'INA' &&
        rol?.rolesest !== 'INA'
      ) {
        codigos.add(Number(asignacion.usercod))
      }
    })
    return codigos
  }, [asignaciones, rolesPorCodigo, usuariosPorCodigo])

  const esUltimoAdministradorActivo = (asignacion: AsignacionRol) =>
    asignacion.rolescod === ROL_ADMINISTRADOR &&
    administradoresActivos.size === 1 &&
    administradoresActivos.has(Number(asignacion.usercod)) &&
    estadoCodigo(asignacion.roleuserest) === 'ACT' &&
    !fechaVencida(asignacion.roleuserexp) &&
    usuariosPorCodigo.get(Number(asignacion.usercod))?.userest !== 'INA' &&
    rolesPorCodigo.get(asignacion.rolescod)?.rolesest !== 'INA'

  const asignacionPrevia = useMemo(() => {
    if (editando || !borrador.usercod || !borrador.rolescod) return null
    return (
      asignaciones.find(
        (asignacion) =>
          Number(asignacion.usercod) === Number(borrador.usercod) &&
          asignacion.rolescod === borrador.rolescod,
      ) ?? null
    )
  }, [asignaciones, borrador.rolescod, borrador.usercod, editando])

  const limpiarFiltros = () => {
    setBusqueda('')
    setFiltroUsuario('')
    setFiltroRol('')
    setFiltroEstado('')
  }

  const abrirNueva = () => {
    setEditando(null)
    setBorrador(borradorVacio())
    setErrores({})
    setErrorFormulario('')
    setAviso('')
    setModalAbierto(true)
  }

  const abrirEdicion = (asignacion: AsignacionRol) => {
    setEditando({ usercod: Number(asignacion.usercod), rolescod: asignacion.rolescod })
    setBorrador({
      usercod: String(asignacion.usercod),
      rolescod: asignacion.rolescod,
      roleuserest: estadoCodigo(asignacion.roleuserest),
      roleuserfch: normalizarValor(CAMPO_FECHA_ASIGNACION, asignacion.roleuserfch),
      roleuserexp: normalizarValor(CAMPO_EXPIRACION, asignacion.roleuserexp),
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
    setBorrador(borradorVacio())
    setErrores({})
    setErrorFormulario('')
  }

  const cambiarCampo = (nombre: string, valor: string) => {
    setErrorFormulario('')
    setBorrador((actual) => {
      const siguiente = { ...actual, [nombre]: valor }
      if (nombre === 'usercod' && !editando && siguiente.rolescod) {
        const codigoUsuario = Number(valor)
        const rolSigueDisponible = opcionesRolesActivos.some(
          (opcion) => String(opcion.valor) === siguiente.rolescod,
        )
        const yaAsignado = asignaciones.some(
          (asignacion) =>
            Number(asignacion.usercod) === codigoUsuario &&
            asignacion.rolescod === siguiente.rolescod &&
            estadoCodigo(asignacion.roleuserest) === 'ACT',
        )
        if (!rolSigueDisponible || yaAsignado) siguiente.rolescod = ''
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

    if (!editando && borrador.usercod && borrador.rolescod) {
      const duplicada = asignaciones.some(
        (asignacion) =>
          Number(asignacion.usercod) === Number(borrador.usercod) &&
          asignacion.rolescod === borrador.rolescod &&
          estadoCodigo(asignacion.roleuserest) === 'ACT',
      )
      if (duplicada) {
        validacion.rolescod = 'Este rol ya está asignado al usuario.'
      } else if (
        !opcionesRolesActivos.some(
          (opcion) => String(opcion.valor) === borrador.rolescod,
        )
      ) {
        validacion.rolescod = 'Selecciona un rol activo disponible.'
      }
    }

    setErrores(validacion)
    if (Object.keys(validacion).length > 0) return

    if (editando) {
      const asignacionActual = asignaciones.find(
        (asignacion) =>
          Number(asignacion.usercod) === editando.usercod &&
          asignacion.rolescod === editando.rolescod,
      )
      const dejaSinAdministrador =
        asignacionActual &&
        esUltimoAdministradorActivo(asignacionActual) &&
        (borrador.roleuserest === 'INA' || fechaVencida(aIso(borrador.roleuserexp)))
      if (dejaSinAdministrador) {
        setErrorFormulario(
          'No puedes inactivar ni expirar el último rol ADM activo. Asigna o reactiva antes otro administrador.',
        )
        return
      }
    }

    setGuardando(true)
    try {
      if (editando) {
        const respuesta = await usuarioService.actualizarAsignacion(
          editando.usercod,
          editando.rolescod,
          {
            roleuserest: borrador.roleuserest,
            roleuserfch: aIso(borrador.roleuserfch),
            roleuserexp: aIso(borrador.roleuserexp),
          },
        )
        setAviso(respuesta?.mensaje ?? 'Asignación actualizada correctamente.')
      } else {
        const respuesta = await usuarioService.crearAsignacion({
          usercod: Number(borrador.usercod),
          rolescod: borrador.rolescod,
          roleuserest: borrador.roleuserest,
          roleuserfch: aIso(borrador.roleuserfch),
          roleuserexp: aIso(borrador.roleuserexp),
        })
        setAviso(respuesta?.mensaje ?? 'Asignación creada correctamente.')
      }
      setModalAbierto(false)
      setEditando(null)
      setBorrador(borradorVacio())
      await cargar()
    } catch (err) {
      setErrorFormulario(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  const alternarEstado = async (asignacion: AsignacionRol) => {
    const activa = estadoCodigo(asignacion.roleuserest) === 'ACT'
    const usuario = usuariosPorCodigo.get(Number(asignacion.usercod))
    const rol = rolesPorCodigo.get(asignacion.rolescod)
    if (activa && esUltimoAdministradorActivo(asignacion)) {
      setAviso('')
      setError(
        'No puedes inactivar el último rol ADM activo. Asigna o reactiva antes otro administrador.',
      )
      return
    }
    if (
      activa &&
      !window.confirm(
        `¿Inactivar el rol ${texto(rol?.rolesdsc, asignacion.rolescod)} del usuario ${texto(
          usuario?.username,
          `#${asignacion.usercod}`,
        )}? La asignación quedará inactiva sin borrarse.`,
      )
    ) {
      return
    }
    setProcesando(true)
    setError('')
    setAviso('')
    try {
      if (activa) {
        const respuesta = await usuarioService.quitarRol(
          Number(asignacion.usercod),
          asignacion.rolescod,
        )
        setAviso(
          respuesta?.mensaje ??
            respuesta?.message ??
            'Asignación inactivada correctamente.',
        )
      } else {
        const respuesta = await usuarioService.actualizarAsignacion(
          Number(asignacion.usercod),
          asignacion.rolescod,
          { roleuserest: 'ACT' },
        )
        setAviso(respuesta?.mensaje ?? 'Asignación reactivada correctamente.')
      }
      await cargar()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setProcesando(false)
    }
  }

  const tituloFormulario = editando ? 'Editar asignación' : 'Nueva asignación'
  const subtituloFormulario = editando
    ? `Usuario: ${texto(
        usuariosPorCodigo.get(editando.usercod)?.username,
        `#${editando.usercod}`,
      )} · Rol: ${texto(
        rolesPorCodigo.get(editando.rolescod)?.rolesdsc,
        editando.rolescod,
      )}. Puedes ajustar el estado y las fechas.`
    : 'Selecciona un usuario y un rol. Un usuario puede tener varias asignaciones activas.'

  return (
    <article className="tarjeta modulo-tarjeta roles-usuarios-modulo">
      <header className="modulo-cabecera">
        <div>
          <h2>Roles y usuarios</h2>
          <p>Consulta y administra los roles asignados a cada usuario.</p>
        </div>
        <div className="roles-usuarios-cabecera-acciones">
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

      <div className="roles-usuarios-resumen">
        <div>
          <ShieldCheck size={18} />
          <span>Asignaciones activas</span>
          <strong>{activas}</strong>
        </div>
        <div>
          <Users size={18} />
          <span>Usuarios con roles</span>
          <strong>{usuariosConRoles}</strong>
        </div>
        <div>
          <KeyRound size={18} />
          <span>Roles disponibles</span>
          <strong>{rolesDisponiblesTotal}</strong>
        </div>
      </div>

      <p className="roles-usuarios-compatibilidad">
        Esta tabla muestra todas las asignaciones. La pantalla Gestión de usuarios presenta
        un único rol por usuario; revisa aquí los usuarios que tengan varios roles activos.
      </p>

      <Alerta tipo="exito">{aviso}</Alerta>
      <Alerta>{error || errorCarga}</Alerta>

      <div className="filtros">
        <CampoFormulario
          definicion={CAMPO_BUSQUEDA}
          valor={busqueda}
          onChange={(_, valor) => setBusqueda(valor)}
          prefijo="filtro-rol-usuario"
        />
        <CampoFormulario
          definicion={CAMPO_FILTRO_USUARIO}
          valor={filtroUsuario}
          onChange={(_, valor) => setFiltroUsuario(valor)}
          opciones={opcionesUsuarios}
          prefijo="filtro-rol-usuario"
        />
        <CampoFormulario
          definicion={CAMPO_FILTRO_ROL}
          valor={filtroRol}
          onChange={(_, valor) => setFiltroRol(valor)}
          opciones={opcionesRoles}
          prefijo="filtro-rol-usuario"
        />
        <CampoFormulario
          definicion={CAMPO_FILTRO_ESTADO}
          valor={filtroEstado}
          onChange={(_, valor) => setFiltroEstado(valor)}
          opciones={OPCIONES_ESTADO}
          prefijo="filtro-rol-usuario"
        />
        <button type="button" className="boton enlace-boton" onClick={limpiarFiltros}>
          Limpiar filtros
        </button>
      </div>

      <div className="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Usuario</th>
              <th scope="col">Rol</th>
              <th scope="col">Estado</th>
              <th scope="col">Asignado</th>
              <th scope="col">Expira</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={6} className="fila-vacia">
                  Cargando asignaciones…
                </td>
              </tr>
            ) : errorCarga ? (
              <tr>
                <td colSpan={6} className="fila-vacia">
                  La lista no está disponible por un error de carga. Usa el botón Reintentar.
                </td>
              </tr>
            ) : filtradas.length === 0 ? (
              <tr>
                <td colSpan={6} className="fila-vacia">
                  No hay asignaciones que coincidan con los filtros.
                </td>
              </tr>
            ) : (
              filtradas.map((fila) => {
                const activa = estadoCodigo(fila.roleuserest) === 'ACT'
                return (
                  <tr key={`${fila.usercod}-${fila.rolescod}`}>
                    <td>
                      <div className="roles-usuarios-detalle">
                        <strong>{fila.usuarioNombre}</strong>
                        <span>{fila.usuarioEmail || `Código #${fila.usercod}`}</span>
                      </div>
                    </td>
                    <td>
                      <div className="roles-usuarios-detalle">
                        <strong>{fila.rolNombre}</strong>
                        <span>{fila.rolescod}</span>
                      </div>
                    </td>
                    <td>
                      <div className="roles-usuarios-estado">
                        <EtiquetaEstado valor={estadoVisible(fila.roleuserest)} />
                        {fila.vencida && (
                          <span className="roles-usuarios-marca">Expirada</span>
                        )}
                        {fila.rolEstado === 'INA' && (
                          <span className="roles-usuarios-marca">Rol inactivo</span>
                        )}
                      </div>
                    </td>
                    <td>{formatearFechaHora(fila.roleuserfch)}</td>
                    <td>{formatearFechaHora(fila.roleuserexp)}</td>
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

      <p className="roles-usuarios-pie">
        Mostrando {filtradas.length} de {asignaciones.length} asignaciones.
      </p>

      <Modal
        abierto={modalAbierto}
        onCerrar={cerrarModal}
        modulo="Roles y usuarios"
        titulo={tituloFormulario}
        subtitulo={subtituloFormulario}
        idTitulo="modal-asignacion-rol-titulo"
        etiquetaCerrar="Cerrar formulario de asignación"
        ocupado={guardando}
      >
        <form onSubmit={guardar} noValidate>
          <div className="modal-crud-cuerpo">
            <AlertaValidacion error={errorFormulario} errores={errores} />
            <div className="grid-formulario">
              <CampoFormulario
                definicion={CAMPO_USUARIO}
                valor={borrador.usercod}
                onChange={cambiarCampo}
                opciones={opcionesUsuarios}
                deshabilitado={Boolean(editando)}
                error={errores.usercod}
                prefijo="asignacion-rol"
              />
              <CampoFormulario
                definicion={CAMPO_ROL}
                valor={borrador.rolescod}
                onChange={cambiarCampo}
                opciones={editando ? opcionesRoles : rolesDisponibles}
                deshabilitado={Boolean(editando)}
                error={errores.rolescod}
                prefijo="asignacion-rol"
              />
              <CampoFormulario
                definicion={CAMPO_ESTADO}
                valor={borrador.roleuserest}
                onChange={cambiarCampo}
                opciones={OPCIONES_ESTADO}
                error={errores.roleuserest}
                prefijo="asignacion-rol"
              />
              <CampoFormulario
                definicion={CAMPO_FECHA_ASIGNACION}
                valor={borrador.roleuserfch}
                onChange={cambiarCampo}
                error={errores.roleuserfch}
                prefijo="asignacion-rol"
              />
              <CampoFormulario
                definicion={CAMPO_EXPIRACION}
                valor={borrador.roleuserexp}
                onChange={cambiarCampo}
                error={errores.roleuserexp}
                prefijo="asignacion-rol"
              />
            </div>
            {!editando && borrador.usercod && rolesDisponibles.length === 0 && (
              <p className="roles-usuarios-nota">
                Este usuario ya tiene todos los roles activos asignados.
              </p>
            )}
            {!editando &&
              asignacionPrevia &&
              estadoCodigo(asignacionPrevia.roleuserest) === 'INA' && (
                <p className="roles-usuarios-nota">
                  Ya existe una asignación inactiva para este usuario y rol. Al guardar
                  se reactivará.
                </p>
              )}
            {editando && (
              <p className="roles-usuarios-nota">
                El usuario y el rol no se pueden cambiar. Solo se actualizan el estado y
                las fechas.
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
              disabled={guardando || (!editando && rolesDisponibles.length === 0)}
            >
              {guardando
                ? 'Guardando…'
                : editando
                  ? 'Guardar cambios'
                  : asignacionPrevia &&
                      estadoCodigo(asignacionPrevia.roleuserest) === 'INA'
                    ? 'Reactivar asignación'
                    : 'Crear asignación'}
            </button>
          </footer>
        </form>
      </Modal>
    </article>
  )
}
