import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { ROLES_ADMINISTRADOR, tieneRol } from '../auth/roles'
import Encabezado from '../componentes/Encabezado'

interface EnlaceModulo {
  to: string
  etiqueta: string
  descripcion: string
  soloAdministrador?: boolean
}

interface GrupoModulos {
  nombre: string
  enlaces: EnlaceModulo[]
}

const GRUPOS_MODULOS: GrupoModulos[] = [
  {
    nombre: 'Abastecimiento',
    enlaces: [
      { to: '/modulos/compras', etiqueta: 'Compras', descripcion: 'Facturas, productos y confirmación.', soloAdministrador: true },
    ],
  },
  {
    nombre: 'Red de suministro',
    enlaces: [
      { to: '/modulos/proveedores', etiqueta: 'Proveedores', descripcion: 'Contactos y datos de abastecimiento.', soloAdministrador: true },
    ],
  },
  {
    nombre: 'Administración',
    enlaces: [
      { to: '/usuarios', etiqueta: 'Gestión de usuarios', descripcion: 'Cuentas, roles y estados de acceso.', soloAdministrador: true },
      { to: '/pedidos', etiqueta: 'Pedidos y carritos', descripcion: 'Compras, pagos y control de stock.', soloAdministrador: true },
    ],
  },
  {
    nombre: 'Ir al catálogo',
    enlaces: [
      { to: '/catalogo', etiqueta: 'Catálogo de productos', descripcion: 'Consulta productos, detalles y disponibilidad.' },
    ],
  },
]

export default function Inicio() {
  const { usuario, logout } = useAuth()
  const navegar = useNavigate()
  const [cerrando, setCerrando] = useState(false)
  const esAdministrador = tieneRol(usuario?.roles, ROLES_ADMINISTRADOR)
  const roles = usuario?.roles?.length ? usuario.roles.join(', ') : 'Sin rol'

  const cerrar = async () => {
    setCerrando(true)
    await logout()
    navegar('/login', {
      replace: true,
      state: { mensaje: 'Cerraste sesión correctamente.' },
    })
  }

  return (
    <main className="layout app-layout">
      <section className="tarjeta ancha panel-principal">
        <Encabezado titulo="¡Bienvenido!" subtitulo="Tu sesión está activa" />
        <div className="perfil">
          <div><span>Usuario</span><strong>{usuario?.username}</strong></div>
          <div><span>Correo</span><strong>{usuario?.useremail}</strong></div>
          <div><span>Tipo</span><strong>{usuario?.usertipo || 'PLB'}</strong></div>
          <div><span>Rol</span><strong>{roles}</strong></div>
        </div>
        <nav className="modulos" aria-label="Módulos de la repostería">
          {GRUPOS_MODULOS.map((grupo) => {
            const enlaces = grupo.enlaces.filter(
              (enlace) => !enlace.soloAdministrador || esAdministrador,
            )

            if (enlaces.length === 0) return null

            return (
              <div className="grupo-modulos" key={grupo.nombre}>
                <h2>{grupo.nombre}</h2>
                <div className="modulos-grid">
                  {enlaces.map((enlace) => (
                    <Link className="modulo-boton" to={enlace.to} key={enlace.to}>
                      <strong>{enlace.etiqueta}</strong>
                      <span>{enlace.descripcion}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )
          })}
        </nav>
        <button className="boton primario" onClick={cerrar} disabled={cerrando}>
          {cerrando ? 'Cerrando…' : 'Cerrar sesión'}
        </button>
      </section>
    </main>
  )
}
