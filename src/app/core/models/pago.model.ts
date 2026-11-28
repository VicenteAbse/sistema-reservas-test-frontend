import { EstadoPago, MetodoPago } from './enums';

/** Body de POST /reservas/{id}/pagos. */
export interface IniciarPagoRequest {
  metodo: MetodoPago;
}

/**
 * Respuesta de POST /reservas/{id}/pagos.
 * - WEBPAY: `url` + `token` → el frontend hace POST a `url` con el campo `token_ws`.
 * - MERCADO_PAGO: `url` (init_point) → redirección GET con window.location.
 */
export interface IniciarPagoResponse {
  pagoId: number;
  metodo: MetodoPago;
  url: string;
  token: string | null;
}

/** Pago tal como se lista en el panel de administración. */
export interface Pago {
  id: number;
  reservaId: string;
  clienteNombre: string;
  metodo: MetodoPago;
  monto: number;
  estado: EstadoPago;
  /** Token de Webpay o id de pago de Mercado Pago. Null mientras no exista. */
  transaccionId: string | null;
  codigoAutorizacion: string | null;
  creadoEn: string;
  actualizadoEn: string;
}
