import { Request, Response, NextFunction } from "express";
import { validationResult } from "express-validator";
import multer from "multer";
import path from "node:path";
import { promises as fsPromises } from "node:fs";
import Producto from "../../models/Producto.js";
import ImagenProducto from "../../models/ImagenProducto.js";
import { uploadImagen, RUTA_IMAGENES } from "../../configs/archivos.js";

// Borra un archivo del disco sin lanzar error si ya no existe. Solo aplica a
// imágenes antiguas guardadas antes de mover los binarios a la base de datos.
const borrarArchivo = async (ruta?: string): Promise<void> => {
    if (!ruta) return;
    await fsPromises.unlink(ruta).catch(() => { });
};

// Extensión que se le da al nombre único según el tipo real del archivo.
const EXTENSIONES: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
};

export const listarProductos = async (req: Request, res: Response) => {
    try {
        const productos = await Producto.findAll({
            where: { estado: true }
        });

        res.json(productos);
    } catch (error) {
        res.status(500).json({
            mensaje: "Error al obtener los productos",
            error
        });
    }
};

export const obtenerProducto = async (req: Request, res: Response) => {
    try {
        const producto = await Producto.findByPk(Number(req.params.id));

        if (!producto || !producto.estado) {
            return res.status(404).json({
                mensaje: "Producto no encontrado"
            });
        }

        res.json(producto);
    } catch (error) {
        res.status(500).json({
            mensaje: "Error al obtener el producto",
            error
        });
    }
};

// POST /api/catalogo/guardar  (JSON, sin imagen; la imagen se sube después)
export const guardarProducto = async (req: Request, res: Response): Promise<Response> => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array() });
    }

    const { nombre, descripcion = null, precio, stock = 0 } = req.body;

    try {
        const nuevoProducto = await Producto.create({
            nombre,
            descripcion,
            precio: String(precio),
            stock,
            imagen: null
        });

        return res.status(201).json(nuevoProducto);
    } catch (error) {
        console.error("Error al crear el producto: ", error);
        return res.status(500).json({ error: "Error al crear el producto" });
    }
};

// PUT /api/catalogo/actualizar?id=1
export const actualizarProducto = async (req: Request, res: Response): Promise<Response> => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array() });
    }

    const { id } = req.query;
    const { nombre, descripcion, precio, stock, estado } = req.body;

    try {
        const producto = await Producto.findByPk(Number(id));

        if (!producto) {
            return res.status(404).json({ error: "Producto no encontrado" });
        }

        if (nombre !== undefined) producto.nombre = nombre;
        if (descripcion !== undefined) producto.descripcion = descripcion;
        if (precio !== undefined) producto.precio = String(precio);
        if (stock !== undefined) producto.stock = Number(stock);
        if (estado !== undefined) producto.estado = Boolean(estado);

        await producto.save();

        return res.status(200).json(producto);
    } catch (error) {
        console.error("Error al actualizar el producto: ", error);
        return res.status(500).json({ error: "Error al actualizar el producto" });
    }
};

// DELETE /api/catalogo/eliminar?id=1 (soft-delete: cambia estado a inactivo)
export const eliminarProducto = async (req: Request, res: Response): Promise<Response> => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array() });
    }

    const { id } = req.query;

    try {
        const producto = await Producto.findByPk(Number(id));

        if (!producto) {
            return res.status(404).json({ error: "Producto no encontrado" });
        }

        producto.estado = false;
        await producto.save();

        return res.status(200).json({
            message: "Producto inactivado correctamente",
            producto
        });
    } catch (error) {
        console.error("Error al inactivar el producto: ", error);
        return res.status(500).json({ error: "Error al inactivar el producto" });
    }
};

// MIDDLEWARE: valida el id y luego deja que multer procese el archivo.
// Si algo falla (tipo inválido, archivo muy grande) responde 400 y no llega al controlador.
export const validarImagenProducto = (req: Request, res: Response, next: NextFunction): void => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        res.status(400).json({ error: errors.array() });
        return;
    }

    uploadImagen(req, res, (err: any) => {
        if (err instanceof multer.MulterError) {
            res.status(400).json({ error: err.message });
            return;
        } else if (err) {
            res.status(400).json({ error: err.message || "Error al procesar la imagen" });
            return;
        }
        next();
    });
};

// PUT /api/catalogo/imagen?id=1  (multipart/form-data, campo "imagen")
export const actualizarImagenProducto = async (req: Request, res: Response): Promise<Response> => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array() });
    }

    if (!req.file) {
        return res.status(400).json({ error: "No se ha seleccionado ninguna imagen para subir" });
    }

    const { id } = req.query;
    // Nombre único: 1730000000000-123456789.png (evita que se pisen archivos)
    const nombre = `${Date.now()}-${Math.round(Math.random() * 1e9)}${EXTENSIONES[req.file.mimetype] || ""}`;

    try {
        const producto = await Producto.findByPk(Number(id));

        if (!producto) {
            return res.status(404).json({ error: "Producto no encontrado" });
        }

        const anterior = producto.imagen;

        // El binario va a TiDB: sobrevive a los redeploys de Render (disco
        // efímero). Si el nombre se repitiera (prácticamente imposible),
        // create falla y no se pisa ninguna imagen existente.
        await ImagenProducto.create({
            nombre,
            mime: req.file.mimetype,
            contenido: req.file.buffer,
            tamano: req.file.size,
        });

        producto.imagen = nombre;
        try {
            await producto.save();
        } catch (error) {
            await ImagenProducto.destroy({ where: { nombre } }).catch(() => { });
            throw error;
        }

        if (anterior && anterior !== nombre) {
            // Borra la anterior de la base y, si era una imagen vieja en disco,
            // también el archivo (mejor esfuerzo).
            await ImagenProducto.destroy({ where: { nombre: anterior } }).catch(() => { });
            await borrarArchivo(path.join(RUTA_IMAGENES, anterior));
        }

        return res.status(200).json({
            message: "Imagen actualizada exitosamente",
            producto,
            url: `${req.protocol}://${req.get("host")}/img/${nombre}`
        });
    } catch (error) {
        // Si algo falló después de insertar, no dejamos el binario huérfano.
        await ImagenProducto.destroy({ where: { nombre } }).catch(() => { });
        console.error("Error al actualizar la imagen del producto: ", error);
        return res.status(500).json({ error: "Error al actualizar la imagen del producto" });
    }
};

