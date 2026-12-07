import {
    DataTypes,
    Model,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional
} from "sequelize";
import db from "../configs/db.js";

export enum EstadoPago {
    CREADO = "Creado",
    APROBADO = "Aprobado",
    RECHAZADO = "Rechazado",
    CANCELADO = "Cancelado"
}

export class Pago extends Model<
    InferAttributes<Pago>,
    InferCreationAttributes<Pago>
> {
    declare id_pago: CreationOptional<number>;
    declare id_pedido: number;
    declare proveedor: string;
    declare referencia_externa: string;
    declare estado: CreationOptional<EstadoPago>;
    declare monto: string;
    declare moneda: string;
    declare monto_hnl: string;
    declare fecha: CreationOptional<Date>;
    declare payload: string | null;
}

Pago.init(
    {
        id_pago: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        id_pedido: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        proveedor: {
            type: DataTypes.STRING(30),
            allowNull: false
        },
        referencia_externa: {
            type: DataTypes.STRING(120),
            allowNull: false
        },
        estado: {
            type: DataTypes.ENUM(...Object.values(EstadoPago)),
            allowNull: false,
            defaultValue: EstadoPago.CREADO
        },
        monto: {
            type: DataTypes.DECIMAL(12, 2),
            allowNull: false
        },
        moneda: {
            type: DataTypes.STRING(3),
            allowNull: false
        },
        monto_hnl: {
            type: DataTypes.DECIMAL(12, 2),
            allowNull: false
        },
        fecha: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        payload: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    },
    {
        sequelize: db,
        tableName: "pagos",
        timestamps: false
    }
);

export default Pago;
