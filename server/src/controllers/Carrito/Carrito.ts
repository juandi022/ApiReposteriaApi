import { Request, Response } from "express";
import { Op, type Transaction } from "sequelize";

import db from "../../configs/db.js";
import Carrito from "../../models/Carrito.js";
import DetalleCarrito, { EstadoDetalleCarrito } from "../../models/DetalleCarrito.js";
import Pago, { EstadoPago } from "../../models/Pago.js";
import Pedido, { EstadoPedido } from "../../models/Pedido.js";
import Producto from "../../models/Producto.js";
import Usuario from "../../models/Usuario.js";
import {
    capturarOrdenPaypal,
    crearOrdenPaypal,
    metodosPagoDisponibles,
    paypalConfigurada,
    type MetodoPago,
} from "../../services/pasarelaPago.js";
import { ErrorNegocio, responderError } from "../../utils/errores.js";

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                 */
/* -------------------------------------------------------------------------- */

/** El usuario SIEMPRE sale del token, nunca del body ni de la URL. */
const usuarioAutenticado = (req: Request): number => {
    const usercod = req.user?.usercod;

    if (!usercod) {
        throw new ErrorNegocio(401, "Debes iniciar sesión para usar el carrito.");
    }

    return usercod;
};

const obtenerCarritoActivo = async (
    usercod: number,
    transaction: Transaction,
    crear = true
): Promise<Carrito | null> => {
    let carrito = await Carrito.findOne({
        where: { usercod, estado: "Activo" },
        transaction,
        lock: transaction.LOCK.UPDATE,
    });

    if (!carrito && crear) {
        carrito = await Carrito.create({ usercod, estado: "Activo" }, { transaction });
    }

    return carrito;
};

interface ItemCarrito {
    detalle: DetalleCarrito;
    producto: Producto;
}

const cargarDetalles = async (id_carrito: number): Promise<{
    items: ItemCarrito[];
    total: number;
    cantidadTotal: number;
}> => {
    const detalles = await DetalleCarrito.findAll({
        where: {
            id_carrito,
            estado: EstadoDetalleCarrito.ACTIVO,
        },
        order: [["id_detalle_carrito", "ASC"]],
    });

    if (detalles.length === 0) {
        return { items: [], total: 0, cantidadTotal: 0 };
    }

    const idsProductos = [...new Set(detalles.map((detalle) => detalle.id_producto))];
    const productos = await Producto.findAll({
        where: { id_producto: { [Op.in]: idsProductos } },
    });
    const mapaProductos = new Map(productos.map((producto) => [producto.id_producto, producto]));

    const items: ItemCarrito[] = [];
    for (const detalle of detalles) {
        const producto = mapaProductos.get(detalle.id_producto);
        if (producto) items.push({ detalle, producto });
    }

    const total = items.reduce(
        (suma, item) => suma + Number(item.detalle.precio_unitario) * item.detalle.cantidad,
        0
    );
    const cantidadTotal = items.reduce((suma, item) => suma + item.detalle.cantidad, 0);

    return { items, total, cantidadTotal };
};

let avisadoSinFrontendUrl = false;

const urlFrontend = (): string => {
    const configurada = (process.env.FRONTEND_URL || '').trim().replace(/\/+$/, '');
    if (configurada) return configurada;

    // Si falta FRONTEND_URL, el usuario volvería de PayPal a localhost y
    // perderíamos la confirmación del pago en el sitio desplegado.
    if (process.env.NODE_ENV === 'production' && !avisadoSinFrontendUrl) {
        avisadoSinFrontendUrl = true;
        console.warn(
            'AVISO: FRONTEND_URL no está definida; las redirecciones de PayPal apuntarán a localhost.'
        );
    }
    return "http://localhost:5173";
};

/**
 * Un carrito solo puede tener un intento de pago PayPal vigente. Si el usuario
 * reintenta el pago o modifica el carrito, los intentos anteriores se cancelan
 * para que una aprobación vieja no termine cobrando un carrito distinto.
 */
