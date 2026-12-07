import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { ImagePlus } from 'lucide-react'
import { useFormularioValidado } from '../../hooks/useFormularioValidado'
import { catalogoService, urlImagen, validarImagen } from '../../Services/catalogoService'
import type { ReglaCampo } from '../../auth/validaciones'
import type { Producto } from '../../interfaces/Producto'
import { AlertaValidacion, CampoValidado } from '../Validacion'

type Formulario = { nombre: string; descripcion: string; precio: string; stock: string }

const INICIAL: Formulario = { nombre: '', descripcion: '', precio: '', stock: '0' }

const REGLAS: Record<keyof Formulario, ReglaCampo> = {
  nombre: {
    etiqueta: 'Nombre del producto',
    requerido: true,
    minLength: 2,
    maxLength: 150,
  },
  precio: {
    etiqueta: 'Precio',
    requerido: true,
    tipo: 'numero',
    min: 0.01,
  },
  stock: {
    etiqueta: 'Stock',
    requerido: true,
    tipo: 'entero',
    min: 0,
  },
  descripcion: {
    etiqueta: 'Descripción',
    maxLength: 255,
  },
}

const desdeProducto = (producto: Producto): Formulario => ({
  nombre: producto.nombre,
  descripcion: producto.descripcion ?? '',
  precio: String(Number(producto.precio)),
  stock: String(producto.stock),
})

interface Props {
  /** Producto a editar; null cuando se crea uno nuevo. */
  producto: Producto | null
  /** Se llama tras guardar con el mensaje para el listado. */
  onGuardado: (mensaje: string) => void | Promise<void>
  onCancelar: () => void
}

/**
 * Formulario de alta/modificación de producto, incluida la imagen.
 * Crea o actualiza el registro y sube la imagen si el usuario eligió una.
 */
export function FormularioProducto({ producto, onGuardado, onCancelar }: Props) {
  const { datos, errores, cambiarCampo, validar } = useFormularioValidado(
    producto ? desdeProducto(producto) : INICIAL,
    () => REGLAS,
  )
  const [archivo, setArchivo] = useState<File | null>(null)
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  // Vista previa de la imagen elegida (se libera la URL al cambiar o desmontar)
  useEffect(() => {
    if (!archivo) {
      setVistaPrevia(null)
      return
    }
    const url = URL.createObjectURL(archivo)
    setVistaPrevia(url)
    return () => URL.revokeObjectURL(url)
  }, [archivo])

  function elegirArchivo(e: ChangeEvent<HTMLInputElement>) {
    const elegido = e.target.files?.[0]
    if (!elegido) return
    const problema = validarImagen(elegido)
    if (problema) {
      setError(problema)
      e.target.value = ''
      return
    }
    setError('')
    setArchivo(elegido)
  }

  function actualizarCampo(campo: keyof Formulario, valor: string) {
    setError('')
    cambiarCampo(campo, valor)
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!validar()) return

    setGuardando(true)
    try {
      if (!producto) {
        const nuevo = await catalogoService.crear({
          nombre: datos.nombre.trim(),
          descripcion: datos.descripcion.trim() || undefined,
          precio: Number(datos.precio),
          stock: Number(datos.stock) || 0,
        })
        let aviso = 'Producto agregado correctamente.'
        if (archivo) {
          try {
            await catalogoService.subirImagen(nuevo.id_producto, archivo)
          } catch (err) {
            aviso = `Producto creado, pero la imagen no se pudo subir: ${err instanceof Error ? err.message : 'error desconocido'}`
          }
        }
        await onGuardado(aviso)
      } else {
        await catalogoService.actualizar(producto.id_producto, {
          nombre: datos.nombre.trim(),
          descripcion: datos.descripcion.trim() || null,
          precio: Number(datos.precio),
          stock: Number(datos.stock) || 0,
        })
        if (archivo) {
          await catalogoService.subirImagen(producto.id_producto, archivo)
        }
        await onGuardado('Producto actualizado correctamente.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el producto.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <>
      <AlertaValidacion error={error} errores={errores} />

      <form onSubmit={guardar} noValidate>
        <div className="form-grid">
          <CampoValidado
            id="producto-nombre"
            etiqueta="Nombre del producto"
            requerido
            error={errores.nombre}
          >
            <input
              id="producto-nombre"
              maxLength={150}
              value={datos.nombre}
              onChange={(e) => actualizarCampo('nombre', e.target.value)}
              placeholder="Ej. Pastel de chocolate"
            />
          </CampoValidado>

          <CampoValidado
            id="producto-precio"
            etiqueta="Precio (L.)"
            requerido
            error={errores.precio}
          >
            <input
              id="producto-precio"
              type="number"
              min={0.01}
              step="0.01"
              value={datos.precio}
              onChange={(e) => actualizarCampo('precio', e.target.value)}
              placeholder="0.00"
            />
          </CampoValidado>

          <CampoValidado
            id="producto-stock"
            etiqueta="Stock inicial"
            requerido
            error={errores.stock}
          >
            <input
              id="producto-stock"
              type="number"
              min={0}
              step={1}
              value={datos.stock}
              onChange={(e) => actualizarCampo('stock', e.target.value)}
            />
          </CampoValidado>

          <CampoValidado
            id="producto-imagen"
            etiqueta="Imagen (JPG o PNG, máx. 5 MB)"
          >
            <input
              id="producto-imagen"
              className="file-input"
              type="file"
              accept="image/jpeg,image/png"
              onChange={elegirArchivo}
            />
          </CampoValidado>

          <CampoValidado
            id="producto-descripcion"
            etiqueta="Descripción"
            className="full"
            error={errores.descripcion}
            ayuda={`${datos.descripcion.length}/255 caracteres`}
          >
            <textarea
              id="producto-descripcion"
              maxLength={255}
              rows={3}
              value={datos.descripcion}
              onChange={(e) => actualizarCampo('descripcion', e.target.value)}
              placeholder="Ej. Pastel de 8 porciones"
            />
          </CampoValidado>

          <div className="full image-preview">
            {vistaPrevia || (producto && urlImagen(producto.imagen)) ? (
              <img src={vistaPrevia ?? urlImagen(producto!.imagen)!} alt="Vista previa" />
            ) : (
              <div className="product-thumb">
                <ImagePlus size={30} />
              </div>
            )}
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="secondary-btn" onClick={onCancelar}>
            Cancelar
          </button>
          <button className="primary-btn" type="submit" disabled={guardando}>
            {guardando ? 'Guardando...' : 'Guardar producto'}
          </button>
        </div>
      </form>
    </>
  )
}
