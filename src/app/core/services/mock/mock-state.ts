import { BloqueHorario, Pago, Reserva, Servicio } from '../../models';

/** Pago interno del mock: agrega datos que en la realidad viven en la pasarela. */
export interface PagoMock extends Pago {
  /** Token de Webpay (null para Mercado Pago). */
  token: string | null;
  /** Si está definido, el pago pendiente se aprueba solo al llegar a este instante (simula un pago que tarda). */
  resolverEn: string | null;
}

export interface MockState {
  version: number;
  servicios: Servicio[];
  bloques: BloqueHorario[];
  reservas: Reserva[];
  pagos: PagoMock[];
  secuencias: { servicio: number; bloque: number; pago: number };
}

/** Reservas de ejemplo con id fijo, para poder abrir /pago/resultado/:id en cada estado. */
export const RESERVAS_DEMO = {
  confirmada: 'c0f1a7e2-5b3d-4c8e-9a10-3e2f1d000001',
  rechazada: 'b7d24e91-0c6a-4f35-8e21-7a9c4b000002',
  pendiente: 'e5a83c06-9d4b-4a17-b2f8-1c6e0d000003',
  expirada: '9d1f6b38-2e7c-4d90-a5b3-8f4a2c000004',
} as const;

export const CREDENCIALES_DEMO = { email: 'admin@demo.cl', password: 'demo1234' } as const;

/** Reglas que aplica el backend simulado (deben coincidir con docs/api-contract.md). */
export const REGLAS_MOCK = {
  intervaloSlotsMin: 30,
  anticipacionMinimaMin: 60,
  minutosParaPagar: 10,
  segundosPagoPendiente: 15,
  horasToken: 8,
} as const;
