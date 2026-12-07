import { useCallback, useMemo, useState } from 'react'
import {
  actualizarCompra,
  confirmarCompra,
  crearCompra,
  eliminarCompra,
  listarCompras,
  listarProveedores,
  obtenerCompra,
} from '../api'
import {
  CrudModulo,
  type AccionCrud,
  type Columna,
  type OpcionesPorCampo,
  type ServicioCrud,
} from '../componentes/CrudModulo'
import { clavePor, formularioInicial, type DefinicionCampo } from '../componentes/definicionesCampo'
import { EtiquetaEstado } from '../componentes/EtiquetaEstado'
import { ModalDetalleCompra, type CompraDetalle } from '../componentes/ModalDetalleCompra'
import { aId, formatearFecha, opcionesDe, texto, textoOpcion } from '../Utils/formato'
import type { Id, Registro } from '../tipos'

const OPCIONES_ESTADO = opcionesDe('Borrador', 'Confirmada', 'Anulada')

const CAMPOS: DefinicionCampo[] = [
  {
    nombre: 'id_proveedor',
    etiqueta: 'Proveedor',
    tipo: 'select',
    requerido: true,
    opcionesKey: 'id_proveedor',
    ayuda: 'Solo se pueden usar proveedores activos.',
  },
  { nombre: 'numero_factura', etiqueta: 'Número de factura', tipo: 'text', requerido: true, minLength: 2, maxLength: 50 },
]

const FILTROS: DefinicionCampo[] = [
  { nombre: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: OPCIONES_ESTADO },
  { nombre: 'id_proveedor', etiqueta: 'Proveedor', tipo: 'select', opcionesKey: 'id_proveedor' },
]

const COLUMNAS: Columna[] = [
  { titulo: 'ID', clave: 'id_compra' },
  { titulo: 'Proveedor', clave: 'proveedorNombre' },
  { titulo: 'Factura', clave: 'numero_factura' },
  { titulo: 'Fecha', clave: 'fecha', formato: formatearFecha },
  { titulo: 'Total', clave: 'total' },
  { titulo: 'Estado', clave: 'estado', formato: (valor) => <EtiquetaEstado valor={valor} /> },
]

const SERVICIO: ServicioCrud = {
  listar: listarCompras,
  crear: crearCompra,
  actualizar: (clave, datos) => actualizarCompra(clave.id_compra, datos),
  eliminar: (clave) => eliminarCompra(clave.id_compra),
}

const cargarOpciones = async (): Promise<OpcionesPorCampo> => {
  const proveedores = await listarProveedores({ estado: 'Activo' })
  const lista = Array.isArray(proveedores) ? (proveedores as Registro[]) : []
  return {
    id_proveedor: lista.map((proveedor) => ({
      valor: aId(proveedor.id_proveedor),
      etiqueta: texto(proveedor.nombre),
    })),
  }
}

const transformar = (respuesta: unknown, opciones: OpcionesPorCampo): Registro[] => {
  const lista = Array.isArray(respuesta) ? (respuesta as Registro[]) : []
  return lista.map((compra) => ({
    ...compra,
    proveedorNombre: texto(
      (compra.proveedor as { nombre?: unknown } | undefined)?.nombre,
      textoOpcion(opciones.id_proveedor, compra.id_proveedor),
    ),
  }))
}

const soloBorrador = (compra: Registro): boolean => compra.estado === 'Borrador'

/** Módulo "Abastecimiento → Compras": CRUD de compras y su detalle de productos. */
export function ComprasModulo() {
  const [detalle, setDetalle] = useState<CompraDetalle | null>(null)
  const [refresco, setRefresco] = useState(0)

  // Cualquier cambio en el detalle también invalida la lista del CrudModulo.
  const recargarDetalle = useCallback(async (id: Id) => {
    const respuesta = await obtenerCompra(id)
    setDetalle((respuesta ?? null) as CompraDetalle | null)
    setRefresco((valor) => valor + 1)
  }, [])

  const acciones = useMemo<AccionCrud[]>(
    () => [
      {
        etiqueta: 'Ver detalle',
        ejecutar: async (compra) => {
          const respuesta = await obtenerCompra(aId(compra.id_compra))
          setDetalle((respuesta ?? null) as CompraDetalle | null)
        },
      },
      {
        etiqueta: 'Confirmar',
        visible: soloBorrador,
        confirmar: (compra) =>
          `¿Confirmar la compra ${texto(compra.numero_factura)}? Se actualizará el inventario y se enviará un correo al proveedor.`,
        ejecutar: async (compra) => {
          const idCompra = aId(compra.id_compra)
          const respuesta = await confirmarCompra(idCompra)
          if (detalle && aId(detalle.id_compra) === idCompra) await recargarDetalle(idCompra)
          return respuesta?.message ?? 'Compra confirmada correctamente.'
        },
      },
    ],
    [detalle, recargarDetalle],
  )

  return (
    <>
      <CrudModulo
        titulo="Compras"
        descripcion="Registra compras a proveedores, administra sus productos y confirma el abastecimiento."
        servicio={SERVICIO}
        campos={CAMPOS}
        columnas={COLUMNAS}
        clave={clavePor('id_compra')}
        nombreRegistro="compra"
        genero="femenino"
        inicial={formularioInicial(CAMPOS)}
        filtros={FILTROS}
        cargarOpciones={cargarOpciones}
        transformar={transformar}
        puedeEditar={soloBorrador}
        puedeEliminar={soloBorrador}
        acciones={acciones}
        etiquetaRegistro={(registro) => `la compra ${texto(registro.numero_factura)}`}
        refresco={refresco}
      />

      {detalle && (
        <ModalDetalleCompra
          compra={detalle}
          onCerrar={() => setDetalle(null)}
          onRecargar={recargarDetalle}
        />
      )}
    </>
  )
}
