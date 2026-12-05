import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { enviarPin } from '../api'
import { useEnvio } from '../auth/useEnvio'
import { validarCampo, validarFormulario, type ReglaCampo } from '../auth/validaciones'
import Encabezado from '../componentes/Encabezado'
import { AlertaValidacion, CampoValidado } from '../componentes/Validacion'

interface FormularioRecuperacion {
  username: string
  useremail: string
}

const REGLAS_RECUPERACION: Record<keyof FormularioRecuperacion, ReglaCampo> = {
  username: {
    etiqueta: 'Nombre de usuario',
    requerido: true,
    minLength: 3,
    maxLength: 80,
  },
  useremail: {
    etiqueta: 'Correo electrónico',
    requerido: true,
    tipo: 'correo',
    maxLength: 120,
  },
}

export default function Recuperacion() {
  const navegar = useNavigate()
  const [formulario, setFormulario] = useState<FormularioRecuperacion>({ username: '', useremail: '' })
  const [erroresCampos, setErroresCampos] = useState<Record<string, string>>({})
  const { error, cargando, enviar, setError } = useEnvio()

  const cambiar = (campo: keyof FormularioRecuperacion) => (evento: ChangeEvent<HTMLInputElement>) => {
    const valor = evento.target.value
    setError('')
    setFormulario((actual) => ({ ...actual, [campo]: valor }))
    if (erroresCampos[campo]) {
      const msg = validarCampo(valor, REGLAS_RECUPERACION[campo])
      setErroresCampos((actual) => {
        const copia = { ...actual }
        if (msg) copia[campo] = msg
        else delete copia[campo]
        return copia
      })
    }
  }

  const hacerRecuperacion = (evento: FormEvent<HTMLFormElement>) =>
    enviar(evento, async () => {
      const validacion = validarFormulario(formulario, REGLAS_RECUPERACION)
      setErroresCampos(validacion)
      if (Object.keys(validacion).length > 0) {
        return
      }
      const { username, useremail } = formulario
      await enviarPin({ username: username.trim(), useremail: useremail.trim() })
      navegar('/recuperar/nueva-contrasena', {
        state: {
          username: username.trim(),
          useremail: useremail.trim(),
          mensaje: 'Te enviamos un PIN de verificación a tu correo electrónico.',
        },
      })
    })

  return (
    <main className="layout">
      <section className="tarjeta">
        <Encabezado
          titulo="Recuperar contraseña"
          subtitulo="Ingresa tus datos para enviarte un PIN de verificación"
        />

        <AlertaValidacion error={error} errores={erroresCampos} />

        <form onSubmit={hacerRecuperacion} noValidate>
          <CampoValidado
            id="username"
            etiqueta="Nombre de usuario"
            requerido
            error={erroresCampos.username}
          >
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Tu usuario"
              value={formulario.username}
              onChange={cambiar('username')}
            />
          </CampoValidado>

          <CampoValidado
            id="useremail"
            etiqueta="Correo electrónico"
            requerido
            error={erroresCampos.useremail}
          >
            <input
              id="useremail"
              name="useremail"
              type="email"
              autoComplete="email"
              placeholder="cliente@correo.com"
              value={formulario.useremail}
              onChange={cambiar('useremail')}
            />
          </CampoValidado>

          <button className="boton primario" type="submit" disabled={cargando}>
            {cargando ? 'Enviando PIN…' : 'Enviar PIN'}
          </button>
        </form>

        <p className="pie">
          <Link className="enlace" to="/login">
            Volver a iniciar sesión
          </Link>
        </p>
      </section>
    </main>
  )
}
