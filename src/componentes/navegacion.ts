import type { ComponentType } from 'react'
import {
  CreditCard,
  KeyRound,
  LayoutDashboard,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  UserCog,
  Users,
} from 'lucide-react'

type IconoNavegacion = ComponentType<{ size?: number | string }>

export interface EnlaceNavegacion {
  to: string
  etiqueta: string
  descripcion: string
  icono: IconoNavegacion
  /** Solo se muestra a los usuarios con rol de administrador. */
  soloAdministrador?: boolean
}

export interface GrupoNavegacion {
  nombre: string
  enlaces: EnlaceNavegacion[]
}

/**
 * Fuente única de la navegación del panel. La barra lateral y la pantalla de
 * inicio usan esta misma lista, por lo que ambos lugares muestran las mismas
 * opciones según el rol del usuario.
 */
export const GRUPOS_NAVEGACION: GrupoNavegacion[] = [
  {
    nombre: 'Principal',
    enlaces: [
      {
        to: '/inicio',
        etiqueta: 'Inicio',
        descripcion: 'Resumen de tu cuenta y accesos rápidos.',
        icono: LayoutDashboard,
      },
      {
        to: '/catalogo',
        etiqueta: 'Catálogo',
        descripcion: 'Consulta productos, detalles y disponibilidad.',
        icono: Store,
      },
    ],
  },
  {
    nombre: 'Administración',
    enlaces: [
      {
        to: '/pedidos',
        etiqueta: 'Pedidos y carritos',
        descripcion: 'Compras, pagos y control de stock.',
        icono: ShoppingBag,
        soloAdministrador: true,
      },
      {
        to: '/usuarios',
        etiqueta: 'Gestión de usuarios',
        descripcion: 'Cuentas, roles y estados de acceso.',
        icono: Users,
        soloAdministrador: true,
      },
      {
        to: '/modulos/roles-usuarios',
        etiqueta: 'Roles y usuarios',
        descripcion: 'Asignación de roles a cada usuario.',
        icono: UserCog,
        soloAdministrador: true,
      },
      {
        to: '/modulos/funciones',
        etiqueta: 'Funciones',
        descripcion: 'Funciones del sistema y su estado.',
        icono: ShieldCheck,
        soloAdministrador: true,
      },
      {
        to: '/modulos/funciones-roles',
        etiqueta: 'Funciones y roles',
        descripcion: 'Asignación de funciones por rol.',
        icono: KeyRound,
        soloAdministrador: true,
      },
      {
        to: '/modulos/compras',
        etiqueta: 'Compras',
        descripcion: 'Facturas, productos y confirmación.',
        icono: CreditCard,
        soloAdministrador: true,
      },
      {
        to: '/modulos/proveedores',
        etiqueta: 'Proveedores',
        descripcion: 'Contactos y datos de abastecimiento.',
        icono: Truck,
        soloAdministrador: true,
      },
    ],
  },
]

/** Devuelve los grupos y enlaces que puede ver el usuario según su rol. */
export function gruposVisibles(esAdministrador: boolean): GrupoNavegacion[] {
  return GRUPOS_NAVEGACION.map((grupo) => ({
    ...grupo,
    enlaces: grupo.enlaces.filter((enlace) => !enlace.soloAdministrador || esAdministrador),
  })).filter((grupo) => grupo.enlaces.length > 0)
}

/** Marca el enlace activo, incluyendo subrutas como /modulos/compras. */
export function rutaActiva(to: string, pathname: string): boolean {
  if (pathname === to) return true
  return to !== '/inicio' && pathname.startsWith(`${to}/`)
}
