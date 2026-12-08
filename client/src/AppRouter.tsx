import { Route, Routes } from 'react-router-dom'
import { RutaConRoles, RutaPrivada, RutaPublica } from './auth/Rutas'
import { ROLES_ADMINISTRADOR } from './auth/roles'
import LayoutModulo from './components/LayoutModulo'
import AccesoDenegado from './pages/AccesoDenegado'
import Inicio from './pages/Inicio'
import Login from './pages/Login'
import NoEncontrado from './pages/NoEncontrado'
import NuevaContrasena from './pages/NuevaContrasena'
import Registro from './pages/Registro'
import Recuperacion from './pages/Recuperacion'
import { ComprasModulo } from './pages/Compras'
import { ProveedoresModulo } from './pages/Proveedores'
import { RolesModulo } from './pages/Roles'
import { FuncionesModulo } from './pages/Funciones'
import { AsignacionesModulo } from './pages/Asignaciones'
import Modulos from './pages/Modulos'
import GestionUsuarios from './pages/GestionUsuarios'
import Catalogo from './pages/Catalogo'
import Pedidos from './pages/Pedidos'
import HistorialCompras from './pages/HistorialCompras'
import Landing from "./pages/Landing"

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<RutaPublica />}>
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/recuperacion" element={<Recuperacion />} />
        <Route path="/nueva-contrasena" element={<NuevaContrasena />} />
      </Route>

      <Route element={<RutaPrivada />}>
        <Route path="/inicio" element={<Inicio />} />
        <Route path="/acceso-denegado" element={<AccesoDenegado />} />

        <Route element={<RutaConRoles rolesPermitidos={ROLES_ADMINISTRADOR} />}>
          <Route path="/modulos" element={<LayoutModulo />}>
            <Route index element={<Modulos />} />
            <Route path="compras" element={<ComprasModulo />} />
            <Route path="proveedores" element={<ProveedoresModulo />} />
            <Route path="roles" element={<RolesModulo />} />
            <Route path="funciones" element={<FuncionesModulo />} />
            <Route path="asignaciones" element={<AsignacionesModulo />} />
          </Route>
          <Route path="/usuarios" element={<GestionUsuarios />} />
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/historial-compras" element={<HistorialCompras />} />
        </Route>
        <Route path="/catalogo" element={<Catalogo />} />
      </Route>

      <Route path="/" element={<Landing />} />
      <Route path="*" element={<NoEncontrado />} />
    </Routes>
  )
}
