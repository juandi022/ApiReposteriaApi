import { Link } from "react-router-dom";
import "./Landing.css";

// Cambia estas rutas si en tu proyecto se llaman distinto
const RUTAS = {
  login: "/login",
  catalogo: "/catalogo",
  registro: "/registro",
};


const LOGO = "/logo.png";
const PORTADA = "/portada.jpeg"; // cambia esta imagen por la que quieras

const MAPA = "https://www.google.com/maps?q=14.46236,-87.6455778&z=17&output=embed";
const COMO_LLEGAR = "https://www.google.com/maps/search/?api=1&query=14.46236,-87.6455778";

const BENEFICIOS = [
  { icono: "🧁", titulo: "Catálogo en línea", texto: "Mira los productos, sus detalles y la disponibilidad." },
  { icono: "🛒", titulo: "Pide fácil", texto: "Agrega tus favoritos al carrito y haz tu pedido en minutos." },
  { icono: "🧾", titulo: "Tu historial", texto: "Consulta las compras que has hecho cuando quieras." },
];

const PASOS = [
  { titulo: "Inicia sesión", texto: "Entra con tu cuenta." },
  { titulo: "Elige tus postres", texto: "Explora el catálogo y llena tu carrito." },
  { titulo: "Confirma tu pedido", texto: "Realiza el pago y listo." },
];

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <img src={LOGO} alt="Repostería Ana" className="lp-logo" />
        <nav>
          <a href="#beneficios">Beneficios</a>
          <a href="#pasos">Cómo pedir</a>
          <a href="#contacto">Contacto y ubicación</a>
          <Link to={RUTAS.login} className="lp-btn lp-btn-borde">Iniciar sesión</Link>
        </nav>
      </header>

      <section className="lp-hero">
        <div>
          <p className="lp-etiqueta">Desde 1971 en Comayagua</p>
          <h1>Postres que endulzan cualquier momento</h1>
          <p>Descubre nuestro catálogo y haz tu pedido en línea, sin complicaciones.</p>
          <div className="lp-acciones">
            <Link to={RUTAS.catalogo} className="lp-btn">Ver catálogo</Link>
            <Link to={RUTAS.registro} className="lp-btn lp-btn-borde">Crear cuenta</Link>
          </div>
        </div>
        <img src={PORTADA} alt="Productos de Repostería Ana" className="lp-imagen" />
      </section>

      <section id="beneficios" className="lp-seccion">
        <h2>Todo en un solo lugar</h2>
        <div className="lp-grid">
          {BENEFICIOS.map((b) => (
            <article key={b.titulo} className="lp-card">
              <span className="lp-icono">{b.icono}</span>
              <h3>{b.titulo}</h3>
              <p>{b.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="pasos" className="lp-seccion">
        <h2>¿Cómo pedir?</h2>
        <ol className="lp-grid">
          {PASOS.map((p, i) => (
            <li key={p.titulo} className="lp-card">
              <span className="lp-numero">{i + 1}</span>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="contacto" className="lp-seccion">
        <h2>Contacto y ubicación</h2>
        <div className="lp-contacto">
          <div className="lp-card">
            <h3>Llámanos</h3>
            <p><a href="tel:+50427720037">2772-0037</a></p>
            <p><a href="tel:+50498223689">9822-3689</a></p>
            <h3>Visítanos</h3>
            <p>Boulevard 4 Centenario, Comayagua, Honduras</p>
            <h3>Horario</h3>
            <p>Lunes a sábado: 8:00 a.m. a 6:00 p.m.</p>
            <p>Domingo: cerrado</p>
            <a href={COMO_LLEGAR} target="_blank" rel="noreferrer" className="lp-btn">Cómo llegar</a>
          </div>
          <iframe src={MAPA} title="Ubicación de Repostería Ana" className="lp-mapa" loading="lazy" />
        </div>
      </section>

      <section className="lp-cta">
        <h2>¿Se te antojó algo dulce?</h2>
        <Link to={RUTAS.catalogo} className="lp-btn lp-btn-claro">Explorar productos</Link>
      </section>

      <footer className="lp-footer">© {new Date().getFullYear()} Repostería Ana</footer>
    </div>
  );
}
