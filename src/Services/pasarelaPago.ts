/**
 * Pasarela de pago del carrito.
 *
 * - `simulado`: no requiere credenciales y permite probar el flujo completo
 *   (aprobado/rechazado) en desarrollo y en la exposición.
 * - `paypal`: usa la API REST de PayPal (Orders v2). Se habilita solo cuando
 *   existen PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en el entorno.
 *
 * PayPal no opera con lempiras (HNL), por lo que el monto se convierte a USD
 * con PAYPAL_TIPO_CAMBIO_HNL_USD antes de enviarlo.
 */

export type MetodoPago = "simulado" | "paypal";

export interface MetodoPagoDisponible {
    codigo: MetodoPago;
    nombre: string;
    descripcion: string;
}

export interface ResultadoPagoSimulado {
    aprobado: boolean;
    proveedor: string;
    referenciaExterna: string;
    estado: "Aprobado" | "Rechazado";
    monto: number;
    moneda: string;
    payload: string;
}

export interface OrdenPaypal {
    id: string;
    estado: string;
    aprobacionUrl: string;
    montoUsd: number;
    payload: string;
}

export interface CapturaPaypal {
    aprobado: boolean;
    referenciaExterna: string;
    estado: string;
    payload: string;
}

const PAYPAL_CLIENT_ID = (process.env.PAYPAL_CLIENT_ID || "").trim();
const PAYPAL_CLIENT_SECRET = (process.env.PAYPAL_CLIENT_SECRET || "").trim();
const PAYPAL_MODO = (process.env.PAYPAL_MODE || "sandbox").trim().toLowerCase();

const PAYPAL_API = PAYPAL_MODO === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

const TIPO_CAMBIO_HNL_USD = (() => {
    const valor = Number(process.env.PAYPAL_TIPO_CAMBIO_HNL_USD);
    return Number.isFinite(valor) && valor > 0 ? valor : 0.04;
})();

/**
 * PayPal no admite HNL. El tipo de cambio por defecto (0.04) es aproximado:
 * se puede ajustar con PAYPAL_TIPO_CAMBIO_HNL_USD.
 */
export const montoEnUsd = (montoHnl: number): number =>
    Math.max(0.01, Math.round(montoHnl * TIPO_CAMBIO_HNL_USD * 100) / 100);

export const paypalConfigurada = (): boolean =>
    PAYPAL_CLIENT_ID.length > 0 && PAYPAL_CLIENT_SECRET.length > 0;

export const metodosPagoDisponibles = (): MetodoPagoDisponible[] => {
    const metodos: MetodoPagoDisponible[] = [
        {
            codigo: "simulado",
            nombre: "Pago de prueba",
            descripcion: "Simula un pago aprobado o rechazado sin mover dinero real.",
        },
    ];

    if (paypalConfigurada()) {
        metodos.push({
            codigo: "paypal",
            nombre: "PayPal sandbox",
            descripcion: "Pago real en el entorno de pruebas de PayPal (cobro en USD).",
        });
    }

    return metodos;
};

/** Procesa un pago simulado. `aprobado` decide el resultado. */
export const procesarPagoSimulado = async (datos: {
    monto: number;
    moneda: string;
    referencia: string;
    aprobado: boolean;
}): Promise<ResultadoPagoSimulado> => {
    const aprobado = datos.aprobado;
    const referenciaExterna = `SIM-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    return {
        aprobado,
        proveedor: "simulado",
        referenciaExterna,
        estado: aprobado ? "Aprobado" : "Rechazado",
        monto: datos.monto,
        moneda: datos.moneda,
        payload: JSON.stringify({
            referencia: datos.referencia,
            aprobado,
            fecha: new Date().toISOString(),
        }),
    };
};

const obtenerTokenPaypal = async (): Promise<string> => {
    const credenciales = Buffer.from(`${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`).toString("base64");

    const respuesta = await fetch(`${PAYPAL_API}/v1/oauth2/token`, {
        method: "POST",
        headers: {
            Authorization: `Basic ${credenciales}`,
            "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
    });

    const data = (await respuesta.json().catch(() => null)) as { access_token?: string } | null;

    if (!respuesta.ok || !data?.access_token) {
        throw new Error("No se pudo autenticar con PayPal. Revisa las credenciales de sandbox.");
    }

    return data.access_token;
};

const urlRetorno = (): string =>
    process.env.PAYPAL_RETURN_URL
    || `http://localhost:${process.env.PORT || 3001}/api/carrito/paypal/retorno`;

const urlCancelacion = (): string =>
    process.env.PAYPAL_CANCEL_URL
    || `http://localhost:${process.env.PORT || 3001}/api/carrito/paypal/cancelado`;

/** Crea una orden de PayPal y devuelve la URL donde el usuario debe aprobarla. */
export const crearOrdenPaypal = async (datos: {
    montoHnl: number;
    descripcion: string;
    referencia: string;
}): Promise<OrdenPaypal> => {
    const token = await obtenerTokenPaypal();
    const montoUsd = montoEnUsd(datos.montoHnl);

    const respuesta = await fetch(`${PAYPAL_API}/v2/checkout/orders`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            intent: "CAPTURE",
            purchase_units: [
                {
                    reference_id: datos.referencia,
                    description: datos.descripcion.slice(0, 127),
                    amount: {
                        currency_code: "USD",
                        value: montoUsd.toFixed(2),
                    },
                },
            ],
            application_context: {
                brand_name: "Repostería",
                user_action: "PAY_NOW",
                return_url: urlRetorno(),
                cancel_url: urlCancelacion(),
            },
        }),
    });

    const data = (await respuesta.json().catch(() => null)) as {
        id?: string;
        status?: string;
        links?: Array<{ rel?: string; href?: string }>;
    } | null;

    if (!respuesta.ok || !data?.id) {
        throw new Error("PayPal no pudo crear la orden de pago.");
    }

    const aprobacionUrl = (data.links ?? []).find(
        (enlace) => enlace.rel === "approve" || enlace.rel === "payer-action"
    )?.href;

    if (!aprobacionUrl) {
        throw new Error("PayPal no devolvió la URL de aprobación del pago.");
    }

    return {
        id: data.id,
        estado: data.status || "CREATED",
        aprobacionUrl,
        montoUsd,
        payload: JSON.stringify(data),
    };
};

/** Captura una orden aprobada por el usuario en PayPal. */
export const capturarOrdenPaypal = async (idOrden: string): Promise<CapturaPaypal> => {
    const token = await obtenerTokenPaypal();

    const respuesta = await fetch(`${PAYPAL_API}/v2/checkout/orders/${encodeURIComponent(idOrden)}/capture`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
    });

    const data = (await respuesta.json().catch(() => null)) as {
        id?: string;
        status?: string;
    } | null;

    const aprobado = respuesta.ok && data?.status === "COMPLETED";

    return {
        aprobado,
        referenciaExterna: data?.id || idOrden,
        estado: data?.status || "FAILED",
        payload: JSON.stringify(data ?? { error: "Sin respuesta de PayPal" }),
    };
};
