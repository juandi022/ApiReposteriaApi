import { useState } from 'react'
import { validarCampo, validarFormulario, type ReglaCampo } from '../auth/validaciones'

export type ErroresCampos = Record<string, string>

/**
 * Centraliza el patrón repetido en los formularios de la app:
 * datos controlados, errores por campo, revalidación al escribir
 * solo sobre campos que ya tenían un error, y validación total al enviar.
 *
 * @param valoresIniciales Estado inicial del formulario.
 * @param obtenerReglas   Reglas por campo; recibe los datos actuales para
 *                        validaciones cruzadas (p. ej. confirmar contraseña).
 */
export function useFormularioValidado<T extends Record<string, string>>(
  valoresIniciales: T,
  obtenerReglas: (datos: T) => Partial<Record<keyof T, ReglaCampo>>,
) {
  const [datos, setDatos] = useState<T>(valoresIniciales)
  const [errores, setErrores] = useState<ErroresCampos>({})

  const cambiarCampo = (campo: keyof T, valor: string) => {
    const siguiente = { ...datos, [campo]: valor } as T
    setDatos(siguiente)

    const nombre = String(campo)
    if (errores[nombre]) {
      const regla = obtenerReglas(siguiente)[campo]
      const mensaje = regla ? validarCampo(valor, regla) : null
      setErrores((actuales) => {
        const copia = { ...actuales }
        if (mensaje) copia[nombre] = mensaje
        else delete copia[nombre]
        return copia
      })
    }
  }

  /** Valida todo el formulario; devuelve true si no hay errores. */
  const validar = () => {
    const nuevosErrores = validarFormulario(datos, obtenerReglas(datos))
    setErrores(nuevosErrores)
    return Object.keys(nuevosErrores).length === 0
  }

  const reiniciar = (siguiente?: T) => {
    setDatos(siguiente ?? valoresIniciales)
    setErrores({})
  }

  return { datos, setDatos, errores, setErrores, cambiarCampo, validar, reiniciar }
}
