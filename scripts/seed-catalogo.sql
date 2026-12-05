-- ============================================================================
-- SEED DEL CATÁLOGO DE PRODUCTOS — Repostería
-- ============================================================================
-- Datos precargados de inserción para la tabla `productos`.
--
-- Cómo ejecutarlo (elige una opción):
--   a) Desde la terminal MySQL:
--        mysql -u seminario -p proyecto < scripts/seed-catalogo.sql
--   b) En MySQL Workbench: abrir este archivo y ejecutarlo completo.
--   c) Con el proyecto:  npm run seed:catalogo   (usa el .env de la raíz)
--
-- El script es IDEMPOTENTE: cada producto solo se inserta si todavía no
-- existe otro con el mismo nombre, así que se puede ejecutar varias veces
-- sin duplicar el catálogo. Nota: si un producto fue INACTIVADO (borrado
-- lógico) no se re-inserta; reactívalo desde la pantalla de Catálogo.
--
-- Tabla destino: productos
--   nombre        VARCHAR(150)  no nulo
--   descripcion   VARCHAR(255)  opcional
--   precio        DECIMAL(12,2) en lempiras (HNL)
--   stock         INT
--   imagen        VARCHAR(255)  opcional (se sube luego desde el catálogo)
--   estado        BOOLEAN (1 = activo; el borrado es lógico, nunca físico)
-- ============================================================================

USE proyecto;

-- ---------------------------------------------------------------
-- Repostería clásica
-- ---------------------------------------------------------------

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Pastel de tres leches', 'Bizcocho bañado en tres leches con crema de vainilla y canela. Perfecto para 12 personas.', 350.00, 10, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Pastel de tres leches');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Cheesecake de fresa', 'Torta de queso horneada con coulis natural de fresa. Sirve 10 porciones.', 280.00, 8, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Cheesecake de fresa');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Cupcakes de vainilla (caja de 6)', 'Seis cupcakes de vainilla con Buttercream de colores. Ideales para compartir.', 120.00, 25, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Cupcakes de vainilla (caja de 6)');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Brownies de chocolate (caja de 4)', 'Brownies húmedos de chocolate semiamargo con costra crujiente.', 90.00, 30, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Brownies de chocolate (caja de 4)');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Galletas de chispitas de chocolate (docena)', 'Docena de galletas caseras con chispitas de chocolate belga.', 85.00, 40, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Galletas de chispitas de chocolate (docena)');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Tarta de limón', 'Masa quebrada con crema de limón y merengue italiano quemado.', 160.00, 12, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Tarta de limón');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Panqué de banano', 'Panqué húmedo de banano maduro con nuez tostada. Presentación familiar.', 95.00, 15, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Panqué de banano');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Alfajores de maicena (media docena)', 'Seis alfajores rellenos de dulce de leche y bañados en coco.', 90.00, 20, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Alfajores de maicena (media docena)');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Donas surtidas (media docena)', 'Media docena de donas glaseadas: vainilla, chocolate, fresa y dulce de leche.', 75.00, 22, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Donas surtidas (media docena)');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Pastel de cumpleaños personalizado', 'Diseño a medida para 15-20 personas. Coordinar sabor y decoración con 48 horas de anticipación.', 500.00, 5, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Pastel de cumpleaños personalizado');

-- ---------------------------------------------------------------
-- Tradición honduras
-- ---------------------------------------------------------------

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Queque de Bocote', 'El clásico queque hondureño, denso y especiado con miel de caña y cuajada.', 120.00, 18, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Queque de Bocote');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Marquesote', 'Pan de yuca dulce espolvoreado con azúcar, receta tradicional de Bocana.', 70.00, 24, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Marquesote');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Semita con queso', 'Semita hondureña tierna rellena de queso. Perfecta con café.', 40.00, 35, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Semita con queso');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Picarones (media docena)', 'Rosquillas fritas de miel de caña bañadas en miel de panela con ajonjolí.', 60.00, 20, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Picarones (media docena)');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Coquito de piña', 'Dulce criollo de coco rallado con piña y canela en trozos individuales.', 55.00, 26, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Coquito de piña');

INSERT INTO productos (nombre, descripcion, precio, stock, imagen, estado)
SELECT 'Galletas de avena y pasas (docena)', 'Docena de galletas integrales de avena con pasas y canela.', 80.00, 18, NULL, 1
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM productos WHERE nombre = 'Galletas de avena y pasas (docena)');

-- ============================================================================
-- Resumen rápido (opcional): comentar/descomentar para validar
-- ============================================================================
-- SELECT id_producto, nombre, precio, stock, estado FROM productos ORDER BY id_producto;
