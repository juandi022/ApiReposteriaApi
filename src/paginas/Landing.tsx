import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  Package,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Store,
  UserRound,
} from 'lucide-react'
import './Landing.css'

const BENEFICIOS = [
  {
    icono: Store,
    titulo: 'Catálogo a tu alcance',
    descripcion:
      'Explora los productos disponibles, consulta sus detalles y revisa la disponibilidad desde cualquier dispositivo.',
  },
  {
    icono: ShoppingBag,
    titulo: 'Pedidos sin complicaciones',
    descripcion:
      'Arma tu carrito, confirma tu compra y consulta el historial de tus pedidos desde tu cuenta.',
  },
  {
    icono: ShieldCheck,
    titulo: 'Acceso seguro',
    descripcion:
      'Inicia sesión con tu cuenta y accede a la información que corresponde a tu rol dentro del sistema.',
  },
]

const PASOS = [
  {
    icono: UserRound,
    titulo: 'Crea tu cuenta',
    descripcion: 'Regístrate con tu correo y nombre de usuario en pocos pasos.',
  },
  {
    icono: Store,
    titulo: 'Explora el catálogo',
    descripcion: 'Revisa los productos disponibles y agrega tus favoritos al carrito.',
  },
  {
    icono: ShoppingCart,
    titulo: 'Realiza tu pedido',
    descripcion: 'Confirma tu compra y consulta el estado desde tu cuenta.',
  },
]

export default function Landing() {
  const anio = new Date().getFullYear()

  return (
    <div className="landing">
      <header className="landing-barra">
        <Link className="landing-marca" to="/" aria-label="Repostería, ir al inicio">
          <span className="marca-icono" aria-hidden="true">R</span>
          <span className="landing-marca-texto">
            <strong>Repostería</strong>
            <span>Sistema de gestión</span>
          </span>
        </Link>

        <nav className="landing-nav" aria-label="Navegación principal">
          <a href="#beneficios">Beneficios</a>
          <a href="#como-funciona">Cómo funciona</a>
          <Link className="landing-nav-acceso" to="/login">Iniciar sesión</Link>
        </nav>
      </header>

      <main>
        <section className="landing-heroe">
          <div className="landing-heroe-texto">
            <p className="landing-eyebrow">Repostería artesanal</p>
            <h1>El sabor de siempre, ahora más fácil de disfrutar</h1>
            <p className="landing-lead">
              Descubre nuestro catálogo, realiza tus pedidos y administra tu cuenta
              desde un solo lugar. Una experiencia pensada para clientes y para la
              administración del negocio.
            </p>

            <div className="landing-acciones">
              <Link className="boton primario landing-boton" to="/catalogo">
                Ver catálogo
              </Link>
              <Link className="boton secundario landing-boton" to="/registro">
                Crear cuenta
              </Link>
            </div>

            <ul className="landing-ventajas" aria-label="Ventajas principales">
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Catálogo en línea
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Seguimiento de pedidos
              </li>
              <li>
                <CheckCircle2 size={16} aria-hidden="true" />
                Cuenta personal
              </li>
            </ul>
          </div>

          <div className="landing-heroe-visual" aria-hidden="true">
            <div className="landing-visual-tarjeta">
              <span className="landing-visual-etiqueta">Catálogo en línea</span>
              <div className="landing-visual-iconos">
                <span className="landing-visual-icono">
                  <Store size={22} />
                </span>
                <span className="landing-visual-icono">
                  <ShoppingCart size={22} />
                </span>
                <span className="landing-visual-icono">
                  <Package size={22} />
                </span>
                <span className="landing-visual-icono">
                  <ShieldCheck size={22} />
                </span>
              </div>
              <p>Todo lo que necesitas para comprar y gestionar, en un solo lugar.</p>
            </div>
            <div className="landing-visual-circulo landing-visual-circulo-uno" />
            <div className="landing-visual-circulo landing-visual-circulo-dos" />
          </div>
        </section>

        <section className="landing-seccion" id="beneficios">
          <div className="landing-seccion-cabecera">
            <p className="landing-eyebrow">Beneficios</p>
            <h2>Una experiencia pensada para ti</h2>
            <p>
              Las mismas funciones del sistema, presentadas de forma clara para
              clientes y administradores.
            </p>
          </div>

          <div className="landing-tarjetas">
            {BENEFICIOS.map(({ icono: Icono, titulo, descripcion }) => (
              <article className="landing-tarjeta" key={titulo}>
                <span className="landing-tarjeta-icono">
                  <Icono size={22} aria-hidden="true" />
                </span>
                <h3>{titulo}</h3>
                <p>{descripcion}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-seccion landing-seccion-alterna" id="como-funciona">
          <div className="landing-seccion-cabecera">
            <p className="landing-eyebrow">Cómo funciona</p>
            <h2>Empezar es muy sencillo</h2>
            <p>Tres pasos para disfrutar del catálogo y gestionar tus pedidos.</p>
          </div>

          <ol className="landing-pasos">
            {PASOS.map(({ icono: Icono, titulo, descripcion }, indice) => (
              <li className="landing-paso" key={titulo}>
                <span className="landing-paso-numero">{indice + 1}</span>
                <span className="landing-paso-icono">
                  <Icono size={20} aria-hidden="true" />
                </span>
                <h3>{titulo}</h3>
                <p>{descripcion}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-cta">
          <div>
            <h2>¿Listo para empezar?</h2>
            <p>Accede a tu cuenta o crea una nueva para continuar.</p>
          </div>
          <div className="landing-cta-acciones">
            <Link className="boton primario landing-boton" to="/login">
              Iniciar sesión
            </Link>
            <Link className="boton secundario landing-boton" to="/registro">
              Crear cuenta
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-pie">
        <div className="landing-pie-marca">
          <span className="marca-icono" aria-hidden="true">R</span>
          <div>
            <strong>Repostería</strong>
            <span>© {anio} · Sistema de gestión</span>
          </div>
        </div>
        <nav className="landing-pie-nav" aria-label="Enlaces del pie de página">
          <Link to="/login">Iniciar sesión</Link>
          <Link to="/registro">Crear cuenta</Link>
          <Link to="/catalogo">Catálogo</Link>
        </nav>
      </footer>
    </div>
  )
}
