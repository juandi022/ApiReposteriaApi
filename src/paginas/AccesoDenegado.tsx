import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Home, LogOut, ShieldAlert } from 'lucide-react'
import { useAuth } from '../auth/authContext'
import Encabezado from '../componentes/Encabezado'

/**
 * Plantilla reutilizable para mostrar cuando un usuario intenta entrar a una
 * página para la que no tiene el rol necesario.
 */
export default function AccesoDenegado() {
  const { logout } = useAuth()
  const navegar = useNavigate()
  const [cerrando, setCerrando] = useState(false)

  const cerrarSesion = async () => {
    setCerrando(true)
    await logout()
    navegar('/login', {
      replace: true,
      state: { mensaje: 'Cerraste sesión correctamente.' },
    })
  }

  return (
    <main className="layout app-layout">
      <section className="tarjeta ancha acceso-denegado">
        <div className="acceso-denegado-icono" aria-hidden="true">
          <ShieldAlert size={34} />
        </div>
        <Encabezado
          titulo="Acceso denegado"
          subtitulo="No tienes permisos para acceder a esta página"
        />

        <div className="acceso-denegado-acciones">
          <Link className="boton primario" to="/inicio">
            <Home size={16} aria-hidden="true" /> Ir al inicio
          </Link>
          <button
            type="button"
            className="boton secundario"
            onClick={cerrarSesion}
            disabled={cerrando}
          >
            <LogOut size={16} aria-hidden="true" />
            {cerrando ? 'Cerrando…' : 'Cerrar sesión'}
          </button>
        </div>
      </section>
    </main>
  )
}
