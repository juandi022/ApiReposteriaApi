import { Response } from "express";

/** Error controlado para reglas de negocio: se responde con el status indicado. */
export class ErrorNegocio extends Error {
    constructor(public readonly status: number, message: string) {
        super(message);
        this.name = "ErrorNegocio";
    }
}

/** Responde errores de negocio y errores inesperados con el mismo formato. */
export const responderError = (res: Response, error: unknown, mensaje: string): Response => {
    if (error instanceof ErrorNegocio) {
        return res.status(error.status).json({
            mensaje: error.message,
            error: error.message
        });
    }

    console.error(mensaje, error);

    return res.status(500).json({
        mensaje,
        error: error instanceof Error ? error.message : "Error interno del servidor"
    });
};
