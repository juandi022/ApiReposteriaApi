import { Outlet, useLocation } from 'react-router-dom'
import LayoutPanel from './LayoutPanel'

const TITULOS: Record<string, string> = {
  '/modulos/compras': 'Compras',
  '/modulos/proveedores': 'Proveedores',
}

/** Layout de los módulos de administración; reutiliza el shell común. */
export default function LayoutModulo() {
  const { pathname } = useLocation()
  const titulo = TITULOS[pathname] ?? 'Módulos'

  return (
    <LayoutPanel titulo={titulo}>
      <Outlet />
    </LayoutPanel>
  )
}
