import bcrypt from 'bcrypt';

import db from './db.js';
import { FUNCIONES } from './permisos.js';
import {
  DESCRIPCION_ROL_ADMINISTRADOR,
  DESCRIPCION_ROL_CLIENTE,
  ROL_ADMINISTRADOR,
  ROL_CLIENTE,
} from './roles.js';
import Funcion from '../models/Funcion.js';
import FuncionesRoles from '../models/FuncionesRoles.js';
import Rol from '../models/Rol.js';
import RolesUsuarios from '../models/RolesUsuarios.js';
import Usuario, { TipoUsuario } from '../models/Usuario.js';

const TIPO_FUNCION = 'FUN';

const CONTRASENA_POR_DEFECTO = 'Admin1234.';

// Credenciales iniciales. Se pueden sobrescribir desde .env sin tocar el código.
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@test.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || CONTRASENA_POR_DEFECTO;

/**
 * Avisa si la instancia va a quedar con las credenciales de ejemplo.
 * No detiene el arranque: en desarrollo es cómodo, en producción es un riesgo.
 */
export const avisarCredencialesPorDefecto = (): void => {
    if (ADMIN_PASSWORD !== CONTRASENA_POR_DEFECTO) return;

    console.warn(
        'AVISO: se usará la contraseña de ejemplo para el administrador. ' +
        'Define ADMIN_USERNAME, ADMIN_EMAIL y ADMIN_PASSWORD en el entorno.'
    );
};

/**
 * Carga los datos mínimos de autorización cuando la base está completamente
 * vacía. No sobrescribe datos existentes ni se ejecuta en instalaciones que ya
 * tengan usuarios, roles, funciones o asignaciones.
 */
export const sembrarDatosIniciales = async (): Promise<boolean> => {
  return db.transaction(async (transaction) => {
    const cantidades = await Promise.all([
      Usuario.count({ transaction }),
      Rol.count({ transaction }),
      Funcion.count({ transaction }),
      FuncionesRoles.count({ transaction }),
      RolesUsuarios.count({ transaction }),
    ]);

    if (cantidades.some((cantidad) => cantidad > 0)) return false;

    const fechaCambio = new Date();
    const fechaExpiracion = new Date(fechaCambio);
    fechaExpiracion.setDate(fechaExpiracion.getDate() + 90);

    const administrador = await Usuario.create(
      {
        useremail: ADMIN_EMAIL,
        username: ADMIN_USERNAME,
        userpswd: await bcrypt.hash(ADMIN_PASSWORD, 10),
        userpswdest: 'ACT',
        userpswdexp: fechaExpiracion,
        userest: 'ACT',
        userpswdchg: fechaCambio,
        usertipo: TipoUsuario.ADMINISTRADOR,
      },
      { transaction },
    );

    await Rol.bulkCreate(
      [
        {
          rolescod: ROL_ADMINISTRADOR,
          rolesdsc: DESCRIPCION_ROL_ADMINISTRADOR,
          rolesest: 'ACT',
        },
        {
          rolescod: ROL_CLIENTE,
          rolesdsc: DESCRIPCION_ROL_CLIENTE,
          rolesest: 'ACT',
        },
      ],
      { transaction },
    );

    const funciones = [...new Set(Object.values(FUNCIONES))];

    await Funcion.bulkCreate(
      funciones.map((fncod) => ({
        fncod,
        fndsc: `Función ${fncod}`.slice(0, 45),
        fnest: 'ACT',
        fntyp: TIPO_FUNCION,
      })),
      { transaction },
    );

    await FuncionesRoles.bulkCreate(
      funciones.map((fncod) => ({
        rolescod: ROL_ADMINISTRADOR,
        fncod,
        fnrolest: 'ACT',
      })),
      { transaction },
    );

    await RolesUsuarios.create(
      {
        usercod: administrador.usercod,
        rolescod: ROL_ADMINISTRADOR,
        roleuserest: 'ACT',
        roleuserfch: fechaCambio,
      },
      { transaction },
    );

    return true;
  });
};

/**
 * Inserta las funciones que se hayan agregado después de la instalación y las
 * asigna al rol ADM. Es idempotente: se puede ejecutar en cada arranque sin
 * duplicar registros ni tocar los permisos existentes.
 */
export const sembrarFuncionesFaltantes = async (): Promise<number> => {
  const rolAdministrador = await Rol.findByPk(ROL_ADMINISTRADOR);

  if (!rolAdministrador) return 0;

  const funciones = [...new Set(Object.values(FUNCIONES))];
  let creadas = 0;

  for (const fncod of funciones) {
    const [, funcionNueva] = await Funcion.findOrCreate({
      where: { fncod },
      defaults: {
        fncod,
        fndsc: `Función ${fncod}`.slice(0, 45),
        fnest: 'ACT',
        fntyp: TIPO_FUNCION,
      },
    });

    if (funcionNueva) creadas += 1;

    await FuncionesRoles.findOrCreate({
      where: { rolescod: ROL_ADMINISTRADOR, fncod },
      defaults: {
        rolescod: ROL_ADMINISTRADOR,
        fncod,
        fnrolest: 'ACT',
      },
    });
  }

  return creadas;
};
