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
  /** El "Código de pago" que ve el cliente en la página de resultado. */
  referencia: string;
  /** Por qué terminó rechazado o anulado. Null en los demás casos. */
  motivo: string | null;
  /** Token de Webpay o id de pago de Mercado Pago. Null mientras no exista. */
  transaccionId: string | null;
  codigoAutorizacion: string | null;
  creadoEn: string;
  actualizadoEn: string;
}
