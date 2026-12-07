import { type ChangeEvent, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { actualizarContrasena } from '../api'
import { useEnvio } from '../auth/useEnvio'
import type { ReglaCampo } from '../auth/validaciones'
import { useFormularioValidado } from '../hooks/useFormularioValidado'
import CampoPassword from '../components/CampoPassword'
import Encabezado from '../components/Encabezado'
import { AlertaValidacion, CampoValidado } from '../components/Validacion'
import type { EstadoRuta } from '../types'

type FormularioContrasena = {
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

  function obtenerReglas(actual: FormularioContrasena): Record<keyof FormularioContrasena, ReglaCampo> {
    return {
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
    }
  }

  const {
    datos: formulario,
    errores: erroresCampos,
    cambiarCampo,
    validar,
  } = useFormularioValidado<FormularioContrasena>(inicial, obtenerReglas)
  const { error, cargando, enviar, setError } = useEnvio()

  if (!username || !useremail) {
    return <Navigate to="/recuperacion" replace />
  }

  const cambiar = (campo: keyof FormularioContrasena) => (evento: ChangeEvent<HTMLInputElement>) => {
    setError('')
    cambiarCampo(campo, evento.target.value)
  }

  const hacerCambio = (evento: FormEvent<HTMLFormElement>) =>
    enviar(evento, async () => {
      if (!validar()) {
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
          <Link className="enlace" to="/recuperacion">
            Solicitar otro
          </Link>
        </p>
      </section>
    </main>
  )
}
