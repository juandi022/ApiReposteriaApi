import {
  actualizarFuncion,
  crearFuncion,
  eliminarFuncion,
  listarFunciones,
} from '../api'
import { CrudModulo, type Columna, type ServicioCrud } from '../componentes/CrudModulo'
import { type DefinicionCampo } from '../componentes/definicionesCampo'
import { EtiquetaEstado } from '../componentes/EtiquetaEstado'
import { texto } from '../Utils/formato'

const OPCIONES_ESTADO = [
  { valor: 'ACT', etiqueta: 'Activo' },
  { valor: 'INA', etiqueta: 'Inactivo' },
]

const CAMPOS: DefinicionCampo[] = [
  {
    nombre: 'fncod',
    etiqueta: 'Código',
    tipo: 'text',
    requerido: true,
    maxLength: 255,
    soloCrear: true,
    placeholder: 'Código único de la función',
    ayuda: 'Identificador único de la función. No se puede cambiar después de crearla.',
  },
  {
    nombre: 'fndsc',
    etiqueta: 'Descripción',
    tipo: 'text',
    requerido: true,
    maxLength: 45,
    placeholder: 'Descripción de la función',
  },
  {
    nombre: 'fnest',
    etiqueta: 'Estado',
    tipo: 'select',
    requerido: true,
    opciones: OPCIONES_ESTADO,
    valorInicial: 'ACT',
  },
  {
    nombre: 'fntyp',
    etiqueta: 'Tipo',
    tipo: 'text',
    requerido: true,
    maxLength: 3,
    valorInicial: 'FUN',
    placeholder: 'FUN',
    ayuda: 'Código de tipo de tres caracteres definido por el backend.',
  },
]

const COLUMNAS: Columna[] = [
  { titulo: 'Código', clave: 'fncod' },
  { titulo: 'Descripción', clave: 'fndsc' },
  { titulo: 'Tipo', clave: 'fntyp' },
  {
    titulo: 'Estado',
    clave: 'fnest',
    formato: (valor) => (
      <EtiquetaEstado valor={valor === 'ACT' ? 'Activo' : 'Inactivo'} />
    ),
  },
]

const SERVICIO: ServicioCrud = {
  listar: async (filtros) => {
    const lista = (await listarFunciones()) ?? []
    const estado = String(filtros.estado ?? '')
    if (!estado) return lista
    return lista.filter((funcion) => funcion.fnest === estado)
  },
  crear: crearFuncion,
  actualizar: (clave, datos) => actualizarFuncion(clave.fncod, datos),
  eliminar: (clave) => eliminarFuncion(clave.fncod),
}

export function FuncionesModulo() {
  return (
    <CrudModulo
      titulo="Funciones"
      descripcion="Administra las funciones del sistema y su estado de disponibilidad."
      servicio={SERVICIO}
      campos={CAMPOS}
      columnas={COLUMNAS}
      clave={(registro) => ({ fncod: String(registro.fncod) })}
      nombreRegistro="función"
      genero="femenino"
      filtros={[
        {
          nombre: 'estado',
          etiqueta: 'Estado',
          tipo: 'select',
          opciones: OPCIONES_ESTADO,
        },
      ]}
      acciones={[
        {
          etiqueta: 'Activar',
          visible: (registro) => registro.fnest === 'INA',
          ejecutar: async (registro) => {
            await actualizarFuncion(String(registro.fncod), { fnest: 'ACT' })
            return 'Función activada correctamente.'
          },
        },
      ]}
      puedeEliminar={(registro) => registro.fnest !== 'INA'}
      etiquetaRegistro={(registro) =>
        `la función ${texto(registro.fndsc, texto(registro.fncod))}`
      }
    />
  )
}
