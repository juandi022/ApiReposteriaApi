/**
 * Pasarela de pago del carrito.
 *
 * El único método habilitado es `paypal` (API REST Orders v2 en sandbox o
 * live según PAYPAL_MODE). No existe pago "simulado": el resultado
 * (aprobado/rechazado) lo decide siempre la pasarela real, nunca el usuario.
 *
 * PayPal no opera con lempiras (HNL), por lo que el monto se convierte a USD
 * con PAYPAL_TIPO_CAMBIO_HNL_USD antes de enviarlo.
 */

export type MetodoPago = "paypal";

export interface MetodoPagoDisponible {
    codigo: MetodoPago;
    nombre: string;
    descripcion: string;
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
            codigo: "paypal",
            nombre: "PayPal",
            descripcion: "Pago seguro mediante la plataforma de PayPal (cobro en USD).",
        },
    ];

    return metodos;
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

// URL pública de esta API. En Render se define como PUBLIC_URL (o se puede
// derivar del servicio); sin ella el retorno de PayPal quedaría en localhost y
// el pago nunca se confirmaría en el sitio desplegado.
let avisadoSinPublicUrl = false;

const urlPublicaApi = (): string => {
    const configurada = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
    if (configurada) return configurada;

    if (process.env.NODE_ENV === 'production' && !avisadoSinPublicUrl) {
        avisadoSinPublicUrl = true;
        console.warn(
            'AVISO: PUBLIC_URL no está definida; las URL de retorno de PayPal apuntarán a localhost.'
        );
    }
    return `http://localhost:${process.env.PORT || 3001}`;
};

const urlRetorno = (): string =>
    process.env.PAYPAL_RETURN_URL || `${urlPublicaApi()}/api/carrito/paypal/retorno`;

const urlCancelacion = (): string =>
    process.env.PAYPAL_CANCEL_URL || `${urlPublicaApi()}/api/carrito/paypal/cancelado`;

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
