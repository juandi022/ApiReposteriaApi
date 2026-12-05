import 'dotenv/config';
import app from './app.js';
import db from './Configs/db.js';
import { aplicarMigraciones } from './Configs/migraciones.js';
import { sembrarDatosIniciales, sembrarFuncionesFaltantes } from './Configs/seedInicial.js';
import "./Model/Producto.js";
import "./Model/Carrito.js";
import "./Model/DetalleCarrito.js";
import "./Model/Pedido.js";
import "./Model/Pago.js";
import "./Model/IntentoLogin.js";
import "./Model/PinRecuperacion.js";

const PORT = process.env.PORT || 3001;

db.authenticate()
  .then(() => {
    console.log('Conexion a la base de datos establecida');
    return db.sync();
  })
  .then(async () => {
    console.log('Modelos sincronizados con la base de datos');

    // Agrega las columnas de soft-delete en bases que ya existían.
    await aplicarMigraciones();

    const datosInicialesCreados = await sembrarDatosIniciales();
    if (datosInicialesCreados) {
      console.log('Datos iniciales de administración creados');
    }

    // En bases ya existentes, agrega las funciones nuevas y las asigna a ADM.
    const funcionesNuevas = await sembrarFuncionesFaltantes();
    if (funcionesNuevas > 0) {
      console.log(`Funciones nuevas agregadas al rol ADM: ${funcionesNuevas}`);
    }

    app.listen(PORT, () => {
      console.log(`Servidor corriendo en el puerto ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Error al conectar con la base de datos', error);
  });