import { aId } from '../utils/formato'
import type { ReglaCampo, TipoValidacion } from '../auth/validaciones'
import type { Id, Opcion, Registro } from '../types'

/** Valores de un formulario de CRUD, todos como texto por ser inputs controlados. */
export type DatosFormulario = Record<string, string>

/** Identificador (simple o compuesto) con el que el backend localiza un registro. */
export type ClaveRegistro = Record<string, Id>

/** Descripción declarativa de un campo de formulario usado por CrudModulo y filtros. */
export interface DefinicionCampo {
  nombre: string
  etiqueta: string
  tipo?: string
  tipoValidacion?: TipoValidacion
  requerido?: boolean
  minLength?: number
  maxLength?: number
  min?: number | string
  max?: number | string
  exclusivoMin?: boolean
  noFuturo?: boolean
  step?: number | string
  placeholder?: string
  autoComplete?: string
  ayuda?: string
  opciones?: Opcion[]
  opcionesKey?: string
  valorInicial?: string
  auto?: boolean
  soloEdicion?: boolean
  soloCrear?: boolean
}

/** Traduce una definición de campo a regla de validación (infiere el tipo del input). */
export const reglaDeCampo = (definicion: DefinicionCampo): ReglaCampo => {
  const inferirTipo = (): TipoValidacion | undefined => {
    if (definicion.tipoValidacion) return definicion.tipoValidacion
    if (definicion.tipo === 'email') return 'correo'
    if (definicion.tipo === 'number') return 'numero'
    if (definicion.tipo === 'date') return 'fecha'
    if (definicion.tipo === 'datetime-local') return 'fecha-hora'
    if (definicion.tipo === 'select') return 'seleccion'
    return 'texto'
  }

  return {
    etiqueta: definicion.etiqueta,
    requerido: definicion.requerido,
    tipo: inferirTipo(),
    minLength: definicion.minLength,
    maxLength: definicion.maxLength,
    min: definicion.min !== undefined ? Number(definicion.min) : undefined,
    max: definicion.max !== undefined ? Number(definicion.max) : undefined,
    exclusivoMin: definicion.exclusivoMin,
    noFuturo: definicion.noFuturo,
  }
}

/** Valores iniciales del formulario a partir de las definiciones de campos. */
export const formularioInicial = (campos: DefinicionCampo[]): DatosFormulario =>
  Object.fromEntries(campos.map((campo) => [campo.nombre, campo.valorInicial ?? '']))

/** Clave compuesta o simple más común: { [nombre]: registro[nombre] }. */
export const clavePor = (nombre: string) => (registro: Registro): ClaveRegistro => ({
  [nombre]: aId(registro[nombre]),
})

/** Convierte un valor del backend al formato que esperan los inputs (fechas locales). */
export const normalizarValor = (definicion: DefinicionCampo, valor: unknown): string => {
  if (valor === undefined || valor === null) return ''
  if (definicion.tipo === 'datetime-local') {
    const fecha = valor instanceof Date ? valor : new Date(String(valor))
    if (!Number.isNaN(fecha.getTime())) {
      const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60000)
      return local.toISOString().slice(0, 16)
    }
  }
  if (definicion.tipo === 'date') return String(valor).slice(0, 10)
  return String(valor)
}

/** Convierte el texto de un input al valor que espera el backend. */
export const prepararValor = (definicion: DefinicionCampo, valor: unknown): unknown => {
  if (valor === undefined || valor === null || valor === '') return undefined
  if (definicion.tipo === 'number') return Number(valor)
  if (definicion.tipo === 'datetime-local') {
    const fecha = valor instanceof Date ? valor : new Date(String(valor))
    if (!Number.isNaN(fecha.getTime())) return fecha.toISOString()
  }
  return valor
}

/** Construye el cuerpo que se enviará al crear o actualizar, excluyendo campos virtuales. */
export const prepararCuerpo = (
  campos: DefinicionCampo[],
  formulario: DatosFormulario,
  { crear }: { crear: boolean },
): Record<string, unknown> => {
  const cuerpo: Record<string, unknown> = {}
  campos.forEach((campo) => {
    if (campo.auto || (crear && campo.soloEdicion) || (!crear && campo.soloCrear)) return
    const valor = prepararValor(campo, formulario[campo.nombre])
    if (valor !== undefined) cuerpo[campo.nombre] = valor
  })
  return cuerpo
}
