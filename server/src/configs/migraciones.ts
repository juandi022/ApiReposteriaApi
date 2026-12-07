import { QueryTypes } from "sequelize";
import db from "./db.js";

/**
 * Migraciones suaves para bases de datos ya creadas.
 *
 * `db.sync()` sin `alter` solo crea tablas que faltan; nunca agrega columnas
 * nuevas a tablas existentes. Aquí se agregan, de forma idempotente, las
 * columnas de borrado lógico (estado Activo/Inactivo) usadas por el estándar
 * de soft-delete del proyecto.
 */

interface ColumnaNueva {
    tabla: string;
    columna: string;
    definicion: string;
}

const COLUMNAS_SOFT_DELETE: ColumnaNueva[] = [
    {
        tabla: "detalle_carrito",
        columna: "estado",
        definicion: "ENUM('Activo','Inactivo') NOT NULL DEFAULT 'Activo'",
    },
    {
        tabla: "detalle_compra",
        columna: "estado",
        definicion: "ENUM('Activo','Inactivo') NOT NULL DEFAULT 'Activo'",
    },
];

const columnaExiste = async (tabla: string, columna: string): Promise<boolean> => {
    const filas = await db.query(
        `SELECT 1 AS existe
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = :tabla
           AND COLUMN_NAME = :columna`,
        { replacements: { tabla, columna }, type: QueryTypes.SELECT }
    ) as unknown[];

    return filas.length > 0;
};

const tablaExiste = async (tabla: string): Promise<boolean> => {
    const filas = await db.query(
        `SELECT 1 AS existe
         FROM INFORMATION_SCHEMA.TABLES
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = :tabla`,
        { replacements: { tabla }, type: QueryTypes.SELECT }
    ) as unknown[];

    return filas.length > 0;
};

/** Agrega las columnas de soft-delete que falten. Seguro de ejecutar en cada arranque. */
export const aplicarMigraciones = async (): Promise<void> => {
    for (const { tabla, columna, definicion } of COLUMNAS_SOFT_DELETE) {
        // Si la tabla todavía no existe, db.sync() la crea ya con la columna.
        if (!(await tablaExiste(tabla))) continue;
        if (await columnaExiste(tabla, columna)) continue;

        console.log(`Migración: agregando ${tabla}.${columna} (soft-delete)`);
        await db.query(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicion}`);
    }
};
