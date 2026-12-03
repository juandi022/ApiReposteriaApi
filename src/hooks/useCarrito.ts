import { useCallback, useEffect, useMemo, useState } from 'react'
import { carritoService } from '../Services/carritoService'
import type {
  DatosConfirmarCompra,
  ItemCarrito,
  MetodoPagoDisponible,
  RespuestaConfirmarCompra,
} from '../interfaces/Carrito'

const textoError = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error inesperado.')

const METODO_POR_DEFECTO: MetodoPagoDisponible[] = [
  {
    codigo: 'simulado',
    nombre: 'Pago de prueba',
    descripcion: 'Simula un pago aprobado o rechazado sin mover dinero real.',
  },
]

/** Maneja el carrito del usuario autenticado. Pasa `false` si no debe cargarse. */
export function useCarrito(activo: boolean) {
  const [items, setItems] = useState<ItemCarrito[]>([])
  const [metodos, setMetodos] = useState<MetodoPagoDisponible[]>(METODO_POR_DEFECTO)
  const [cargando, setCargando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  const recargar = useCallback(async (mostrarCarga = true) => {
    if (!activo) { setItems([]); return }
    if (mostrarCarga) setCargando(true)
    try {
      const data = await carritoService.ver()
      setItems(data.productos)
    } catch (e) {
      setError(textoError(e))
    } finally {
      setCargando(false)
    }
  }, [activo])

  useEffect(() => { void recargar() }, [recargar])

  useEffect(() => {
    if (!activo) { setMetodos(METODO_POR_DEFECTO); return }
    let vigente = true
    carritoService.metodosPago()
      .then((data) => { if (vigente && data.metodos.length) setMetodos(data.metodos) })
      .catch(() => { if (vigente) setMetodos(METODO_POR_DEFECTO) })
    return () => { vigente = false }
  }, [activo])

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

  const agregar = (id_producto: number) => ejecutar(() => carritoService.agregar(id_producto, 1))
  const quitarUno = (id_detalle: number) => ejecutar(() => carritoService.quitarUno(id_detalle))
  const eliminar = (id_detalle: number) => ejecutar(() => carritoService.eliminar(id_detalle))

  const confirmar = async (datos: DatosConfirmarCompra): Promise<RespuestaConfirmarCompra> => {
    setOcupado(true)
    setError('')
    try {
      const respuesta = await carritoService.confirmar(datos)
      await recargar(false)
      return respuesta
    } catch (e) {
      setError(textoError(e))
      throw e
    } finally {
      setOcupado(false)
    }
  }

  const cantidadTotal = useMemo(() => items.reduce((s, i) => s + i.detalle.cantidad, 0), [items])
  const total = useMemo(
    () => items.reduce((s, i) => s + Number(i.detalle.precio_unitario) * i.detalle.cantidad, 0),
    [items],
  )

  return {
    items,
    metodos,
    cantidadTotal,
    total,
    cargando,
    ocupado,
    error,
    agregar,
    quitarUno,
    eliminar,
    confirmar,
    recargar,
  }
}
