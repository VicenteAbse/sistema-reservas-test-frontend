import { EstadoReservaResponse } from '../../../core/models';

/** Lo que ve el cliente en la página de resultado, derivado del estado de la reserva y su último pago. */
export type VistaResultado = 'confirmada' | 'pendiente' | 'rechazada' | 'sin-pago' | 'expirada' | 'cancelada';

/** `history.state` con el que se puede abrir la página de resultado. */
export interface EstadoNavegacionResultado {
  /** El cliente no terminó el pago en la pasarela, aunque el backend aún lo tenga PENDIENTE. */
  pagoSinCompletar?: boolean;
}

export function vistaResultado(estado: EstadoReservaResponse): VistaResultado {
  switch (estado.estado) {
    case 'CONFIRMADA':
      return 'confirmada';
    case 'PAGO_RECHAZADO':
      return 'rechazada';
    case 'EXPIRADA':
      return 'expirada';
    case 'CANCELADA':
      return 'cancelada';
    case 'PENDIENTE_PAGO':
      switch (estado.ultimoPago?.estado) {
        case 'PENDIENTE':
          return 'pendiente';
        case 'RECHAZADO':
          return 'rechazada';
        default:
          // Sin pago, o el cliente anuló el pago en la pasarela: aún puede pagar.
          return 'sin-pago';
      }
  }
}

/** Vistas en las que el cliente todavía puede (re)intentar pagar mientras no expire. */
export function admiteReintento(vista: VistaResultado): boolean {
  return vista === 'rechazada' || vista === 'sin-pago';
}
