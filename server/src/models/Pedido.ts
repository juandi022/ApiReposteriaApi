import {
    DataTypes,
    Model,
    InferAttributes,
    InferCreationAttributes,
    CreationOptional
} from "sequelize";
import db from "../configs/db.js";

export enum EstadoPedido {
    PENDIENTE = "Pendiente",
    PAGADO = "Pagado",
    CANCELADO = "Cancelado"
}

export class Pedido extends Model<
    InferAttributes<Pedido>,
    InferCreationAttributes<Pedido>
> {
    declare id_pedido: CreationOptional<number>;
    declare id_carrito: number;
    declare usercod: number;
    declare total: string;
    declare moneda: CreationOptional<string>;
    declare estado: CreationOptional<EstadoPedido>;
    declare fecha: CreationOptional<Date>;
    declare metodo_pago: string | null;
    declare referencia_pago: string | null;
    declare stock_descontado: CreationOptional<boolean>;
}

Pedido.init(
    {
        id_pedido: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        id_carrito: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        usercod: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        total: {
            type: DataTypes.DECIMAL(12, 2),
            allowNull: false
        },
        moneda: {
            type: DataTypes.STRING(3),
            allowNull: false,
            defaultValue: "HNL"
        },
        estado: {
            type: DataTypes.ENUM(...Object.values(EstadoPedido)),
            allowNull: false,
            defaultValue: EstadoPedido.PENDIENTE
        },
        fecha: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW
        },
        metodo_pago: {
            type: DataTypes.STRING(30),
            allowNull: true
        },
        referencia_pago: {
            type: DataTypes.STRING(120),
            allowNull: true
        },
        stock_descontado: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false
        }
    },
    {
        sequelize: db,
        tableName: "pedidos",
        timestamps: false
    }
);

export default Pedido;
