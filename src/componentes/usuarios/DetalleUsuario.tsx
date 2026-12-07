import { Pencil } from 'lucide-react'
import type { UsuarioVista } from '../../interfaces/Usuario'
import { AlertaValidacion } from '../Validacion'

interface Props {
  usuario: UsuarioVista
  error?: string
  onCerrar: () => void
  onModificar: (usuario: UsuarioVista) => void
}

/** Ficha de usuario: datos base sin la contraseña (por seguridad nunca se muestra). */
export function DetalleUsuario({ usuario, error, onCerrar, onModificar }: Props) {
  return (
    <>
      <AlertaValidacion error={error} />
      <div className="detail-list">
        <div><span>Nombre de usuario</span><strong>{usuario.username}</strong></div>
        <div><span>Correo electrónico</span><strong>{usuario.useremail}</strong></div>
        <div><span>Rol</span><strong>{usuario.rolNombre}</strong></div>
        <div>
          <span>Estado</span>
          <strong>{usuario.userest === 'ACT' ? 'Activo' : 'Inactivo'}</strong>
        </div>
        <div><span>Código de usuario</span><strong>#{usuario.usercod}</strong></div>
        <div className="privacy-note">La contraseña no se muestra por seguridad.</div>
        <div className="form-actions">
          <button className="secondary-btn" onClick={onCerrar}>Cerrar</button>
          <button className="primary-btn" onClick={() => onModificar(usuario)}>
            <Pencil size={16} /> Modificar
          </button>
        </div>
      </div>
    </>
  )
}
