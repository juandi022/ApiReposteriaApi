import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { registro } from '../api'
import { useEnvio } from '../auth/useEnvio'
import { validarCampo, validarFormulario, type ReglaCampo } from '../auth/validaciones'
import CampoPassword from '../componentes/CampoPassword'
import Encabezado from '../componentes/Encabezado'
import { AlertaValidacion, CampoValidado } from '../componentes/Validacion'

interface FormularioRegistro {
  useremail: string
  username: string
  userpswd: string
  confirmar: string
}

const inicial: FormularioRegistro = { useremail: '', username: '', userpswd: '', confirmar: '' }

export default function Registro() {
  const navegar = useNavigate()
  const [formulario, setFormulario] = useState<FormularioRegistro>(inicial)
  const [erroresCampos, setErroresCampos] = useState<Record<string, string>>({})
  const { error, cargando, enviar, setError } = useEnvio()

  const obtenerReglas = (actual: FormularioRegistro): Record<keyof FormularioRegistro, ReglaCampo> => ({
    useremail: {
      etiqueta: 'Correo electrónico',
      requerido: true,
      tipo: 'correo',
      maxLength: 120,
    },
    username: {
      etiqueta: 'Nombre de usuario',
      requerido: true,
      minLength: 3,
      maxLength: 80,
    },
    userpswd: {
      etiqueta: 'Contraseña',
      requerido: true,
      tipo: 'contrasena',
    },
    confirmar: {
      etiqueta: 'Confirmar contraseña',
      requerido: true,
      personalizado: (valor) =>
        valor !== actual.userpswd ? 'La confirmación de contraseña no coincide con la contraseña ingresada.' : null,
    },
  })

  const cambiar = (campo: keyof FormularioRegistro) => (evento: ChangeEvent<HTMLInputElement>) => {
    const valor = evento.target.value
    setError('')
    const siguiente = { ...formulario, [campo]: valor }
    setFormulario(siguiente)

    if (erroresCampos[campo]) {
      const reglas = obtenerReglas(siguiente)
      const msg = validarCampo(valor, reglas[campo])
      setErroresCampos((actual) => {
        const copia = { ...actual }
        if (msg) copia[campo] = msg
        else delete copia[campo]
        return copia
      })
    }
  }

  const hacerRegistro = (evento: FormEvent<HTMLFormElement>) =>
    enviar(evento, async () => {
      const validacion = validarFormulario(formulario, obtenerReglas(formulario))
      setErroresCampos(validacion)
      if (Object.keys(validacion).length > 0) {
        return
      }

      await registro({
        useremail: formulario.useremail.trim(),
        username: formulario.username.trim(),
        userpswd: formulario.userpswd,
      })
      navegar('/login', {
        state: { mensaje: 'Cuenta creada con éxito. Ahora puedes iniciar sesión.' },
      })
    })

  return (
    <main className="layout">
      <section className="tarjeta">
        <Encabezado
          titulo="Crear cuenta"
          subtitulo="Regístrate como cliente de la repostería"
        />

        <AlertaValidacion error={error} errores={erroresCampos} />

        <form onSubmit={hacerRegistro} noValidate>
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

          <CampoValidado
            id="username"
            etiqueta="Nombre de usuario"
            requerido
            error={erroresCampos.username}
            ayuda="Entre 3 y 80 caracteres."
          >
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Ej. maria_lopez"
              value={formulario.username}
              onChange={cambiar('username')}
            />
          </CampoValidado>

          <CampoValidado
            id="userpswd"
            etiqueta="Contraseña"
            requerido
            error={erroresCampos.userpswd}
            ayuda="Mínimo 8 caracteres, una mayúscula, un número y un símbolo."
          >
            <CampoPassword
              id="userpswd"
              name="userpswd"
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              required={false}
              value={formulario.userpswd}
              onChange={cambiar('userpswd')}
            />
          </CampoValidado>

          <CampoValidado
            id="confirmar"
            etiqueta="Confirmar contraseña"
            requerido
            error={erroresCampos.confirmar}
          >
            <CampoPassword
              id="confirmar"
              name="confirmar"
              autoComplete="new-password"
              placeholder="Repite tu contraseña"
              required={false}
              value={formulario.confirmar}
              onChange={cambiar('confirmar')}
            />
          </CampoValidado>

          <button className="boton primario" type="submit" disabled={cargando}>
            {cargando ? 'Creando cuenta…' : 'Registrarme'}
          </button>
        </form>

        <p className="pie">
          ¿Ya tienes una cuenta?{' '}
          <Link className="enlace" to="/login">
            Iniciar sesión
          </Link>
        </p>
      </section>
    </main>
  )
}