const cancelarPedidosPaypalPendientes = async (
    id_carrito: number,
    transaction?: Transaction
): Promise<void> => {
    const pendientes = await Pedido.findAll({
        where: {
            id_carrito,
            metodo_pago: "paypal",
            estado: EstadoPedido.PENDIENTE,
        },
        transaction,
        lock: transaction ? transaction.LOCK.UPDATE : undefined,
    });

    if (pendientes.length === 0) return;

    const idsPedidos = pendientes.map((pedido) => pedido.id_pedido);

    await Pago.update(
        { estado: EstadoPago.CANCELADO },
        {
            where: { id_pedido: { [Op.in]: idsPedidos }, proveedor: "paypal" },
            transaction,
        }
    );
    await Pedido.update(
        { estado: EstadoPedido.CANCELADO },
        { where: { id_pedido: { [Op.in]: idsPedidos } }, transaction }
    );
};

/* -------------------------------------------------------------------------- */
/* Carrito del usuario                                                        */
/* -------------------------------------------------------------------------- */

export const verCarrito = async (req: Request, res: Response) => {
    try {
        const usercod = usuarioAutenticado(req);

        let carrito = await Carrito.findOne({
            where: { usercod, estado: "Activo" },
        });

        if (!carrito) {
            carrito = await Carrito.create({ usercod, estado: "Activo" });
        }

        const { items, total, cantidadTotal } = await cargarDetalles(carrito.id_carrito);

        res.json({
            carrito,
            productos: items,
            total,
            cantidadTotal,
        });
    } catch (error) {
        responderError(res, error, "Error al obtener el carrito");
    }
};

export const metodosPago = async (_req: Request, res: Response) => {
    res.json({ metodos: metodosPagoDisponibles() });
};

