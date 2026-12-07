import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { UsuarioVista } from '../../interfaces/Usuario'
import { usuarioService } from '../../Services/usuarioService'
import { AlertaValidacion } from '../Validacion'

interface Props {
  usuario: UsuarioVista
  /** Se llama tras inactivar con el mensaje para el listado. */
  onEliminado: (mensaje: string) => void | Promise<void>
  onCancelar: () => void
}

/**
 * Confirmación de inactivación (soft-delete): conserva el historial del
 * usuario sin borrar el registro, para no afectar claves foráneas.
 */
export function PantallaInactivar({ usuario, onEliminado, onCancelar }: Props) {
  const [ocupando, setOcupando] = useState(false)
  const [error, setError] = useState('')

  async function confirmarEliminar() {
    setOcupando(true)
    setError('')
    try {
      await usuarioService.eliminar(usuario.usercod)
      await onEliminado(`El usuario "${usuario.username}" pasó a estado Inactivo.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo inactivar el usuario.')
    } finally {
      setOcupando(false)
    }
  }

  return (
    <>
      <AlertaValidacion error={error} />
      <div className="delete-content">
        <div className="delete-warning"><Trash2 size={24} /></div>
        <h3>¿Inactivar este usuario?</h3>
        <p>
          La cuenta <strong>{usuario.username}</strong> ({usuario.useremail}) cambiará a estado{' '}
          <strong>Inactivo</strong> para conservar su historial sin afectar claves foráneas.
        </p>
        <div className="form-actions">
          <button className="secondary-btn" onClick={onCancelar}>Cancelar</button>
          <button
            className="delete-btn"
            disabled={ocupando}
            onClick={() => void confirmarEliminar()}
          >
            {ocupando ? 'Inactivando...' : 'Sí, inactivar'}
          </button>
        </div>
      </div>
    </>
  )
}
