import { useState, type FormEvent } from 'react'
import { type ReglaCampo } from '../../auth/validaciones'
import { useFormularioValidado } from '../../hooks/useFormularioValidado'
import type { AsignacionRol, RolApi, UsuarioVista } from '../../interfaces/Usuario'
import { usuarioService } from '../../Services/usuarioService'
import { AlertaValidacion, CampoValidado } from '../Validacion'

type Formulario = {
  username: string
  useremail: string
  userpswd: string
  rolescod: string
  userest: string
}

const INICIAL: Formulario = { username: '', useremail: '', userpswd: '', rolescod: '', userest: 'ACT' }

const obtenerReglas = (
  esEdicion: boolean,
): Partial<Record<keyof Formulario, ReglaCampo>> => {
  const reglas: Partial<Record<keyof Formulario, ReglaCampo>> = {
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
    userest: {
      etiqueta: 'Estado',
      requerido: true,
    },
  }

  if (!esEdicion) {
    reglas.userpswd = {
      etiqueta: 'Contraseña',
      requerido: true,
      tipo: 'contrasena',
    }
  }

  return reglas
}

const desdeUsuario = (usuario: UsuarioVista): Formulario => ({
  username: usuario.username,
  useremail: usuario.useremail,
  userpswd: '',
  rolescod: usuario.rolescod || '',
  userest: usuario.userest || 'ACT',
})

interface Props {
  /** Usuario a editar; null cuando se crea uno nuevo. */
  usuario: UsuarioVista | null
  roles: RolApi[]
  /** Asignaciones vigentes, necesarias para mover al usuario de rol al editar. */
  asignaciones: AsignacionRol[]
  onGuardado: (mensaje: string) => void | Promise<void>
  onCancelar: () => void
}

/**
 * Alta/edición de usuarios. Además del registro base, gestiona la
 * asignación de rol (quitar el anterior y asignar el nuevo al cambiarlo).
 */
export function FormularioUsuario({ usuario, roles, asignaciones, onGuardado, onCancelar }: Props) {
  const esEdicion = Boolean(usuario)
  const { datos, errores, cambiarCampo, validar } = useFormularioValidado(
    usuario ? desdeUsuario(usuario) : INICIAL,
    () => obtenerReglas(esEdicion),
  )
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  function actualizarCampo(campo: keyof Formulario, valor: string) {
    setError('')
    cambiarCampo(campo, valor)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!validar()) return

    setGuardando(true)
    try {
      if (!usuario) {
        const nuevo = await usuarioService.crear({
          username: datos.username.trim(),
          useremail: datos.useremail.trim(),
          userpswd: datos.userpswd,
          userpswdest: 'ACT',
          userest: datos.userest,
          usertipo: datos.rolescod || undefined,
        })
        if (datos.rolescod) await usuarioService.asignarRol(Number(nuevo.usercod), datos.rolescod)
        await onGuardado('Usuario agregado correctamente.')
      } else {
        await usuarioService.actualizar(usuario.usercod, {
          username: datos.username.trim(),
          useremail: datos.useremail.trim(),
          userest: datos.userest,
          usertipo: datos.rolescod || undefined,
        })
        const anterior = usuario.rolescod
        if (datos.rolescod && datos.rolescod !== anterior) {
          const asignacionActiva = asignaciones.find(
            (a) => Number(a.usercod) === usuario.usercod && a.rolescod === anterior,
          )
          if (asignacionActiva) await usuarioService.quitarRol(usuario.usercod, anterior!)
          await usuarioService.asignarRol(usuario.usercod, datos.rolescod)
        }
        await onGuardado('Cambios guardados correctamente.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <AlertaValidacion error={error} errores={errores} />
      <form onSubmit={guardar} noValidate>
        <div className="form-grid">
          <CampoValidado
            id="usuario-username"
            etiqueta="Nombre de usuario"
            requerido
            error={errores.username}
            ayuda="Entre 3 y 80 caracteres."
          >
            <input
              id="usuario-username"
              maxLength={80}
              value={datos.username}
              onChange={(e) => actualizarCampo('username', e.target.value)}
              placeholder="Ej. usuario01"
            />
          </CampoValidado>
          <CampoValidado
            id="usuario-useremail"
            etiqueta="Correo electrónico"
            requerido
            error={errores.useremail}
          >
            <input
              id="usuario-useremail"
              type="email"
              value={datos.useremail}
              onChange={(e) => actualizarCampo('useremail', e.target.value)}
              placeholder="usuario@correo.com"
            />
          </CampoValidado>
          {!esEdicion && (
            <CampoValidado
              id="usuario-userpswd"
              etiqueta="Contraseña"
              requerido
              error={errores.userpswd}
              ayuda="Debe incluir mayúscula, número y símbolo (mín. 8 caracteres)."
            >
              <input
                id="usuario-userpswd"
                type="password"
                value={datos.userpswd}
                onChange={(e) => actualizarCampo('userpswd', e.target.value)}
                placeholder="Mínimo 8 caracteres"
              />
            </CampoValidado>
          )}
          <CampoValidado id="usuario-rolescod" etiqueta="Rol" error={errores.rolescod}>
            <select
              id="usuario-rolescod"
              value={datos.rolescod}
              onChange={(e) => actualizarCampo('rolescod', e.target.value)}
            >
              <option value="">Seleccionar rol</option>
              {roles.map((r) => (
                <option key={r.rolescod} value={r.rolescod}>
                  {r.rolesdsc || r.rolescod}
                </option>
              ))}
            </select>
          </CampoValidado>
          <CampoValidado id="usuario-userest" etiqueta="Estado" requerido error={errores.userest}>
            <select
              id="usuario-userest"
              value={datos.userest}
              onChange={(e) => actualizarCampo('userest', e.target.value)}
            >
              <option value="ACT">Activo</option>
              <option value="INA">Inactivo</option>
            </select>
          </CampoValidado>
        </div>
        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onCancelar}>
            Cancelar
          </button>
          <button disabled={guardando} className="primary-btn" type="submit">
            {guardando ? 'Guardando...' : 'Guardar usuario'}
          </button>
        </div>
      </form>
    </>
  )
}
