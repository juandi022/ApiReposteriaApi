export const esCorreo = (valor: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim())

export const contrasenaValida = (valor: string): boolean =>
  /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(valor)

export type TipoValidacion =
  | 'texto'
  | 'correo'
  | 'telefono'
  | 'numero'
  | 'entero'
  | 'fecha'
  | 'fecha-hora'
  | 'contrasena'
  | 'pin'
  | 'seleccion'

export interface ReglaCampo {
  etiqueta: string
  requerido?: boolean
  tipo?: TipoValidacion
  minLength?: number
  maxLength?: number
  min?: number
  max?: number
  exclusivoMin?: boolean
  noFuturo?: boolean
  minFecha?: string
  maxFecha?: string
  patron?: RegExp
  mensajePatron?: string
  personalizado?: (valor: string) => string | null
}

export function validarCampo(valorRaw: unknown, regla: ReglaCampo): string | null {
  const texto = valorRaw === undefined || valorRaw === null ? '' : String(valorRaw)
  const limpio = regla.tipo === 'contrasena' ? texto : texto.trim()

  if (!limpio) {
    if (regla.requerido) {
      return `El campo "${regla.etiqueta}" es obligatorio. Por favor ingresa un valor.`
    }
    return null
  }

  if (regla.minLength !== undefined && limpio.length < regla.minLength) {
    return `"${regla.etiqueta}" debe tener al menos ${regla.minLength} caracteres (actual: ${limpio.length}).`
  }

  if (regla.maxLength !== undefined && limpio.length > regla.maxLength) {
    return `"${regla.etiqueta}" no puede exceder ${regla.maxLength} caracteres (actual: ${limpio.length}).`
  }

  switch (regla.tipo) {
    case 'correo': {
      if (!esCorreo(limpio)) {
        return `Ingresa un correo electrónico con formato válido en "${regla.etiqueta}" (ejemplo: usuario@dominio.com).`
      }
      break
    }

    case 'telefono': {
      if (!/^[+\d][\d\s()-]{6,19}$/.test(limpio)) {
        return `"${regla.etiqueta}" debe contener un número telefónico válido (7 a 20 dígitos, ejemplo: 9999-9999).`
      }
      break
    }

    case 'contrasena': {
      if (!contrasenaValida(limpio)) {
        return `"${regla.etiqueta}" debe tener mínimo 8 caracteres e incluir al menos una letra mayúscula, un número y un símbolo.`
      }
      break
    }

    case 'pin': {
      if (!/^\d{4,8}$/.test(limpio)) {
        return `"${regla.etiqueta}" debe contener únicamente números (entre 4 y 8 dígitos).`
      }
      break
    }

    case 'entero':
    case 'numero': {
      const numero = Number(limpio)
      if (!Number.isFinite(numero) || limpio === '') {
        return `"${regla.etiqueta}" debe ser un valor numérico válido.`
      }
      if (regla.tipo === 'entero' && !Number.isInteger(numero)) {
        return `"${regla.etiqueta}" debe ser un número entero sin decimales.`
      }
      if (regla.min !== undefined) {
        if (regla.exclusivoMin && numero <= regla.min) {
          return `"${regla.etiqueta}" debe ser un número mayor que ${regla.min}.`
        }
        if (!regla.exclusivoMin && numero < regla.min) {
          return `"${regla.etiqueta}" debe ser mayor o igual a ${regla.min}.`
        }
      }
      if (regla.max !== undefined && numero > regla.max) {
        return `"${regla.etiqueta}" no puede ser mayor que ${regla.max}.`
      }
      break
    }

    case 'fecha':
    case 'fecha-hora': {
      const fecha = new Date(limpio)
      if (Number.isNaN(fecha.getTime())) {
        return `"${regla.etiqueta}" no tiene un formato de fecha válido.`
      }
      const anio = fecha.getFullYear()
      if (anio < 2000 || anio > 2100) {
        return `La fecha en "${regla.etiqueta}" debe estar entre el año 2000 y 2100.`
      }
      if (regla.noFuturo) {
        const limite = new Date(Date.now() + 5 * 60 * 1000) // 5 min de tolerancia por reloj local
        if (fecha.getTime() > limite.getTime()) {
          return `La fecha en "${regla.etiqueta}" no puede ser posterior a la fecha y hora actual.`
        }
      }
      if (regla.minFecha) {
        const minF = new Date(regla.minFecha)
        if (!Number.isNaN(minF.getTime()) && fecha.getTime() < minF.getTime()) {
          return `La fecha en "${regla.etiqueta}" no puede ser anterior a ${regla.minFecha}.`
        }
      }
      if (regla.maxFecha) {
        const maxF = new Date(regla.maxFecha)
        if (!Number.isNaN(maxF.getTime()) && fecha.getTime() > maxF.getTime()) {
          return `La fecha en "${regla.etiqueta}" no puede ser posterior a ${regla.maxFecha}.`
        }
      }
      break
    }

    default:
      break
  }

  if (regla.patron && !regla.patron.test(limpio)) {
    return regla.mensajePatron || `El formato de "${regla.etiqueta}" no es válido.`
  }

  if (regla.personalizado) {
    const errorPersonalizado = regla.personalizado(limpio)
    if (errorPersonalizado) return errorPersonalizado
  }

  return null
}

export function validarFormulario<T extends object>(
  datos: T,
  reglas: Partial<Record<keyof T, ReglaCampo>>,
): Record<string, string> {
  const errores: Record<string, string> = {}
  const fuente = datos as Record<string, unknown>

  for (const clave of Object.keys(reglas) as Array<keyof T>) {
    const regla = reglas[clave]
    if (!regla) continue
    const mensaje = validarCampo(fuente[clave as string], regla)
    if (mensaje) {
      errores[String(clave)] = mensaje
    }
  }

  return errores
}
