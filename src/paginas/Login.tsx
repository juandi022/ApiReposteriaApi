import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useEnvio } from '../auth/useEnvio'
import { validarCampo, validarFormulario, type ReglaCampo } from '../auth/validaciones'
import CampoPassword from '../componentes/CampoPassword'
import Encabezado from '../componentes/Encabezado'
import { AlertaValidacion, CampoValidado } from '../componentes/Validacion'
import type { EstadoRuta } from '../tipos'

interface FormularioLogin {
  identificador: string
  userpswd: string
}

const REGLAS_LOGIN: Record<keyof FormularioLogin, ReglaCampo> = {
  identificador: {
    etiqueta: 'Usuario o correo electrónico',
    requerido: true,
    minLength: 3,
    maxLength: 120,
  },
  userpswd: {
    etiqueta: 'Contraseña',
    requerido: true,
    minLength: 4,
  },
}

export default function Login() {
  const { login } = useAuth()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const [formulario, setFormulario] = useState<FormularioLogin>({ identificador: '', userpswd: '' })
  const [erroresCampos, setErroresCampos] = useState<Record<string, string>>({})
  const { error, cargando, enviar, setError } = useEnvio()

  const estado = ubicacion.state as EstadoRuta | null
  const [aviso, setAviso] = useState(estado?.mensaje || '')
  const destino = estado?.from?.pathname || '/inicio'

  useEffect(() => {
    const guardado = sessionStorage.getItem('reposteria_aviso_sesion')
    if (guardado) {
      sessionStorage.removeItem('reposteria_aviso_sesion')
      setAviso(guardado)
    }
  }, [])

  const cambiar = (campo: keyof FormularioLogin) => (evento: ChangeEvent<HTMLInputElement>) => {
    const valor = evento.target.value
    setError('')
    setFormulario((actual) => ({ ...actual, [campo]: valor }))
    if (erroresCampos[campo]) {
      const msg = validarCampo(valor, REGLAS_LOGIN[campo])
      setErroresCampos((actual) => {
        const copia = { ...actual }
        if (msg) copia[campo] = msg
        else delete copia[campo]
        return copia
      })
    }
  }

  const hacerLogin = (evento: FormEvent<HTMLFormElement>) =>
    enviar(evento, async () => {
      const validacion = validarFormulario(formulario, REGLAS_LOGIN)
      setErroresCampos(validacion)
      if (Object.keys(validacion).length > 0) {
        return
      }
      await login(formulario.identificador.trim(), formulario.userpswd)
      navegar(destino, { replace: true })
    })

  return (
    <main className="layout">
      <section className="tarjeta">
        <Encabezado
          titulo="Iniciar sesión"
          subtitulo="Accede a tu cuenta de repostería"
        />

        <AlertaValidacion aviso={aviso} error={error} errores={erroresCampos} />

        <form onSubmit={hacerLogin} noValidate>
          <CampoValidado
            id="identificador"
            etiqueta="Usuario o correo electrónico"
            requerido
            error={erroresCampos.identificador}
          >
            <input
              id="identificador"
              name="identificador"
              type="text"
              autoComplete="username"
              placeholder="cliente o cliente@correo.com"
              value={formulario.identificador}
              onChange={cambiar('identificador')}
            />
          </CampoValidado>

          <CampoValidado
            id="userpswd"
            etiqueta="Contraseña"
            requerido
            error={erroresCampos.userpswd}
          >
            <CampoPassword
              id="userpswd"
              name="userpswd"
              autoComplete="current-password"
              placeholder="Tu contraseña"
              required={false}
              value={formulario.userpswd}
              onChange={cambiar('userpswd')}
            />
          </CampoValidado>

          <div className="fila-secundaria">
            <Link className="enlace" to="/recuperar">
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <button className="boton primario" type="submit" disabled={cargando}>
            {cargando ? 'Ingresando…' : 'Entrar'}
          </button>
        </form>

        <p className="pie">
          ¿Aún no tienes cuenta?{' '}
          <Link className="enlace" to="/registro">
            Crear cuenta
          </Link>
        </p>
      </section>
    </main>
  )
}
