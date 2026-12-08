import './configs/env.js';
import app from './app.js';
import db from './configs/db.js';
import { aplicarMigraciones } from './configs/migraciones.js';
import { sembrarDatosIniciales, sembrarFuncionesFaltantes } from './configs/seedInicial.js';
import "./models/Producto.js";
import "./models/ImagenProducto.js";
import "./models/Carrito.js";
import "./models/DetalleCarrito.js";
import "./models/Pedido.js";
import "./models/Pago.js";
import "./models/IntentoLogin.js";
import "./models/PinRecuperacion.js";

const PORT = process.env.PORT || 3001;

// En la nube (TiDB) una sinergia de red puede dejar el handshake colgado.
// Sin límite, el proceso queda vivo sin escuchar el puerto y el despliegue
// en Render falla por tiempo de espera, sin ningún mensaje útil.
const LIMITE_ARRANQUE_MS = Number(process.env.LIMITE_ARRANQUE_MS) || 60_000;

const conLimite = <T>(promesa: Promise<T>, etapa: string): Promise<T> => {
  let temporizador: NodeJS.Timeout | undefined;

  const limite = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(
      () => rechazar(new Error(`Tiempo de espera agotado (${LIMITE_ARRANQUE_MS / 1000}s) en: ${etapa}`)),
      LIMITE_ARRANQUE_MS
    );
  });

  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
};

const iniciar = async (): Promise<void> => {
  await conLimite(db.authenticate(), 'conexión a la base de datos');
  console.log('Conexion a la base de datos establecida');

  await conLimite(db.sync(), 'sincronización de modelos');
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

  // Render mueve el servicio a otro contenedor al hacer deploy: sin apagar
  // bien, los conectores de TiDB quedan colgados hasta el timeout.
  const apagar = (señal: string): void => {
    console.log(`Recibida ${señal}, cerrando el servidor...`);

    // Las conexiones keep-alive del proxy harían que close() nunca termine.
    const forzar = setTimeout(() => server.closeAllConnections(), 5_000);
    forzar.unref();

    server.close(() => {
      clearTimeout(forzar);
      db.close()
        .catch((error) => console.error('Error al cerrar la conexión a la base de datos', error))
        .finally(() => process.exit(0));
    });
  };

  const server = app.listen(PORT, () => {
    console.log(`Servidor corriendo en el puerto ${PORT}`);
  });

  process.on('SIGTERM', () => apagar('SIGTERM'));
  process.on('SIGINT', () => apagar('SIGINT'));
};

iniciar().catch((error) => {
  // Si la base de datos no responde, el servicio no tiene sentido: se sale con
  // código distinto de 0 para que Render marque el deploy como fallido y lo
  // reinicie, en lugar de quedarse colgado sin escuchar el puerto.
  console.error('Error al conectar con la base de datos', error);
  process.exit(1);
});

// Errores fuera de la pila de petición: se registran y el proceso termina para
// que la plataforma levante una instancia limpia.
process.on('unhandledRejection', (reason) => {
  console.error('Promesa rechazada sin manejar:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('Excepción no capturada:', error);
  process.exit(1);
});
