import { Eye, Pencil, Trash2, UserRound } from 'lucide-react'
import type { UsuarioVista } from '../../interfaces/Usuario'

interface Props {
  usuarios: UsuarioVista[]
  onMostrar: (usuario: UsuarioVista) => void
  onModificar: (usuario: UsuarioVista) => void
  onInactivar: (usuario: UsuarioVista) => void
}

/** Tabla del listado de usuarios con sus acciones por fila. */
export function TablaUsuarios({ usuarios, onMostrar, onModificar, onInactivar }: Props) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>USUARIO</th>
            <th>ROL</th>
            <th>ESTADO</th>
            <th className="actions-heading">ACCIONES</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map((u) => (
            <tr key={u.usercod}>
              <td>
                <div className="user-cell">
                  <div className="user-avatar"><UserRound size={18} /></div>
                  <div>
                    <strong>{u.username}</strong>
                    <span>{u.useremail}</span>
                  </div>
                </div>
              </td>
              <td><span className="role-pill">{u.rolNombre}</span></td>
              <td>
                <span className={`state-pill ${u.userest === 'ACT' ? 'is-active' : 'is-inactive'}`}>
                  <i />
                  {u.userest === 'ACT' ? 'Activo' : 'Inactivo'}
                </span>
              </td>
              <td>
                <div className="row-actions">
                  <button title="Mostrar" onClick={() => onMostrar(u)}><Eye size={17} /></button>
                  <button title="Modificar" onClick={() => onModificar(u)}><Pencil size={17} /></button>
                  {u.userest === 'ACT' && (
                    <button title="Inactivar" className="danger-icon" onClick={() => onInactivar(u)}>
                      <Trash2 size={17} />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
