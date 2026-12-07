const VALORES_ACTIVOS = ['ACT', 'Activo', 'Borrador']

/** Pastilla de estado para tablas: verde para estados activos, gris en el resto. */
export function EtiquetaEstado({ valor }: { valor: unknown }) {
  if (!valor) return <span className="estado neutro">—</span>
  const activo = VALORES_ACTIVOS.includes(String(valor))
  return <span className={`estado ${activo ? 'activo' : 'inactivo'}`}>{String(valor)}</span>
}
