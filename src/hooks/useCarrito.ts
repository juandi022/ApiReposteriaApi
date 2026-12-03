import { useCallback, useEffect, useMemo, useState } from 'react'
import { carritoService } from '../Services/carritoService'
import type { ItemCarrito } from '../interfaces/Carrito'

const textoError = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado.')

/** Maneja el carrito del usuario. Pasa `null` si no hay que cargarlo (admin o sin sesión). */
export function useCarrito(usercod: number | null) {
  const [items, setItems] = useState<ItemCarrito[]>([])
  const [cargando, setCargando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  const recargar = useCallback(async (mostrarCarga = true) => {
    if (usercod == null) { setItems([]); return }
    if (mostrarCarga) setCargando(true)
    try {
      const data = await carritoService.ver(usercod)
      setItems(data.productos)
    } catch (e) {
      setError(textoError(e))
    } finally {
      setCargando(false)
    }
  }, [usercod])

  useEffect(() => { void recargar() }, [recargar])

  // Ejecuta una acción y refresca. Devuelve null si salió bien o el texto del error.
  const ejecutar = async (accion: () => Promise<unknown>): Promise<string | null> => {
    setOcupado(true)
    setError('')
    try {
      await accion()
      await recargar(false)
      return null
    } catch (e) {
      const mensaje = textoError(e)
      setError(mensaje)
      return mensaje
    } finally {
      setOcupado(false)
    }
  }

  const agregar = (id_producto: number) =>
    ejecutar(() => carritoService.agregar(usercod as number, id_producto, 1))
  const quitarUno = (id_detalle: number) => ejecutar(() => carritoService.quitarUno(id_detalle))
  const eliminar = (id_detalle: number) => ejecutar(() => carritoService.eliminar(id_detalle))

  const cantidadTotal = useMemo(() => items.reduce((s, i) => s + i.detalle.cantidad, 0), [items])
  const total = useMemo(
    () => items.reduce((s, i) => s + Number(i.detalle.precio_unitario) * i.detalle.cantidad, 0),
    [items],
  )

  return { items, cantidadTotal, total, cargando, ocupado, error, agregar, quitarUno, eliminar, recargar }
}