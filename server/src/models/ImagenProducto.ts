import {
    DataTypes,
    Model,
    InferAttributes,
    InferCreationAttributes
} from "sequelize";
import db from "../configs/db.js";

/**
 * Binario de una imagen de producto.
 *
 * En Render free el disco es efímero: guardar las fotos en `public/img` hacía
 * que desaparecieran en cada deploy/reinicio. Aquí el archivo vive en TiDB y
 * `productos.imagen` sigue guardando solo el nombre, así las URLs
 * `/img/<nombre>` no cambian para el frontend.
 *
 * El nombre es único (timestamp + aleatorio) y actúa como clave primaria.
 */
export class ImagenProducto extends Model<
    InferAttributes<ImagenProducto>,
    InferCreationAttributes<ImagenProducto>
> {
    declare nombre: string;
    declare mime: string;
    declare contenido: Buffer;
    declare tamano: number;
}

ImagenProducto.init(
    {
        nombre: {
            type: DataTypes.STRING(255),
            primaryKey: true
        },
        mime: {
            type: DataTypes.STRING(100),
            allowNull: false
        },
        // LONGBLOB: el límite de subida es 5 MB (ver archivos.ts).
        contenido: {
            type: DataTypes.BLOB("long"),
            allowNull: false
        },
        tamano: {
            type: DataTypes.INTEGER,
            allowNull: false
        }
    },
    {
        sequelize: db,
        tableName: "imagenes_producto",
        timestamps: false
    }
);

export default ImagenProducto;
