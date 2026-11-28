import { InjectionToken, Provider } from '@angular/core';
import { IniciarPagoResponse, MetodoPago } from '../models';

/**
 * Cómo llevar al cliente a la pasarela. Abstrae las dos formas que usan las pasarelas:
 * - FORM_POST: enviar un formulario con campos ocultos (Webpay Plus: `token_ws`).
 * - GET_REDIRECT: navegar a una URL (Mercado Pago: `init_point`).
 */
export type RedireccionPago =
  | { tipo: 'FORM_POST'; url: string; campos: Record<string, string> }
  | { tipo: 'GET_REDIRECT'; url: string };

/** Traduce la respuesta del backend de una pasarela concreta a una RedireccionPago. */
export interface EstrategiaRedireccion {
  readonly metodo: MetodoPago;
  construir(respuesta: IniciarPagoResponse): RedireccionPago;
}

export const ESTRATEGIAS_REDIRECCION = new InjectionToken<EstrategiaRedireccion[]>('ESTRATEGIAS_REDIRECCION');

/** Webpay Plus: POST a `url` con el campo `token_ws`. */
export const webpayRedirect: EstrategiaRedireccion = {
  metodo: 'WEBPAY',
  construir(respuesta) {
    if (!respuesta.token) {
      throw new Error('Webpay requiere un token para iniciar el pago');
    }
    return { tipo: 'FORM_POST', url: respuesta.url, campos: { token_ws: respuesta.token } };
  },
};

/** Mercado Pago Checkout Pro: redirección GET al `init_point`. */
export const mercadoPagoRedirect: EstrategiaRedireccion = {
  metodo: 'MERCADO_PAGO',
  construir(respuesta) {
    return { tipo: 'GET_REDIRECT', url: respuesta.url };
  },
};

/** Registra las estrategias disponibles. Para agregar una pasarela basta con sumar otra aquí. */
export function provideEstrategiasRedireccion(): Provider[] {
  return [
    { provide: ESTRATEGIAS_REDIRECCION, useValue: webpayRedirect, multi: true },
    { provide: ESTRATEGIAS_REDIRECCION, useValue: mercadoPagoRedirect, multi: true },
  ];
}
