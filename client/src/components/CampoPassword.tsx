import { useEffect, useRef, useState, type ChangeEvent } from 'react'

function Ojo({ visible }: { visible: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="3" />
      {!visible && <path d="M4 4l16 16" strokeLinecap="round" />}
    </svg>
  )
}

interface CampoPasswordProps {
  id: string
  name: string
  value: string
  onChange: (evento: ChangeEvent<HTMLInputElement>) => void
  placeholder?: string
  autoComplete?: string
  required?: boolean
}

export default function CampoPassword({
  id,
  name,
  value,
  onChange,
  placeholder,
  autoComplete,
  required = true,
}: CampoPasswordProps) {
  const [visible, setVisible] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // Recuerda si el campo estaba enfocado y dónde estaba el cursor antes de
  // cambiar el tipo; al alternar password<->text el navegador suele perder el
  // foco y reposicionar el cursor, lo que se percibe como un botón "bugueado".
  const focoPrevio = useRef<{ activo: boolean; inicio: number | null }>({
    activo: false,
    inicio: null,
  })

  useEffect(() => {
    const input = inputRef.current
    if (!input || !focoPrevio.current.activo) return
    input.focus()
    const pos = focoPrevio.current.inicio ?? input.value.length
    try {
      input.setSelectionRange(pos, pos)
    } catch {
      // Algunos tipos de input no soportan selección; no es crítico.
    }
  }, [visible])

  const alternar = () => {
    const input = inputRef.current
    focoPrevio.current = {
      activo: document.activeElement === input,
      inicio: input ? input.selectionStart : null,
    }
    setVisible((actual) => !actual)
  }

  return (
    <div className="input-wrap">
      <input
        ref={inputRef}
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
      />
      <button
        type="button"
        className="toggle-password"
        onClick={alternar}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      >
        <Ojo visible={visible} />
      </button>
    </div>
  )
}
