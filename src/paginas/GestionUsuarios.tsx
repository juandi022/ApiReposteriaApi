import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Eye, Pencil, Plus, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import LayoutPanel from '../componentes/LayoutPanel'
import { Alerta } from '../componentes/Alerta'
import { EncabezadoPagina } from '../componentes/EncabezadoPagina'
import { EstadoVacio } from '../componentes/EstadoVacio'
import { TarjetaResumen } from '../componentes/TarjetaResumen'
import { TarjetaTabla } from '../componentes/TarjetaTabla'
import { DetalleUsuario } from '../componentes/usuarios/DetalleUsuario'
import { FormularioUsuario } from '../componentes/usuarios/FormularioUsuario'
import { PantallaInactivar } from '../componentes/usuarios/PantallaInactivar'
import { TablaUsuarios } from '../componentes/usuarios/TablaUsuarios'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { LogOut } from 'lucide-react'
import { usuarioService } from '../Services/usuarioService'
import type { AsignacionRol, RolApi, UsuarioVista } from '../interfaces/Usuario'
import './GestionUsuarios.css'

type Pantalla = 'lista' | 'agregar' | 'mostrar' | 'modificar' | 'eliminar'

export default function GestionUsuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioVista[]>([])
  const [roles, setRoles] = useState<RolApi[]>([])
  const [asignaciones, setAsignaciones] = useState<AsignacionRol[]>([])
  const [pantalla, setPantalla] = useState<Pantalla>('lista')
  const [seleccionado, setSeleccionado] = useState<UsuarioVista | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const navigate = useNavigate()
  const { logout } = useAuth()

  async function salir() {
  await logout()
  navigate('/login', { replace: true })
  }

  async function cargar() {
    setCargando(true)
    setError('')
    try {
      const [lista, listaRoles, listaAsignaciones] = await Promise.all([
        usuarioService.listar(),
        usuarioService.roles(),
        usuarioService.asignaciones(),
      ])
      setUsuarios(lista.map((u) => {
        const asignacion = listaAsignaciones.find(
          (a) => Number(a.usercod) === Number(u.usercod) && a.roleuserest !== 'INA',
        )
        const codigo = asignacion?.rolescod || u.usertipo || ''
        const rol = listaRoles.find((r) => r.rolescod === codigo)
        return {
          ...u,
          rolescod: codigo,
          rolNombre: rol?.rolesdsc || rol?.rolescod || codigo || 'Sin asignar',
        }
      }))
      setRoles(listaRoles.filter((r) => r.rolesest !== 'INA'))
      setAsignaciones(listaAsignaciones)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo conectar con la API.')
    } finally {
      setCargando(false)
    }
  }
  useEffect(() => { void cargar() }, [])

  const filtrados = useMemo(
    () =>
      usuarios.filter((u) =>
        `${u.username} ${u.useremail} ${u.rolNombre} ${u.userest}`
          .toLowerCase()
          .includes(busqueda.toLowerCase()),
      ),
    [usuarios, busqueda],
  )

  function abrir(tipo: Pantalla, usuario?: UsuarioVista) {
    setError('')
    setMensaje('')
    setSeleccionado(usuario || null)
    setPantalla(tipo)
  }

  async function alGuardarUsuario(mensajeGuardado: string) {
    setMensaje(mensajeGuardado)
    await cargar()
    setPantalla('lista')
  }

  const titulo =
    pantalla === 'agregar' ? 'Agregar usuario'
    : pantalla === 'modificar' ? 'Modificar usuario'
    : pantalla === 'mostrar' ? 'Información del usuario'
    : 'Inactivar usuario'

  return (
    <LayoutPanel titulo="Usuarios">
        <button
         type="button"
         className="logout-btn"
         onClick={() => void salir()}
        >
       <LogOut size={17} />
       <span>Salir</span>
       </button>
      
      {pantalla === 'lista' ? (
        <>
          <EncabezadoPagina
            etiqueta="ADMINISTRACIÓN"
            titulo="Gestionar usuarios"
            descripcion="Administra las cuentas, roles y estados de acceso al sistema."
            acciones={
              <button className="primary-btn" onClick={() => abrir('agregar')}>
                <Plus size={18} /> Agregar usuario
              </button>
            }
          />

          <div className="summary-grid">
            <TarjetaResumen
              icono={Users}
              etiqueta="Total de usuarios"
              valor={usuarios.length}
            />
            <TarjetaResumen
              icono={ShieldCheck}
              etiqueta="Usuarios activos"
              valor={usuarios.filter((u) => u.userest === 'ACT').length}
              verde
            />
          </div>

          <TarjetaTabla
            titulo="Listado de usuarios"
            descripcion="Consulta y administra los usuarios registrados."
            busqueda={busqueda}
            onBusqueda={setBusqueda}
            placeholderBusqueda="Buscar usuario..."
            onActualizar={() => void cargar()}
            pie={`Mostrando ${filtrados.length} de ${usuarios.length} usuarios`}
          >
            <Alerta>{error}</Alerta>
            <Alerta tipo="exito">{mensaje}</Alerta>
            {cargando ? (
              <EstadoVacio>Cargando usuarios...</EstadoVacio>
            ) : filtrados.length === 0 ? (
              <EstadoVacio>No se encontraron usuarios.</EstadoVacio>
            ) : (
              <TablaUsuarios
                usuarios={filtrados}
                onMostrar={(usuario) => abrir('mostrar', usuario)}
                onModificar={(usuario) => abrir('modificar', usuario)}
                onInactivar={(usuario) => abrir('eliminar', usuario)}
              />
            )}
          </TarjetaTabla>
        </>
      ) : (
        <div className="form-page">
          <button className="back-btn" onClick={() => setPantalla('lista')}>
            <ArrowLeft size={17} /> Volver al listado
          </button>
          <div className="form-card">
            <div className="form-title">
              <div className="form-title-icon">
                {pantalla === 'mostrar' ? <Eye /> : pantalla === 'eliminar' ? <Trash2 /> : pantalla === 'modificar' ? <Pencil /> : <Plus />}
              </div>
              <div>
                <h1>{titulo}</h1>
                <p>
                  {pantalla === 'eliminar'
                    ? 'Confirma si deseas pasar esta cuenta a estado inactivo.'
                    : 'Completa la información solicitada.'}
                </p>
              </div>
              <button className="close-btn" onClick={() => setPantalla('lista')}>
                <X size={19} />
              </button>
            </div>

            {pantalla === 'agregar' && (
              <FormularioUsuario
                usuario={null}
                roles={roles}
                asignaciones={asignaciones}
                onGuardado={alGuardarUsuario}
                onCancelar={() => setPantalla('lista')}
              />
            )}
            {pantalla === 'modificar' && seleccionado && (
              <FormularioUsuario
                usuario={seleccionado}
                roles={roles}
                asignaciones={asignaciones}
                onGuardado={alGuardarUsuario}
                onCancelar={() => setPantalla('lista')}
              />
            )}
            {pantalla === 'mostrar' && seleccionado && (
              <DetalleUsuario
                usuario={seleccionado}
                error={error}
                onCerrar={() => setPantalla('lista')}
                onModificar={(usuario) => abrir('modificar', usuario)}
              />
            )}
            {pantalla === 'eliminar' && seleccionado && (
              <PantallaInactivar
                usuario={seleccionado}
                onEliminado={alGuardarUsuario}
                onCancelar={() => setPantalla('lista')}
              />
            )}
          </div>
        </div>
      )}
    </LayoutPanel>
  )
}
