import { Route, Routes } from 'react-router-dom'
import { RutaConRoles, RutaPrivada, RutaPublica } from './auth/Rutas'
import { ROLES_ADMINISTRADOR } from './auth/roles'
import LayoutModulo from './componentes/LayoutModulo'
import AccesoDenegado from './paginas/AccesoDenegado'
import Inicio from './paginas/Inicio'
import Landing from './paginas/Landing'
import Login from './paginas/Login'
import NoEncontrado from './paginas/NoEncontrado'
import NuevaContrasena from './paginas/NuevaContrasena'
import Registro from './paginas/Registro'
import Recuperacion from './paginas/Recuperacion'
import { ComprasModulo } from './paginas/Compras'
import { ProveedoresModulo } from './paginas/Proveedores'
import { FuncionesModulo } from './paginas/Funciones'
import { FuncionesRolesModulo } from './paginas/FuncionesRoles'
import { RolesUsuariosModulo } from './paginas/RolesUsuarios'
import GestionUsuarios from './paginas/GestionUsuarios'
import Catalogo from './paginas/Catalogo'
import Pedidos from './paginas/Pedidos'

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<RutaPublica />}>
        <Route path="/" element={<Landing />} />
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
            <Route path="compras" element={<ComprasModulo />} />
            <Route path="proveedores" element={<ProveedoresModulo />} />
            <Route path="funciones" element={<FuncionesModulo />} />
            <Route path="funciones-roles" element={<FuncionesRolesModulo />} />
            <Route path="roles-usuarios" element={<RolesUsuariosModulo />} />
          </Route>
          <Route path="/usuarios" element={<GestionUsuarios />} />
          <Route path="/pedidos" element={<Pedidos />} />
        </Route>
        <Route path="/catalogo" element={<Catalogo />} />
      </Route>

      <Route path="*" element={<NoEncontrado />} />
    </Routes>
  )
}
