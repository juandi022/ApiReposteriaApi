import { Link } from 'react-router-dom'
import { Mail, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import LayoutPanel from '../componentes/LayoutPanel'
import { gruposVisibles } from '../componentes/navegacion'
import { EncabezadoPagina } from '../componentes/EncabezadoPagina'
import { TarjetaResumen } from '../componentes/TarjetaResumen'

export default function Inicio() {
  const { usuario } = useAuth()
  const esAdministrador = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)
  const roles = usuario?.roles?.length ? usuario.roles.join(', ') : 'Sin rol'

  // La misma lista que usa la barra lateral; se oculta el acceso a la propia
  // pantalla de inicio porque ya estamos en ella.
  const grupos = gruposVisibles(esAdministrador)
    .map((grupo) => ({
      ...grupo,
      enlaces: grupo.enlaces.filter((enlace) => enlace.to !== '/inicio'),
    }))
    .filter((grupo) => grupo.enlaces.length > 0)

  return (
    <LayoutPanel titulo="Inicio">
      <EncabezadoPagina
        etiqueta={esAdministrador ? 'ADMINISTRACIÓN' : 'TIENDA'}
        titulo={`¡Bienvenido, ${usuario?.username ?? 'invitado'}!`}
        descripcion={
          esAdministrador
            ? 'Administra productos, pedidos y usuarios desde un solo lugar.'
            : 'Explora el catálogo y realiza tus compras.'
        }
      />

      <div className="info-grid">
        <TarjetaResumen icono={UserRound} etiqueta="Usuario" valor={usuario?.username ?? '—'} />
        <TarjetaResumen icono={Mail} etiqueta="Correo" valor={usuario?.useremail ?? '—'} />
        <TarjetaResumen icono={ShieldCheck} etiqueta="Rol" valor={roles} verde />
      </div>

      <nav className="modulos" aria-label="Módulos de la repostería">
        {grupos.map((grupo) => (
          <div className="grupo-modulos" key={grupo.nombre}>
            <h2>{grupo.nombre}</h2>
            <div className="modulos-grid">
              {grupo.enlaces.map(({ to, etiqueta, descripcion, icono: Icono }) => (
                <Link className="modulo-boton" to={to} key={to}>
                  <span className="modulo-icono"><Icono size={18} /></span>
                  <span className="modulo-texto">
                    <strong>{etiqueta}</strong>
                    <span>{descripcion}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </LayoutPanel>
  )
}
