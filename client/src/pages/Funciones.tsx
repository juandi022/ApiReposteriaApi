import { actualizarFuncion, crearFuncion, eliminarFuncion, listarFunciones } from '../api'
import { CrudModulo, type Columna, type ServicioCrud } from '../components/CrudModulo'
import { clavePor, formularioInicial, type DefinicionCampo } from '../components/definicionesCampo'
import { EtiquetaEstado } from '../components/EtiquetaEstado'
import { opcionesDe, texto } from '../utils/formato'

const OPCIONES_ESTADO = opcionesDe('ACT', 'INA')
const OPCIONES_TIPO = opcionesDe('FUN', 'ACC')

const CAMPOS: DefinicionCampo[] = [
  {
    nombre: 'fncod',
    etiqueta: 'Código de función',
    tipo: 'text',
    requerido: true,
    maxLength: 255,
    soloCrear: true,
    placeholder: 'Ej. /api/roles',
    ayuda: 'Ruta literal de la API que esta función autoriza. No se puede modificar después de creada.',
  },
  { nombre: 'fndsc', etiqueta: 'Descripción', tipo: 'text', requerido: true, minLength: 2, maxLength: 45 },
  {
    nombre: 'fntyp',
    etiqueta: 'Tipo',
    tipo: 'select',
    requerido: true,
    opciones: OPCIONES_TIPO,
    valorInicial: 'FUN',
    ayuda: 'FUN: función de pantalla · ACC: acción específica.',
  },
  { nombre: 'fnest', etiqueta: 'Estado', tipo: 'select', requerido: true, opciones: OPCIONES_ESTADO, valorInicial: 'ACT' },
]

const COLUMNAS: Columna[] = [
  { titulo: 'Código', clave: 'fncod' },
  { titulo: 'Descripción', clave: 'fndsc' },
  { titulo: 'Tipo', clave: 'fntyp' },
  { titulo: 'Estado', clave: 'fnest', formato: (valor) => <EtiquetaEstado valor={valor} /> },
]

const SERVICIO: ServicioCrud = {
  listar: listarFunciones,
  crear: crearFuncion,
  actualizar: (clave, datos) => actualizarFuncion(String(clave.fncod), datos),
  eliminar: (clave) => eliminarFuncion(String(clave.fncod)),
}

/** Módulo "Seguridad → Funciones": CRUD de funciones autorizadas sobre /api/funciones. */
export function FuncionesModulo() {
  return (
    <CrudModulo
      titulo="Funciones"
      descripcion="Operaciones de la API que el sistema puede autorizar por rol. Quitar una función deshabilita esa operación para todos los roles."
      servicio={SERVICIO}
      campos={CAMPOS}
      columnas={COLUMNAS}
      clave={clavePor('fncod')}
      nombreRegistro="función"
      genero="femenino"
      inicial={formularioInicial(CAMPOS)}
      etiquetaRegistro={(funcion) => `la función ${texto(funcion.fncod)}`}
    />
  )
}
