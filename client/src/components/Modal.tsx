import { useEffect, useRef, type ReactNode } from 'react'

interface ModalProps {
  /** Controla si la ventana está visible; al ser falsa no monta nada. */
  abierto: boolean
  onCerrar: () => void
  /** Texto pequeño que aparece sobre el título (p. ej. el nombre del módulo). */
  modulo?: string
  titulo: string
  subtitulo?: ReactNode
  /** Id usado por aria-labelledby; debe ser único por modal. */
  idTitulo?: string
  /** Etiqueta accesible del botón de cierre. */
  etiquetaCerrar?: string
  /** Deshabilita el botón de cierre y el clic en el fondo (p. ej. al guardar). */
  ocupado?: boolean
  /** Clases del panel interno; permite variantes como el detalle más ancho. */
  className?: string
  /** Elemento al que se mueve el foco al abrir la ventana. */
  selectorEnfoque?: string
  children: ReactNode
}

/**
 * Ventana modal reutilizable con la misma conducta accesible:
 * bloquea el scroll del fondo, enfoca el primer campo, cierra con Escape
 * o clic fuera del panel y devuelve el foco al elemento anterior.
 */
export function Modal({
  abierto,
  onCerrar,
  modulo,
  titulo,
  subtitulo,
  idTitulo = 'modal-titulo',
  etiquetaCerrar = 'Cerrar',
  ocupado = false,
  className = 'modal-crud',
  selectorEnfoque = 'input, select, textarea',
  children,
}: ModalProps) {
  const contenedorRef = useRef<HTMLDivElement>(null)

  // Se guardan en refs para que el efecto no se re-suscriba en cada render
  // (los callbacks cambian de identidad) y el cierre Escape use el estado vivo.
  const onCerrarRef = useRef(onCerrar)
  const ocupadoRef = useRef(ocupado)
  useEffect(() => {
    onCerrarRef.current = onCerrar
    ocupadoRef.current = ocupado
  })

  useEffect(() => {
    if (!abierto) return

    const focoPrevio = document.activeElement as HTMLElement | null
    const overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const primerCampo = contenedorRef.current?.querySelector<HTMLElement>(selectorEnfoque)
    primerCampo?.focus()

    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      onCerrarRef.current()
    }
    window.addEventListener('keydown', alPresionar)

    return () => {
      window.removeEventListener('keydown', alPresionar)
      document.body.style.overflow = overflowPrevio
      focoPrevio?.focus?.()
    }
  }, [abierto, selectorEnfoque])

  if (!abierto) return null

  return (
    <div
      className="modal-crud-overlay"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !ocupadoRef.current) onCerrar()
      }}
    >
      <div
        className={className}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        ref={contenedorRef}
      >
        <header className="modal-crud-cabecera">
          <div>
            {modulo && <span className="modal-crud-eyebrow">{modulo}</span>}
            <h3 id={idTitulo}>{titulo}</h3>
            {subtitulo && <p className="modal-detalle-subtitulo">{subtitulo}</p>}
          </div>
          <button
            type="button"
            className="modal-crud-cerrar"
            aria-label={etiquetaCerrar}
            onClick={onCerrar}
            disabled={ocupado}
          >
            ×
          </button>
        </header>
        {children}
      </div>
    </div>
  )
}
