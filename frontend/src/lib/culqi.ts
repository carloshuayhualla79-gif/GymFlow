/**
 * Integración con Culqi.js v4 (checkout de tarjeta).
 *
 * Carga el script de Culqi bajo demanda, abre el formulario de pago con la clave
 * pública y resuelve con el `token` de la tarjeta. Ese token se envía al backend,
 * que cobra el primer periodo de la suscripción.
 *
 * Si no hay clave pública configurada (VITE_CULQI_PUBLIC_KEY vacío), no se usa
 * esto: la app funciona en "modo prueba" y el backend simula el cobro.
 */

const CULQI_SRC = "https://checkout.culqi.com/js/v4";

declare global {
  interface Window {
    // El tipo real de Culqi no está tipado; usamos un acceso laxo controlado.
    Culqi?: {
      publicKey: string;
      token?: { id: string };
      order?: unknown;
      error?: { user_message?: string };
      settings: (opts: Record<string, unknown>) => void;
      open: () => void;
      close?: () => void;
    };
    culqi?: () => void;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadCulqiScript(): Promise<void> {
  if (window.Culqi) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = CULQI_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("No se pudo cargar la pasarela de pago."));
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

export interface CulqiCheckoutOptions {
  publicKey: string;
  /** Monto en céntimos (ej. S/ 99.00 → 9900). */
  amountCents: number;
  currency: string;
  title: string;
  description?: string;
}

/**
 * Abre el checkout de Culqi y resuelve con el token de la tarjeta.
 * Rechaza si el usuario cancela o el pago es rechazado.
 */
export async function openCulqiCheckout(opts: CulqiCheckoutOptions): Promise<string> {
  await loadCulqiScript();
  const Culqi = window.Culqi;
  if (!Culqi) throw new Error("No se pudo iniciar la pasarela de pago.");

  Culqi.publicKey = opts.publicKey;
  Culqi.settings({
    title: opts.title,
    currency: opts.currency,
    amount: opts.amountCents,
    description: opts.description ?? opts.title,
  });

  return new Promise<string>((resolve, reject) => {
    // Culqi invoca window.culqi() al cerrar el formulario.
    window.culqi = () => {
      const C = window.Culqi;
      if (C?.token?.id) {
        resolve(C.token.id);
      } else if (C?.order) {
        reject(new Error("Para la suscripción usa una tarjeta de crédito o débito."));
      } else {
        reject(new Error(C?.error?.user_message || "Pago cancelado."));
      }
    };
    Culqi.open();
  });
}
