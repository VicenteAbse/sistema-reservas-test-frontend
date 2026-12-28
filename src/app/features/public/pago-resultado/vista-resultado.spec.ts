import { EstadoReservaResponse } from '../../../core/models';
import { admiteReintento, vistaResultado } from './vista-resultado';

function estado(parcial: Partial<EstadoReservaResponse>): EstadoReservaResponse {
  return {
    reservaId: 'r',
    estado: 'PENDIENTE_PAGO',
    servicioNombre: 'Masaje',
    inicio: '2026-12-02T10:00:00-03:00',
    monto: 1000,
    expiraEn: '2026-12-01T10:10:00-03:00',
    ultimoPago: null,
    ...parcial,
  };
}

describe('vistaResultado', () => {
  it.each([
    [estado({ estado: 'CONFIRMADA' }), 'confirmada'],
    [estado({ estado: 'PAGO_RECHAZADO' }), 'rechazada'],
    [estado({ estado: 'EXPIRADA' }), 'expirada'],
    [estado({ estado: 'CANCELADA' }), 'cancelada'],
    [estado({ ultimoPago: { metodo: 'WEBPAY', estado: 'PENDIENTE', referencia: 'R1-abcd1234' } }), 'pendiente'],
    [estado({ ultimoPago: { metodo: 'WEBPAY', estado: 'ANULADO', referencia: 'R1-abcd1234' } }), 'sin-pago'],
    [estado({ ultimoPago: null }), 'sin-pago'],
  ] as const)('%# → %s', (entrada, esperado) => {
    expect(vistaResultado(entrada)).toBe(esperado);
  });

  it('solo se reintenta desde rechazada o sin pago', () => {
    expect(admiteReintento('rechazada')).toBe(true);
    expect(admiteReintento('sin-pago')).toBe(true);
    expect(admiteReintento('pendiente')).toBe(false);
    expect(admiteReintento('expirada')).toBe(false);
  });
});
