import { Router } from "express";

import { FUNCIONES } from "../../configs/permisos.js";
import { autorizarFuncion, validarAutenticacion } from "../../configs/passport.js";
import {
    agregarAlCarrito,
    canceladoPaypal,
    capturarPagoPaypal,
    confirmarCompra,
    eliminarDelCarrito,
    eliminarPedido,
    historialCompras,
    listarCarritos,
    metodosPago,
    misCompras,
    quitarDelCarrito,
    retornoPaypal,
    verCarrito,
} from "../../controllers/Carrito/Carrito.js";

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Carrito
 *   description: Carrito de compras, confirmación de pedidos y pago
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Carrito:
 *       type: object
 *       properties:
 *         id_carrito:
 *           type: integer
 *           example: 1
 *         usercod:
 *           type: integer
 *           example: 1
 *         estado:
 *           type: string
 *           enum: [Activo, Finalizado]
 *           example: Activo
 *     DetalleCarrito:
 *       type: object
 *       properties:
 *         id_detalle_carrito:
 *           type: integer
 *           example: 1
 *         id_carrito:
 *           type: integer
 *           example: 1
 *         id_producto:
 *           type: integer
 *           example: 3
 *         cantidad:
 *           type: integer
 *           example: 2
 *         precio_unitario:
 *           type: string
 *           example: '25.00'
 */

/**
 * @swagger
 * /api/carrito/mio:
 *   get:
 *     summary: Ver el carrito activo del usuario autenticado
 *     description: El usuario se obtiene del token JWT. Si no tiene carrito activo, se crea automáticamente.
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Carrito con sus productos
 *       401:
 *         description: Token no proporcionado o inválido
 */
router.get("/mio", validarAutenticacion, verCarrito);

/**
 * @swagger
 * /api/carrito/metodos-pago:
 *   get:
 *     summary: Listar los métodos de pago disponibles
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Métodos de pago disponibles
 */
router.get("/metodos-pago", validarAutenticacion, metodosPago);

/**
 * @swagger
 * /api/carrito:
 *   post:
 *     summary: Agregar un producto al carrito del usuario autenticado
 *     description: Valida que la cantidad ya existente más la nueva no supere el stock.
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_producto]
 *             properties:
 *               id_producto:
 *                 type: integer
 *                 example: 3
 *               cantidad:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *                 example: 2
 *     responses:
 *       201:
 *         description: Producto agregado al carrito
 *       200:
 *         description: Cantidad actualizada
 *       400:
 *         description: Cantidad inválida o stock insuficiente
 *       401:
 *         description: Token no proporcionado o inválido
 *       404:
 *         description: Producto no encontrado o inactivo
 */
router.post("/", validarAutenticacion, agregarAlCarrito);

/**
 * @swagger
 * /api/carrito/confirmar:
 *   post:
 *     summary: Confirmar la compra del carrito activo con PayPal
 *     description: >
 *       Calcula el total en el servidor, valida el stock y crea la orden de
 *       PayPal. Devuelve la URL de aprobación; el resultado (aprobado o
 *       rechazado) lo decide siempre la pasarela real. Es el único método de
 *       pago habilitado.
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               metodo_pago:
 *                 type: string
 *                 enum: [paypal]
 *                 default: paypal
 *     responses:
 *       201:
 *         description: Orden de PayPal creada con su URL de aprobación
 *       400:
 *         description: Carrito vacío, stock insuficiente o método inválido
 */
router.post("/confirmar", validarAutenticacion, confirmarCompra);

/**
 * @swagger
 * /api/carrito/mis-compras:
 *   get:
 *     summary: Historial de compras del usuario autenticado
 *     description: >
 *       Devuelve los pedidos registrados en la base para el usuario del token.
 *       Los datos persisten entre recargas porque se leen del servidor.
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de compras con estado, fecha y productos
 *       401:
 *         description: Token no proporcionado o inválido
 */
router.get("/mis-compras", validarAutenticacion, misCompras);

/**
 * @swagger
 * /api/carrito/paypal/retorno:
 *   get:
 *     summary: Retorno desde PayPal (captura el pago y redirige al frontend)
 *     tags: [Carrito]
 *     responses:
 *       302:
 *         description: Redirección al catálogo con el resultado del pago
 */
router.get("/paypal/retorno", retornoPaypal);

/**
 * @swagger
 * /api/carrito/paypal/cancelado:
 *   get:
 *     summary: Cancelación desde PayPal
 *     tags: [Carrito]
 *     responses:
 *       302:
 *         description: Redirección al catálogo
 */
router.get("/paypal/cancelado", canceladoPaypal);

/**
 * @swagger
 * /api/carrito/paypal/capturar:
 *   post:
 *     summary: Capturar un pago de PayPal desde el frontend
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id_pedido, token]
 *             properties:
 *               id_pedido:
 *                 type: integer
 *               token:
 *                 type: string
 *                 description: ID de la orden devuelto por PayPal (parámetro token).
 *     responses:
 *       200:
 *         description: Pago aprobado y pedido confirmado
 *       402:
 *         description: PayPal no aprobó el pago
 */
router.post("/paypal/capturar", validarAutenticacion, capturarPagoPaypal);

/**
 * @swagger
 * /api/carrito/quitar/{id}:
 *   put:
 *     summary: Quitar una unidad de un producto del carrito
 *     description: Solo permite modificar detalles del carrito del usuario autenticado.
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Cantidad reducida o producto pasado a inactivo
 *       404:
 *         description: Detalle no encontrado en el carrito del usuario
 */
router.put("/quitar/:id", validarAutenticacion, quitarDelCarrito);

/**
 * @swagger
 * /api/carrito:
 *   get:
 *     summary: Listar todos los carritos/pedidos (administrador)
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Listado de carritos con sus productos, pedido y pago
 *       403:
 *         description: Sin permiso CARRITO_LISTAR
 */
router.get("/", ...autorizarFuncion(FUNCIONES.CARRITO_LISTAR), listarCarritos);

/**
 * @swagger
 * /api/carrito/historial-compras:
 *   get:
 *     summary: Historial de compras de todos los clientes (administrador)
 *     description: >
 *       Devuelve los pedidos registrados (compras confirmadas) de todos los
 *       usuarios con su cliente, productos, estado de pago y referencia. No
 *       incluye carritos que aún no generaron pedido.
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Listado del historial de compras
 *       403:
 *         description: Sin permiso CARRITO_LISTAR
 */
router.get("/historial-compras", ...autorizarFuncion(FUNCIONES.CARRITO_LISTAR), historialCompras);

/**
 * @swagger
 * /api/carrito/pedido/{id}:
 *   delete:
 *     summary: Eliminar un pedido y devolver su stock (administrador)
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: id_carrito del pedido
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Pedido eliminado
 *       403:
 *         description: Sin permiso CARRITO_PEDIDO_ELIMINAR
 *       404:
 *         description: Pedido no encontrado
 */
router.delete("/pedido/:id", ...autorizarFuncion(FUNCIONES.CARRITO_PEDIDO_ELIMINAR), eliminarPedido);

/**
 * @swagger
 * /api/carrito/{id}:
 *   delete:
 *     summary: Quitar un producto del carrito (borrado lógico)
 *     description: La fila no se elimina de la base; pasa a estado Inactivo.
 *     tags: [Carrito]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID del detalle del carrito
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Producto eliminado del carrito
 *       404:
 *         description: Detalle no encontrado en el carrito del usuario
 */
router.delete("/:id", validarAutenticacion, eliminarDelCarrito);

export default router;
