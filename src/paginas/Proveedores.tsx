import {
  actualizarProveedor,
  crearProveedor,
  eliminarProveedor,
  listarProveedores,
} from '../api'
import { CrudModulo, type Columna, type ServicioCrud } from '../componentes/CrudModulo'
import { clavePor, formularioInicial, type DefinicionCampo } from '../componentes/definicionesCampo'
import { EtiquetaEstado } from '../componentes/EtiquetaEstado'
import { opcionesDe, texto } from '../Utils/formato'

const OPCIONES_ESTADO = opcionesDe('Activo', 'Inactivo')

const CAMPOS: DefinicionCampo[] = [
  { nombre: 'nombre', etiqueta: 'Nombre', tipo: 'text', requerido: true, minLength: 2, maxLength: 120 },
  { nombre: 'contacto', etiqueta: 'Contacto', tipo: 'text', maxLength: 120 },
  { nombre: 'telefono', etiqueta: 'Teléfono', tipo: 'text', tipoValidacion: 'telefono', maxLength: 20, placeholder: 'Ej. 9999-9999' },
  { nombre: 'correo', etiqueta: 'Correo electrónico', tipo: 'email', maxLength: 120, placeholder: 'proveedor@dominio.com' },
  { nombre: 'direccion', etiqueta: 'Dirección', tipo: 'text', maxLength: 255 },
  { nombre: 'estado', etiqueta: 'Estado', tipo: 'select', requerido: true, opciones: OPCIONES_ESTADO, valorInicial: 'Activo' },
]

const FILTROS: DefinicionCampo[] = [
  { nombre: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: OPCIONES_ESTADO },
]

const COLUMNAS: Columna[] = [
  { titulo: 'ID', clave: 'id_proveedor' },
  { titulo: 'Nombre', clave: 'nombre' },
  { titulo: 'Contacto', clave: 'contacto' },
  { titulo: 'Teléfono', clave: 'telefono' },
  { titulo: 'Correo', clave: 'correo' },
  { titulo: 'Dirección', clave: 'direccion' },
  { titulo: 'Estado', clave: 'estado', formato: (valor) => <EtiquetaEstado valor={valor} /> },
]

const SERVICIO: ServicioCrud = {
  listar: listarProveedores,
  crear: crearProveedor,
  actualizar: (clave, datos) => actualizarProveedor(clave.id_proveedor, datos),
  eliminar: (clave) => eliminarProveedor(clave.id_proveedor),
}

/** Módulo "Red de suministro → Proveedores". */
export function ProveedoresModulo() {
  return (
    <CrudModulo
      titulo="Proveedores"
      descripcion="Organiza la información de los proveedores de la repostería."
      servicio={SERVICIO}
      campos={CAMPOS}
      columnas={COLUMNAS}
      clave={clavePor('id_proveedor')}
      nombreRegistro="proveedor"
      inicial={formularioInicial(CAMPOS)}
      filtros={FILTROS}
      puedeEliminar={(registro) => registro.estado !== 'Inactivo'}
      etiquetaRegistro={(registro) => `el proveedor ${texto(registro.nombre)}`}
    />
  )
}