export const agregarAlCarrito = async (req: Request, res: Response) => {
    try {
        const usercod = usuarioAutenticado(req);
        const id_producto = Number(req.body?.id_producto);
        const cantidad = Number(req.body?.cantidad ?? 1);

        if (!Number.isSafeInteger(id_producto) || id_producto <= 0) {
            throw new ErrorNegocio(400, "El producto indicado no es válido.");
        }

        if (!Number.isSafeInteger(cantidad) || cantidad <= 0) {
            throw new ErrorNegocio(400, "La cantidad debe ser mayor a cero.");
        }

        const resultado = await db.transaction(async (transaction) => {
            const carrito = await obtenerCarritoActivo(usercod, transaction);

            if (!carrito) {
                throw new ErrorNegocio(500, "No se pudo preparar el carrito.");
            }

            await cancelarPedidosPaypalPendientes(carrito.id_carrito, transaction);

            const producto = await Producto.findByPk(id_producto, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });

            if (!producto || !producto.estado) {
                throw new ErrorNegocio(404, "Producto no encontrado o inactivo.");
            }

            const existente = await DetalleCarrito.findOne({
                where: {
                    id_carrito: carrito.id_carrito,
                    id_producto,
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
                transaction,
                lock: transaction.LOCK.UPDATE,
            });

            // Regla clave: se suma lo que ya está en el carrito.
            const cantidadEnCarrito = existente?.cantidad ?? 0;
            const cantidadFinal = cantidadEnCarrito + cantidad;

            if (cantidadFinal > producto.stock) {
                throw new ErrorNegocio(
                    400,
                    `No hay suficiente stock de "${producto.nombre}". ` +
                    `Disponible: ${producto.stock}. Ya tienes ${cantidadEnCarrito} en el carrito.`
                );
            }

            if (existente) {
                existente.cantidad = cantidadFinal;
                await existente.save({ transaction });

                return {
                    creado: false,
                    mensaje: "Cantidad actualizada.",
                    detalle: existente,
                };
            }

            // Si la fila existe inactiva (borrado lógico) se reactiva en lugar
            // de crear un duplicado o borrar historial.
            const inactiva = await DetalleCarrito.findOne({
                where: {
                    id_carrito: carrito.id_carrito,
                    id_producto,
                    estado: EstadoDetalleCarrito.INACTIVO,
                },
                transaction,
                lock: transaction.LOCK.UPDATE,
            });

            if (inactiva) {
                inactiva.cantidad = cantidad;
                inactiva.precio_unitario = String(producto.precio);
                inactiva.estado = EstadoDetalleCarrito.ACTIVO;
                await inactiva.save({ transaction });

                return {
                    creado: false,
                    mensaje: "Producto agregado al carrito.",
                    detalle: inactiva,
                };
            }

            const detalle = await DetalleCarrito.create(
                {
                    id_carrito: carrito.id_carrito,
                    id_producto,
                    cantidad,
                    precio_unitario: producto.precio,
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
                { transaction }
            );

            return {
                creado: true,
                mensaje: "Producto agregado al carrito.",
                detalle,
            };
        });

        res.status(resultado.creado ? 201 : 200).json({
            mensaje: resultado.mensaje,
            detalle: resultado.detalle,
        });
    } catch (error) {
        responderError(res, error, "Error al agregar producto");
    }
};

export const quitarDelCarrito = async (req: Request, res: Response) => {
    try {
        const usercod = usuarioAutenticado(req);
        const id_detalle_carrito = Number(req.params.id);

        if (!Number.isSafeInteger(id_detalle_carrito)) {
            throw new ErrorNegocio(400, "El detalle indicado no es válido.");
        }

        const resultado = await db.transaction(async (transaction) => {
            const carrito = await obtenerCarritoActivo(usercod, transaction, false);

            if (!carrito) {
                throw new ErrorNegocio(404, "No tienes un carrito activo.");
            }

            await cancelarPedidosPaypalPendientes(carrito.id_carrito, transaction);

            // El detalle debe pertenecer al carrito del usuario autenticado.
            const detalle = await DetalleCarrito.findOne({
                where: {
                    id_detalle_carrito,
                    id_carrito: carrito.id_carrito,
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
                transaction,
                lock: transaction.LOCK.UPDATE,
            });

            if (!detalle) {
                throw new ErrorNegocio(404, "Producto no encontrado en tu carrito.");
            }

            if (detalle.cantidad > 1) {
                detalle.cantidad -= 1;
                await detalle.save({ transaction });

                return { mensaje: "Cantidad reducida.", detalle };
            }

            // Soft-delete estándar: la fila pasa a Inactivo, nunca se borra.
            detalle.estado = EstadoDetalleCarrito.INACTIVO;
            await detalle.save({ transaction });

            return { mensaje: "Producto eliminado del carrito.", detalle: null };
        });

        res.json(resultado);
    } catch (error) {
        responderError(res, error, "Error al quitar producto");
    }
};

export const eliminarDelCarrito = async (req: Request, res: Response) => {
    try {
        const usercod = usuarioAutenticado(req);
        const id_detalle_carrito = Number(req.params.id);

        if (!Number.isSafeInteger(id_detalle_carrito)) {
            throw new ErrorNegocio(400, "El detalle indicado no es válido.");
        }

        await db.transaction(async (transaction) => {
            const carrito = await obtenerCarritoActivo(usercod, transaction, false);

            if (!carrito) {
                throw new ErrorNegocio(404, "No tienes un carrito activo.");
            }

            await cancelarPedidosPaypalPendientes(carrito.id_carrito, transaction);

            const detalle = await DetalleCarrito.findOne({
                where: {
                    id_detalle_carrito,
                    id_carrito: carrito.id_carrito,
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
                transaction,
                lock: transaction.LOCK.UPDATE,
            });

            if (!detalle) {
                throw new ErrorNegocio(404, "Producto no encontrado en tu carrito.");
            }

            // Soft-delete estándar: pasa a Inactivo en vez de destruir la fila.
            detalle.estado = EstadoDetalleCarrito.INACTIVO;
            await detalle.save({ transaction });
        });

        res.json({ mensaje: "Producto eliminado del carrito." });
    } catch (error) {
        responderError(res, error, "Error al eliminar producto");
    }
};

/* -------------------------------------------------------------------------- */
/* Confirmación de compra                                                     */
/* -------------------------------------------------------------------------- */

export const confirmarCompra = async (req: Request, res: Response) => {
    try {
        const usercod = usuarioAutenticado(req);
        const metodo = String(req.body?.metodo_pago || "paypal") as MetodoPago;

        const carrito = await Carrito.findOne({
            where: { usercod, estado: "Activo" },
        });

        if (!carrito) {
            throw new ErrorNegocio(404, "No tienes un carrito activo.");
        }

        const { items, total } = await cargarDetalles(carrito.id_carrito);

        if (items.length === 0) {
            throw new ErrorNegocio(400, "El carrito está vacío.");
        }

        if (metodo === "paypal") {
            if (!paypalConfigurada()) {
                throw new ErrorNegocio(
                    400,
                    "PayPal no está configurado. Agrega PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET al .env."
                );
            }

            // Se cancela cualquier intento anterior antes de crear la nueva orden.
            await cancelarPedidosPaypalPendientes(carrito.id_carrito);

            // Se crea el pedido pendiente antes de enviar al usuario a PayPal.
            const pedido = await Pedido.create({
                id_carrito: carrito.id_carrito,
                usercod,
                total: total.toFixed(2),
                moneda: "HNL",
                estado: EstadoPedido.PENDIENTE,
                metodo_pago: "paypal",
                referencia_pago: null,
                stock_descontado: false,
            });

            const orden = await crearOrdenPaypal({
                montoHnl: total,
                descripcion: `Pedido #${pedido.id_pedido}`,
                referencia: `PEDIDO-${pedido.id_pedido}`,
            });

            await Pago.create({
                id_pedido: pedido.id_pedido,
                proveedor: "paypal",
                referencia_externa: orden.id,
                estado: EstadoPago.CREADO,
                monto: orden.montoUsd.toFixed(2),
                moneda: "USD",
                monto_hnl: total.toFixed(2),
                payload: orden.payload,
            });

            await pedido.update({ referencia_pago: orden.id });

            return res.status(201).json({
                mensaje: "Orden de PayPal creada. Confirma el pago para finalizar la compra.",
                requiereAprobacion: true,
                aprobacionUrl: orden.aprobacionUrl,
                pedido: {
                    id_pedido: pedido.id_pedido,
                    total: pedido.total,
                    estado: pedido.estado,
                },
            });
        }

        throw new ErrorNegocio(
            400,
            "Método de pago no habilitado. La única forma de pago es PayPal."
        );
    } catch (error) {
        responderError(res, error, "Error al confirmar la compra");
    }
};

/* -------------------------------------------------------------------------- */
/* PayPal: captura del pago aprobado                                          */
/* -------------------------------------------------------------------------- */

interface ResultadoFinalizacion {
    aprobado: boolean;
    mensaje: string;
    id_pedido: number | null;
}

const finalizarPedidoPaypal = async (
    id_pedido: number,
    referenciaExterna: string,
    payload: string
): Promise<ResultadoFinalizacion> =>
    db.transaction(async (transaction) => {
        const pedido = await Pedido.findByPk(id_pedido, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        if (!pedido) {
            return { aprobado: false, mensaje: "Pedido no encontrado.", id_pedido: null };
        }

        if (pedido.estado === EstadoPedido.PAGADO) {
            return { aprobado: true, mensaje: "El pedido ya estaba pagado.", id_pedido };
        }

        if (pedido.estado === EstadoPedido.CANCELADO) {
            return {
                aprobado: false,
                mensaje: "Este intento de pago fue cancelado. Inicia el pago nuevamente.",
                id_pedido,
            };
        }

        const carrito = await Carrito.findByPk(pedido.id_carrito, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        if (!carrito) {
            return { aprobado: false, mensaje: "El carrito del pedido no existe.", id_pedido };
        }

        const detalles = await DetalleCarrito.findAll({
            where: {
                id_carrito: carrito.id_carrito,
                estado: EstadoDetalleCarrito.ACTIVO,
            },
            transaction,
        });

        const idsProductos = [...new Set(detalles.map((detalle) => detalle.id_producto))];
        const productos = idsProductos.length
            ? await Producto.findAll({
                where: { id_producto: { [Op.in]: idsProductos } },
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            : [];
        const mapaProductos = new Map(productos.map((producto) => [producto.id_producto, producto]));

        for (const detalle of detalles) {
            const producto = mapaProductos.get(detalle.id_producto);

            if (!producto || detalle.cantidad > producto.stock) {
                await pedido.update(
                    {
                        estado: EstadoPedido.CANCELADO,
                        referencia_pago: referenciaExterna,
                    },
                    { transaction }
                );
                await Pago.update(
                    {
                        estado: EstadoPago.RECHAZADO,
                        referencia_externa: referenciaExterna,
                        payload,
                    },
                    { where: { id_pedido, proveedor: "paypal" }, transaction }
                );

                return {
                    aprobado: false,
                    mensaje: "El pago se aprobó, pero ya no hay stock suficiente. Contacta al administrador.",
                    id_pedido,
                };
            }
        }

        for (const detalle of detalles) {
            const producto = mapaProductos.get(detalle.id_producto)!;
            producto.stock -= detalle.cantidad;
            await producto.save({ transaction });
        }

        await pedido.update(
            {
                estado: EstadoPedido.PAGADO,
                referencia_pago: referenciaExterna,
                stock_descontado: true,
            },
            { transaction }
        );

        const pago = await Pago.findOne({
            where: { id_pedido, proveedor: "paypal" },
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        if (pago) {
            await pago.update(
                {
                    estado: EstadoPago.APROBADO,
                    referencia_externa: referenciaExterna,
                    payload,
                },
                { transaction }
            );
        }

        carrito.estado = "Finalizado";
        await carrito.save({ transaction });

        return { aprobado: true, mensaje: "Pago aprobado y pedido confirmado.", id_pedido };
    });

export const capturarPagoPaypal = async (req: Request, res: Response) => {
    try {
        const usercod = usuarioAutenticado(req);
        const id_pedido = Number(req.body?.id_pedido);
        const token = String(req.body?.token || "");

        if (!Number.isSafeInteger(id_pedido) || !token) {
            throw new ErrorNegocio(400, "Faltan datos para capturar el pago de PayPal.");
        }

        const pedido = await Pedido.findOne({ where: { id_pedido, usercod } });

        if (!pedido) {
            throw new ErrorNegocio(404, "Pedido no encontrado.");
        }

        if (pedido.estado === EstadoPedido.PAGADO) {
            return res.json({
                mensaje: "El pedido ya estaba pagado.",
                pedido: { id_pedido, estado: EstadoPedido.PAGADO },
            });
        }

        if (pedido.estado === EstadoPedido.CANCELADO) {
            throw new ErrorNegocio(
                409,
                "Este intento de pago fue cancelado. Inicia el pago nuevamente."
            );
        }

        const captura = await capturarOrdenPaypal(token);

        if (!captura.aprobado) {
            await pedido.update({ estado: EstadoPedido.CANCELADO, referencia_pago: token });
            await Pago.update(
                { estado: EstadoPago.RECHAZADO, payload: captura.payload },
                { where: { id_pedido, proveedor: "paypal" } }
            );

            throw new ErrorNegocio(402, "PayPal no aprobó el pago. Tu carrito sigue activo.");
        }

        const resultado = await finalizarPedidoPaypal(id_pedido, captura.referenciaExterna, captura.payload);

        if (!resultado.aprobado) {
            throw new ErrorNegocio(409, resultado.mensaje);
        }

        res.json({
            mensaje: resultado.mensaje,
            pedido: { id_pedido, estado: EstadoPedido.PAGADO },
        });
    } catch (error) {
        responderError(res, error, "Error al capturar el pago de PayPal");
    }
};

/** Retorno desde PayPal: captura el pago y redirige al catálogo del frontend. */
export const retornoPaypal = async (req: Request, res: Response) => {
    const token = String(req.query.token || "");
    const frontend = urlFrontend();

    if (!token) {
        res.redirect(`${frontend}/catalogo?pago=rechazado`);
        return;
    }

    try {
        const pago = await Pago.findOne({
            where: { proveedor: "paypal", referencia_externa: token },
        });

        if (!pago) {
            res.redirect(`${frontend}/catalogo?pago=rechazado`);
            return;
        }

        if (pago.estado === EstadoPago.CANCELADO) {
            res.redirect(`${frontend}/catalogo?pago=cancelado`);
            return;
        }

        if (pago.estado === EstadoPago.APROBADO) {
            res.redirect(`${frontend}/catalogo?pago=aprobado&pedido=${pago.id_pedido}`);
            return;
        }

        const captura = await capturarOrdenPaypal(token);

        if (!captura.aprobado) {
            await Pedido.update(
                { estado: EstadoPedido.CANCELADO, referencia_pago: token },
                { where: { id_pedido: pago.id_pedido } }
            );
            await pago.update({ estado: EstadoPago.RECHAZADO, payload: captura.payload });
            res.redirect(`${frontend}/catalogo?pago=rechazado`);
            return;
        }

        const resultado = await finalizarPedidoPaypal(
            pago.id_pedido,
            captura.referenciaExterna,
            captura.payload
        );

        const estado = resultado.aprobado ? "aprobado" : "sin-stock";
        res.redirect(`${frontend}/catalogo?pago=${estado}&pedido=${pago.id_pedido}`);
    } catch (error) {
        console.error("Error al procesar el retorno de PayPal", error);
        res.redirect(`${frontend}/catalogo?pago=error`);
    }
};

export const canceladoPaypal = async (req: Request, res: Response) => {
    const token = String(req.query.token || "");

    try {
        if (token) {
            const pago = await Pago.findOne({
                where: { proveedor: "paypal", referencia_externa: token },
            });

            if (pago && pago.estado === EstadoPago.CREADO) {
                await pago.update({ estado: EstadoPago.CANCELADO });
                await Pedido.update(
                    { estado: EstadoPedido.CANCELADO },
                    {
                        where: {
                            id_pedido: pago.id_pedido,
                            estado: EstadoPedido.PENDIENTE,
                        },
                    }
                );
            }
        }
    } catch (error) {
        console.error("Error al registrar la cancelación de PayPal", error);
    }

    res.redirect(`${urlFrontend()}/catalogo?pago=cancelado`);
};

/* -------------------------------------------------------------------------- */
/* Historial de compras del cliente                                           */
/* -------------------------------------------------------------------------- */

/**
 * GET /api/carrito/mis-compras
 * Pedidos del usuario autenticado tal como quedaron registrados en la base.
 * Permite ver lo comprado aunque se recargue la página (persistencia).
 */
export const misCompras = async (req: Request, res: Response) => {
    try {
        const usercod = usuarioAutenticado(req);

        const pedidos = await Pedido.findAll({
            where: { usercod },
            order: [["fecha", "DESC"], ["id_pedido", "DESC"]],
        });

        if (pedidos.length === 0) {
            return res.json({ compras: [] });
        }

        const idsCarritos = [...new Set(pedidos.map((pedido) => pedido.id_carrito))];
        const [detalles, productos] = await Promise.all([
            DetalleCarrito.findAll({
                where: {
                    id_carrito: { [Op.in]: idsCarritos },
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
            }),
            Producto.findAll(),
        ]);

        const mapaProductos = new Map(productos.map((producto) => [producto.id_producto, producto]));
        const detallesPorCarrito = new Map<number, DetalleCarrito[]>();
        for (const detalle of detalles) {
            const lista = detallesPorCarrito.get(detalle.id_carrito) ?? [];
            lista.push(detalle);
            detallesPorCarrito.set(detalle.id_carrito, lista);
        }

        const compras = pedidos.map((pedido) => {
            const items = (detallesPorCarrito.get(pedido.id_carrito) ?? [])
                .map((detalle) => {
                    const producto = mapaProductos.get(detalle.id_producto);
                    if (!producto) return null;
                    return {
                        id_producto: producto.id_producto,
                        nombre: producto.nombre,
                        imagen: producto.imagen,
                        cantidad: detalle.cantidad,
                        precio_unitario: detalle.precio_unitario,
                        subtotal: (Number(detalle.precio_unitario) * detalle.cantidad).toFixed(2),
                    };
                })
                .filter((item): item is NonNullable<typeof item> => item !== null);

            return {
                id_pedido: pedido.id_pedido,
                id_carrito: pedido.id_carrito,
                fecha: pedido.fecha,
                estado: pedido.estado,
                total: pedido.total,
                moneda: pedido.moneda,
                metodo_pago: pedido.metodo_pago,
                referencia_pago: pedido.referencia_pago,
                items,
            };
        });

        res.json({ compras });
    } catch (error) {
        responderError(res, error, "Error al obtener el historial de compras");
    }
};

/* -------------------------------------------------------------------------- */
/* Administración de carritos/pedidos                                        */
/* -------------------------------------------------------------------------- */

export const listarCarritos = async (_req: Request, res: Response) => {
    try {
        const carritos = await Carrito.findAll({ order: [["id_carrito", "DESC"]] });

        if (carritos.length === 0) {
            return res.json({ pedidos: [] });
        }

        const idsCarritos = carritos.map((carrito) => carrito.id_carrito);
        const [detalles, pedidos, pagos, productos, usuarios] = await Promise.all([
            DetalleCarrito.findAll({
                where: {
                    id_carrito: { [Op.in]: idsCarritos },
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
            }),
            Pedido.findAll({
                where: { id_carrito: { [Op.in]: idsCarritos } },
                order: [["id_pedido", "ASC"]],
            }),
            Pago.findAll(),
            Producto.findAll(),
            Usuario.findAll({ attributes: ["usercod", "username", "useremail"] }),
        ]);

        const mapaProductos = new Map(productos.map((producto) => [producto.id_producto, producto]));
        const mapaUsuarios = new Map(usuarios.map((usuario) => [usuario.usercod, usuario]));
        const mapaPedidos = new Map(pedidos.map((pedido) => [pedido.id_carrito, pedido]));
        const mapaPagos = new Map(pagos.map((pago) => [pago.id_pedido, pago]));

        const respuesta = carritos.map((carrito) => {
            const detallesCarrito = detalles.filter(
                (detalle) => detalle.id_carrito === carrito.id_carrito
            );
            const items = detallesCarrito
                .map((detalle) => {
                    const producto = mapaProductos.get(detalle.id_producto);
                    return producto ? { detalle, producto } : null;
                })
                .filter((item): item is ItemCarrito => item !== null);

            const pedido = mapaPedidos.get(carrito.id_carrito) ?? null;
            const pago = pedido ? mapaPagos.get(pedido.id_pedido) ?? null : null;
            const usuario = mapaUsuarios.get(carrito.usercod);
            const total = items.reduce(
                (suma, item) => suma + Number(item.detalle.precio_unitario) * item.detalle.cantidad,
                0
            );
            const cantidadTotal = items.reduce((suma, item) => suma + item.detalle.cantidad, 0);
            // Un pedido cancelado o pendiente puede tener un total viejo si el
            // carrito cambió; para mostrarlo se usa el total actual del carrito.
            const totalMostrado =
                pedido && pedido.estado === EstadoPedido.PAGADO ? Number(pedido.total) : total;

            return {
                id_carrito: carrito.id_carrito,
                usercod: carrito.usercod,
                username: usuario?.username || `Usuario #${carrito.usercod}`,
                useremail: usuario?.useremail || "",
                estado: carrito.estado,
                fecha: pedido?.fecha ?? null,
                total: totalMostrado,
                cantidadTotal,
                items,
                pedido: pedido
                    ? {
                        id_pedido: pedido.id_pedido,
                        estado: pedido.estado,
                        metodo_pago: pedido.metodo_pago,
                        referencia_pago: pedido.referencia_pago,
                        stock_descontado: pedido.stock_descontado,
                        fecha: pedido.fecha,
                    }
                    : null,
                pago: pago
                    ? {
                        proveedor: pago.proveedor,
                        referencia_externa: pago.referencia_externa,
                        estado: pago.estado,
                        monto: pago.monto,
                        moneda: pago.moneda,
                    }
                    : null,
            };
        });

        res.json({ pedidos: respuesta });
    } catch (error) {
        responderError(res, error, "Error al listar los pedidos");
    }
};

/**
 * GET /api/carrito/historial-compras (administrador)
 * Historial de todas las compras confirmadas (pedidos), con su cliente,
 * productos y pago. A diferencia de /api/carrito, aquí solo se listan los
 * pedidos ya registrados, no los carritos que siguen en proceso.
 */
export const historialCompras = async (_req: Request, res: Response) => {
    try {
        const pedidos = await Pedido.findAll({
            order: [["fecha", "DESC"], ["id_pedido", "DESC"]],
        });

        if (pedidos.length === 0) {
            return res.json({ compras: [] });
        }

        const idsCarritos = [...new Set(pedidos.map((pedido) => pedido.id_carrito))];
        const idsUsuarios = [...new Set(pedidos.map((pedido) => pedido.usercod))];
        const idsPedidos = pedidos.map((pedido) => pedido.id_pedido);

        const [detalles, productos, pagos, usuarios] = await Promise.all([
            DetalleCarrito.findAll({
                where: {
                    id_carrito: { [Op.in]: idsCarritos },
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
                order: [["id_detalle_carrito", "ASC"]],
            }),
            Producto.findAll(),
            Pago.findAll({
                where: { id_pedido: { [Op.in]: idsPedidos } },
                order: [["id_pago", "ASC"]],
            }),
            Usuario.findAll({
                where: { usercod: { [Op.in]: idsUsuarios } },
                attributes: ["usercod", "username", "useremail"],
            }),
        ]);

        const mapaProductos = new Map(productos.map((producto) => [producto.id_producto, producto]));
        const mapaUsuarios = new Map(usuarios.map((usuario) => [usuario.usercod, usuario]));
        // El pago más reciente por pedido: los reintentos comparten id_pedido.
        const mapaPagos = new Map(pagos.map((pago) => [pago.id_pedido, pago]));

        const detallesPorCarrito = new Map<number, DetalleCarrito[]>();
        for (const detalle of detalles) {
            const lista = detallesPorCarrito.get(detalle.id_carrito) ?? [];
            lista.push(detalle);
            detallesPorCarrito.set(detalle.id_carrito, lista);
        }

        const compras = pedidos.map((pedido) => {
            const items = (detallesPorCarrito.get(pedido.id_carrito) ?? [])
                .map((detalle) => {
                    const producto = mapaProductos.get(detalle.id_producto);
                    if (!producto) return null;
                    return {
                        id_producto: producto.id_producto,
                        nombre: producto.nombre,
                        imagen: producto.imagen,
                        cantidad: detalle.cantidad,
                        precio_unitario: detalle.precio_unitario,
                        subtotal: (Number(detalle.precio_unitario) * detalle.cantidad).toFixed(2),
                    };
                })
                .filter((item): item is NonNullable<typeof item> => item !== null);

            const cantidadTotal = items.reduce((suma, item) => suma + item.cantidad, 0);
            const pago = mapaPagos.get(pedido.id_pedido);
            const usuario = mapaUsuarios.get(pedido.usercod);

            return {
                id_pedido: pedido.id_pedido,
                id_carrito: pedido.id_carrito,
                usercod: pedido.usercod,
                username: usuario?.username || `Usuario #${pedido.usercod}`,
                useremail: usuario?.useremail || "",
                fecha: pedido.fecha,
                estado: pedido.estado,
                total: pedido.total,
                moneda: pedido.moneda,
                metodo_pago: pedido.metodo_pago,
                referencia_pago: pedido.referencia_pago,
                stock_descontado: pedido.stock_descontado,
                cantidadTotal,
                pago: pago
                    ? {
                        proveedor: pago.proveedor,
                        estado: pago.estado,
                        referencia_externa: pago.referencia_externa,
                        monto: pago.monto,
                        moneda: pago.moneda,
                    }
                    : null,
                items,
            };
        });

        res.json({ compras });
    } catch (error) {
        responderError(res, error, "Error al obtener el historial de compras");
    }
};

export const eliminarPedido = async (req: Request, res: Response) => {
    try {
        const id_carrito = Number(req.params.id);

        if (!Number.isSafeInteger(id_carrito) || id_carrito <= 0) {
            throw new ErrorNegocio(400, "El pedido indicado no es válido.");
        }

        const mensaje = await db.transaction(async (transaction) => {
            const carrito = await Carrito.findByPk(id_carrito, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });

            if (!carrito) {
                throw new ErrorNegocio(404, "Pedido no encontrado.");
            }

            const pedidos = await Pedido.findAll({
                where: { id_carrito },
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            const detalles = await DetalleCarrito.findAll({
                where: {
                    id_carrito,
                    estado: EstadoDetalleCarrito.ACTIVO,
                },
                transaction,
            });

            // Si la compra descontó stock, se devuelve al inventario.
            if (pedidos.some((pedido) => pedido.stock_descontado)) {
                const idsProductos = [...new Set(detalles.map((detalle) => detalle.id_producto))];
                const productos = idsProductos.length
                    ? await Producto.findAll({
                        where: { id_producto: { [Op.in]: idsProductos } },
                        transaction,
                        lock: transaction.LOCK.UPDATE,
                    })
                    : [];
                const mapaProductos = new Map(
                    productos.map((producto) => [producto.id_producto, producto])
                );

                for (const detalle of detalles) {
                    const producto = mapaProductos.get(detalle.id_producto);
                    if (producto) {
                        producto.stock += detalle.cantidad;
                        await producto.save({ transaction });
                    }
                }
            }

            const idsPedidos = pedidos.map((pedido) => pedido.id_pedido);
            if (idsPedidos.length) {
                await Pago.update(
                    { estado: EstadoPago.CANCELADO },
                    {
                        where: { id_pedido: { [Op.in]: idsPedidos } },
                        transaction,
                    }
                );
                await Pedido.update(
                    {
                        estado: EstadoPedido.CANCELADO,
                        stock_descontado: false,
                    },
                    {
                        where: { id_pedido: { [Op.in]: idsPedidos } },
                        transaction,
                    }
                );
            } else {
                const total = detalles.reduce(
                    (suma, d) => suma + Number(d.precio_unitario) * d.cantidad,
                    0
                );
                await Pedido.create(
                    {
                        id_carrito: carrito.id_carrito,
                        usercod: carrito.usercod,
                        total: total.toFixed(2),
                        moneda: "HNL",
                        estado: EstadoPedido.CANCELADO,
                        metodo_pago: null,
                        referencia_pago: null,
                        stock_descontado: false,
                    },
                    { transaction }
                );
            }

            carrito.estado = "Finalizado";
            await carrito.save({ transaction });

            return "Pedido cancelado e inactivado correctamente.";
        });

        res.json({ mensaje });
    } catch (error) {
        responderError(res, error, "Error al eliminar el pedido");
    }
};
