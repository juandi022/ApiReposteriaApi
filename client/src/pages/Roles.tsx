import { actualizarRol, crearRol, eliminarRol, listarRoles } from '../api'
import { CrudModulo, type Columna, type ServicioCrud } from '../components/CrudModulo'
import { clavePor, formularioInicial, type DefinicionCampo } from '../components/definicionesCampo'
import { EtiquetaEstado } from '../components/EtiquetaEstado'
import { opcionesDe, texto } from '../utils/formato'
import type { Registro } from '../types'

const OPCIONES_ESTADO = opcionesDe('ACT', 'INA')

// Los roles del sistema no deben inactivarse: bloquearían la autorización global.
const CODIGOS_SISTEMA = ['ADM', 'CLI']

const CAMPOS: DefinicionCampo[] = [
  {
    nombre: 'rolescod',
    etiqueta: 'Código',
    tipo: 'text',
    requerido: true,
    maxLength: 15,
    soloCrear: true,
    placeholder: 'Ej. ALM',
    ayuda: 'Identificador único del rol. No se puede modificar después de creado.',
  },
  { nombre: 'rolesdsc', etiqueta: 'Descripción', tipo: 'text', requerido: true, minLength: 2, maxLength: 45 },
  { nombre: 'rolesest', etiqueta: 'Estado', tipo: 'select', requerido: true, opciones: OPCIONES_ESTADO, valorInicial: 'ACT' },
]

const COLUMNAS: Columna[] = [
  { titulo: 'Código', clave: 'rolescod' },
  { titulo: 'Descripción', clave: 'rolesdsc' },
  { titulo: 'Estado', clave: 'rolesest', formato: (valor) => <EtiquetaEstado valor={valor} /> },
]

const SERVICIO: ServicioCrud = {
  listar: listarRoles,
  crear: crearRol,
  actualizar: (clave, datos) => actualizarRol(String(clave.rolescod), datos),
  eliminar: (clave) => eliminarRol(String(clave.rolescod)),
}

const esRolDeSistema = (rol: Registro): boolean => CODIGOS_SISTEMA.includes(String(rol.rolescod))

/** Módulo "Seguridad → Roles": CRUD de roles sobre /api/roles. */
export function RolesModulo() {
  return (
    <CrudModulo
      titulo="Roles"
      descripcion="Define los perfiles de autorización del sistema. Los permisos de cada rol se gestionan en Permisos por rol."
      servicio={SERVICIO}
      campos={CAMPOS}
      columnas={COLUMNAS}
      clave={clavePor('rolescod')}
      nombreRegistro="rol"
      inicial={formularioInicial(CAMPOS)}
      puedeEliminar={(rol) => !esRolDeSistema(rol)}
      etiquetaRegistro={(rol) => `el rol ${texto(rol.rolescod)}`}
    />
  )
}
