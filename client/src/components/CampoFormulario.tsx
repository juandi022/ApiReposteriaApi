import { type ChangeEvent } from 'react'
import type { Opcion } from '../types'
import type { DefinicionCampo } from './definicionesCampo'
import { MensajeCampo } from './Validacion'

interface CampoFormularioProps {
  definicion: DefinicionCampo
  valor: string
  onChange: (nombre: string, valor: string) => void
  opciones?: Opcion[]
  deshabilitado?: boolean
  prefijo?: string
  error?: string | null
}

/** Campo controlado genérico: input, select o textarea según la definición. */
export function CampoFormulario({
  definicion,
  valor,
  onChange,
  opciones = [],
  deshabilitado = false,
  prefijo = 'campo',
  error,
}: CampoFormularioProps) {
  const id = `${prefijo}-${definicion.nombre}`
  const comun = {
    id,
    name: definicion.nombre,
    value: valor,
    onChange: (evento: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      onChange(definicion.nombre, evento.target.value),
    disabled: deshabilitado,
    maxLength: definicion.maxLength,
    min: definicion.min,
    step: definicion.step,
    placeholder: definicion.placeholder,
    autoComplete: definicion.autoComplete,
  }

  return (
    <div className={`campo ${error ? 'tiene-error' : ''}`.trim()}>
      <label htmlFor={id}>
        {definicion.etiqueta}
        {definicion.requerido && !deshabilitado && (
          <abbr className="marca-requerido" title="Campo obligatorio"> *</abbr>
        )}
      </label>
      {definicion.tipo === 'select' ? (
        <select {...comun}>
          <option value="">{definicion.placeholder || 'Selecciona una opción'}</option>
          {opciones.map((opcion) => (
            <option key={String(opcion.valor)} value={opcion.valor}>
              {opcion.etiqueta}
            </option>
          ))}
        </select>
      ) : definicion.tipo === 'textarea' ? (
        <textarea {...comun} rows={3} />
      ) : (
        <input {...comun} type={definicion.tipo || 'text'} />
      )}
      <MensajeCampo id={`${id}-error`} error={error} ayuda={definicion.ayuda} />
    </div>
  )
}
