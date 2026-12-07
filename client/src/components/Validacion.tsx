import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'

interface MensajeCampoProps {
  error?: string | null
  ayuda?: string
  id?: string
}

/**
 * Componente reutilizable para mostrar el error de validación específico de un campo
 * o su texto de ayuda cuando no hay error.
 */
export function MensajeCampo({ error, ayuda, id }: MensajeCampoProps) {
  if (error) {
    return (
      <small id={id} className="campo-error-msg" role="alert">
        <AlertCircle size={13} aria-hidden="true" />
        <span>{error}</span>
      </small>
    )
  }

  if (ayuda) {
    return (
      <small id={id} className="ayuda-campo">
        {ayuda}
      </small>
    )
  }

  return null
}

interface AlertaValidacionProps {
  error?: string
  errores?: Record<string, string>
  aviso?: string
  tituloError?: string
}

/**
 * Componente reutilizable de alerta descriptiva para formularios y pantallas.
 * Resume errores por campo o errores generales del servidor.
 */
export function AlertaValidacion({
  error,
  errores,
  aviso,
  tituloError = 'Por favor corrige los siguientes campos antes de continuar:',
}: AlertaValidacionProps) {
  const listaErrores = errores ? Object.values(errores).filter(Boolean) : []
  const hayErrores = Boolean(error) || listaErrores.length > 0

  if (!hayErrores && !aviso) return null

  return (
    <>
      {hayErrores && (
        <div className="alerta-validacion error" role="alert">
          <AlertCircle size={18} className="alerta-icono" aria-hidden="true" />
          <div className="alerta-contenido">
            {error && <p className="alerta-principal">{error}</p>}
            {listaErrores.length > 0 && (
              <>
                {!error && <p className="alerta-principal">{tituloError}</p>}
                <ul className="alerta-lista">
                  {listaErrores.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {aviso && !hayErrores && (
        <div className="alerta-validacion exito" role="status">
          <CheckCircle2 size={18} className="alerta-icono" aria-hidden="true" />
          <div className="alerta-contenido">
            <p className="alerta-principal">{aviso}</p>
          </div>
        </div>
      )}
    </>
  )
}

interface CampoValidadoProps {
  id?: string
  etiqueta: string
  requerido?: boolean
  error?: string | null
  ayuda?: string
  className?: string
  children: ReactNode
}

/**
 * Envoltorio reutilizable para cualquier input/select/textarea con etiqueta,
 * indicador de campo obligatorio, estado visual de error y mensaje descriptivo.
 */
export function CampoValidado({
  id,
  etiqueta,
  requerido,
  error,
  ayuda,
  className = '',
  children,
}: CampoValidadoProps) {
  return (
    <div className={`campo-validado ${error ? 'tiene-error' : ''} ${className}`.trim()}>
      <label htmlFor={id}>
        <span>
          {etiqueta}
          {requerido && <abbr className="marca-requerido" title="Campo obligatorio"> *</abbr>}
        </span>
      </label>
      {children}
      <MensajeCampo id={id ? `${id}-error` : undefined} error={error} ayuda={ayuda} />
    </div>
  )
}
