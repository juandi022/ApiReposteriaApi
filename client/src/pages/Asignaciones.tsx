import {
  actualizarFuncionRol,
  crearFuncionRol,
  eliminarFuncionRol,
  listarFunciones,
  listarFuncionesRoles,
  listarRoles,
} from '../api'
import {
  CrudModulo,
  type Columna,
  type OpcionesPorCampo,
  type ServicioCrud,
} from '../components/CrudModulo'
import {
  formularioInicial,
  type ClaveRegistro,
  type DefinicionCampo,
} from '../components/definicionesCampo'
import { EtiquetaEstado } from '../components/EtiquetaEstado'
import { aId, formatearFechaHora, opcionesDe, texto, textoOpcion } from '../utils/formato'
import type { Registro } from '../types'

const OPCIONES_ESTADO = opcionesDe('ACT', 'INA')

// Las claves (rolescod + fncod) viajan por query en editar/eliminar y solo se
// eligen al crear, por eso son soloCrear.
const CAMPOS: DefinicionCampo[] = [
  {
    nombre: 'rolescod',
    etiqueta: 'Rol',
    tipo: 'select',
    requerido: true,
    opcionesKey: 'rolescod',
    soloCrear: true,
    ayuda: 'Rol al que se le autoriza la función.',
  },
  {
    nombre: 'fncod',
    etiqueta: 'Función',
    tipo: 'select',
    requerido: true,
    opcionesKey: 'fncod',
    soloCrear: true,
    ayuda: 'Operación de la API que queda autorizada.',
  },
  { nombre: 'fnrolest', etiqueta: 'Estado', tipo: 'select', requerido: true, opciones: OPCIONES_ESTADO, valorInicial: 'ACT' },
  {
    nombre: 'fnexp',
    etiqueta: 'Expiración',
    tipo: 'datetime-local',
    ayuda: 'Opcional. Si se indica, el permiso deja de aplicarse después de esa fecha y hora.',
  },
]

const COLUMNAS: Columna[] = [
  { titulo: 'Rol', clave: 'rolLabel' },
  { titulo: 'Función', clave: 'fnLabel' },
  { titulo: 'Estado', clave: 'fnrolest', formato: (valor) => <EtiquetaEstado valor={valor} /> },
  { titulo: 'Expira', clave: 'fnexp', formato: formatearFechaHora },
]

const SERVICIO: ServicioCrud = {
  listar: listarFuncionesRoles,
  crear: crearFuncionRol,
  actualizar: (clave, datos) =>
    actualizarFuncionRol(String(clave.rolescod), String(clave.fncod), datos),
  eliminar: (clave) => eliminarFuncionRol(String(clave.rolescod), String(clave.fncod)),
}

const claveAsignacion = (registro: Registro): ClaveRegistro => ({
  rolescod: aId(registro.rolescod),
  fncod: aId(registro.fncod),
})

const lista = (respuesta: unknown): Registro[] => (Array.isArray(respuesta) ? (respuesta as Registro[]) : [])

const cargarOpciones = async (): Promise<OpcionesPorCampo> => {
  const [roles, funciones] = await Promise.all([listarRoles(), listarFunciones()])
  return {
    rolescod: lista(roles).map((rol) => ({
      valor: String(rol.rolescod),
      etiqueta: `${String(rol.rolescod)} · ${texto(rol.rolesdsc, 'Sin descripción')}`,
    })),
    fncod: lista(funciones).map((funcion) => ({
      valor: String(funcion.fncod),
      etiqueta: `${texto(funcion.fndsc, String(funcion.fncod))} (${String(funcion.fncod)})`,
    })),
  }
}

// Las etiquetas legibles se resuelven contra las opciones cargadas del servidor.
const transformar = (respuesta: unknown, opciones: OpcionesPorCampo): Registro[] =>
  lista(respuesta).map((asignacion) => ({
    ...asignacion,
    rolLabel: textoOpcion(opciones.rolescod, asignacion.rolescod),
    fnLabel: textoOpcion(opciones.fncod, asignacion.fncod),
  }))

/** Módulo "Seguridad → Permisos por rol": qué funciones autoriza cada rol sobre /api/funciones-roles. */
export function AsignacionesModulo() {
  return (
    <CrudModulo
      titulo="Permisos por rol"
      descripcion="Asigna a cada rol las funciones de la API que puede ejecutar, con estado y expiración opcionales."
      servicio={SERVICIO}
      campos={CAMPOS}
      columnas={COLUMNAS}
      clave={claveAsignacion}
      nombreRegistro="asignación"
      genero="femenino"
      inicial={formularioInicial(CAMPOS)}
      cargarOpciones={cargarOpciones}
      transformar={transformar}
      etiquetaRegistro={(asignacion) =>
        `la asignación ${texto(asignacion.rolescod)} → ${texto(asignacion.fncod)}`
      }
    />
  )
}
