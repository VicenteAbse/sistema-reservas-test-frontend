/**
 * Enums de dominio. Se modelan como uniones de strings para que coincidan 1:1
 * con los enums Java serializados por Jackson (nombre de la constante).
 */

export const ESTADOS_RESERVA = [
  'PENDIENTE_PAGO',
  'CONFIRMADA',
  'PAGO_RECHAZADO',
  'EXPIRADA',
  'CANCELADA',
] as const;
export type EstadoReserva = (typeof ESTADOS_RESERVA)[number];

export const ESTADOS_PAGO = ['PENDIENTE', 'APROBADO', 'RECHAZADO', 'ANULADO'] as const;
export type EstadoPago = (typeof ESTADOS_PAGO)[number];

export const METODOS_PAGO = ['WEBPAY', 'MERCADO_PAGO'] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];

export const ETIQUETA_ESTADO_RESERVA: Record<EstadoReserva, string> = {
  PENDIENTE_PAGO: 'Pendiente de pago',
  CONFIRMADA: 'Confirmada',
  PAGO_RECHAZADO: 'Pago rechazado',
  EXPIRADA: 'Expirada',
  CANCELADA: 'Cancelada',
};

export const ETIQUETA_ESTADO_PAGO: Record<EstadoPago, string> = {
  PENDIENTE: 'Pendiente',
  APROBADO: 'Aprobado',
  RECHAZADO: 'Rechazado',
  ANULADO: 'Anulado',
};

export const ETIQUETA_METODO_PAGO: Record<MetodoPago, string> = {
  WEBPAY: 'Webpay Plus',
  MERCADO_PAGO: 'Mercado Pago',
};

/** Estados en los que la reserva aún puede pagarse (mientras no pase `expiraEn`). */
export const ESTADOS_RESERVA_PAGABLES: readonly EstadoReserva[] = ['PENDIENTE_PAGO', 'PAGO_RECHAZADO'];

/** Estados finales: ya no cambian. */
export const ESTADOS_RESERVA_FINALES: readonly EstadoReserva[] = ['CONFIRMADA', 'EXPIRADA', 'CANCELADA'];
