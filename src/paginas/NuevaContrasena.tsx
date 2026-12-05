import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { actualizarContrasena } from '../api'
import { useEnvio } from '../auth/useEnvio'
import { validarCampo, validarFormulario, type ReglaCampo } from '../auth/validaciones'
import CampoPassword from '../componentes/CampoPassword'
import Encabezado from '../componentes/Encabezado'
import { AlertaValidacion, CampoValidado } from '../componentes/Validacion'
import type { EstadoRuta } from '../tipos'

interface FormularioContrasena {
  pin: string
  userpswdNueva: string
  confirmar: string
}

const inicial: FormularioContrasena = { pin: '', userpswdNueva: '', confirmar: '' }

export default function NuevaContrasena() {
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const estado = ubicacion.state as EstadoRuta | null
  const username = estado?.username
  const useremail = estado?.useremail
  const mensaje = estado?.mensaje
  const [formulario, setFormulario] = useState<FormularioContrasena>(inicial)
  const [erroresCampos, setErroresCampos] = useState<Record<string, string>>({})
  const { error, cargando, enviar, setError } = useEnvio()

  if (!username || !useremail) {
    return <Navigate to="/recuperar" replace />
  }

  const obtenerReglas = (actual: FormularioContrasena): Record<keyof FormularioContrasena, ReglaCampo> => ({
    pin: {
      etiqueta: 'PIN de verificación',
      requerido: true,
      tipo: 'pin',
    },
    userpswdNueva: {
      etiqueta: 'Nueva contraseña',
      requerido: true,
      tipo: 'contrasena',
    },
    confirmar: {
      etiqueta: 'Confirmar contraseña',
      requerido: true,
      personalizado: (valor) =>
        valor !== actual.userpswdNueva
          ? 'La confirmación de contraseña no coincide con la nueva contraseña.'
          : null,
    },
  })

  const cambiar = (campo: keyof FormularioContrasena) => (evento: ChangeEvent<HTMLInputElement>) => {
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

  const hacerCambio = (evento: FormEvent<HTMLFormElement>) =>
    enviar(evento, async () => {
      const validacion = validarFormulario(formulario, obtenerReglas(formulario))
      setErroresCampos(validacion)
      if (Object.keys(validacion).length > 0) {
        return
      }

      await actualizarContrasena({
        username,
        useremail,
        pin: formulario.pin.trim(),
        userpswdNueva: formulario.userpswdNueva,
      })
      navegar('/login', {
        state: { mensaje: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' },
      })
    })

  return (
    <main className="layout">
      <section className="tarjeta">
        <Encabezado
          titulo="Nueva contraseña"
          subtitulo={`Ingresa el PIN enviado a ${useremail}`}
        />

        <AlertaValidacion aviso={mensaje} error={error} errores={erroresCampos} />

        <form onSubmit={hacerCambio} noValidate>
          <CampoValidado
            id="pin"
            etiqueta="PIN de verificación"
            requerido
            error={erroresCampos.pin}
          >
            <input
              id="pin"
              name="pin"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="PIN recibido por correo"
              value={formulario.pin}
              onChange={cambiar('pin')}
            />
          </CampoValidado>

          <CampoValidado
            id="userpswdNueva"
            etiqueta="Nueva contraseña"
            requerido
            error={erroresCampos.userpswdNueva}
            ayuda="Mínimo 8 caracteres, una mayúscula, un número y un símbolo."
          >
            <CampoPassword
              id="userpswdNueva"
              name="userpswdNueva"
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              required={false}
              value={formulario.userpswdNueva}
              onChange={cambiar('userpswdNueva')}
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
              placeholder="Repite la nueva contraseña"
              required={false}
              value={formulario.confirmar}
              onChange={cambiar('confirmar')}
            />
          </CampoValidado>

          <button className="boton primario" type="submit" disabled={cargando}>
            {cargando ? 'Guardando…' : 'Actualizar contraseña'}
          </button>
        </form>

        <p className="pie">
          ¿No recibiste el PIN?{' '}
          <Link className="enlace" to="/recuperar">
            Solicitar otro
          </Link>
        </p>
      </section>
    </main>
  )
}
