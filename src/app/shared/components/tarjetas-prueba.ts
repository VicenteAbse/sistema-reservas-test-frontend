/**
 * Datos de prueba oficiales de cada pasarela (revisados en noviembre de 2026).
 * Fuentes:
 * - Transbank: https://www.transbankdevelopers.cl/documentacion/como_empezar#ambiente-de-integracion
 * - Mercado Pago Chile: https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/integration-test/test-purchases
 */
export interface TarjetaPrueba {
  marca: string;
  tipo: string;
  numero: string;
  cvv: string;
  vencimiento: string;
  resultado: string;
  aprobada: boolean | null;
}

export const DOC_WEBPAY = 'https://www.transbankdevelopers.cl/documentacion/como_empezar#ambiente-de-integracion';
export const DOC_MERCADO_PAGO =
  'https://www.mercadopago.cl/developers/es/docs/checkout-pro-preferences/integration-test/test-purchases';

export const TARJETAS_WEBPAY: TarjetaPrueba[] = [
  { marca: 'VISA', tipo: 'Crédito', numero: '4051 8856 0044 6623', cvv: '123', vencimiento: 'Cualquiera', resultado: 'Aprobada', aprobada: true },
  { marca: 'AMEX', tipo: 'Crédito', numero: '3700 0000 0002 032', cvv: '1234', vencimiento: 'Cualquiera', resultado: 'Aprobada', aprobada: true },
  { marca: 'MASTERCARD', tipo: 'Crédito', numero: '5186 0595 5959 0568', cvv: '123', vencimiento: 'Cualquiera', resultado: 'Rechazada', aprobada: false },
  { marca: 'Redcompra', tipo: 'Débito', numero: '4051 8842 3993 7763', cvv: '—', vencimiento: '—', resultado: 'Aprobada', aprobada: true },
  { marca: 'Redcompra', tipo: 'Débito', numero: '5186 0085 4123 3829', cvv: '—', vencimiento: '—', resultado: 'Rechazada', aprobada: false },
  { marca: 'VISA', tipo: 'Prepago', numero: '4051 8860 0005 6590', cvv: '123', vencimiento: 'Cualquiera', resultado: 'Aprobada', aprobada: true },
];

/** Autenticación en el simulador bancario de Webpay. */
export const AUTENTICACION_WEBPAY = { rut: '11.111.111-1', clave: '123' };

export const TARJETAS_MERCADO_PAGO: TarjetaPrueba[] = [
  { marca: 'Mastercard', tipo: 'Crédito', numero: '5416 7526 0258 2580', cvv: '123', vencimiento: '11/30', resultado: 'Según titular', aprobada: null },
  { marca: 'Visa', tipo: 'Crédito', numero: '4998 4704 7065 8262', cvv: '123', vencimiento: '11/30', resultado: 'Según titular', aprobada: null },
  { marca: 'American Express', tipo: 'Crédito', numero: '3757 781744 61804', cvv: '1234', vencimiento: '11/30', resultado: 'Según titular', aprobada: null },
  { marca: 'Mastercard', tipo: 'Débito', numero: '5597 7917 5464 0466', cvv: '123', vencimiento: '11/30', resultado: 'Según titular', aprobada: null },
];

/** En Mercado Pago el resultado depende del nombre del titular. */
export const TITULARES_MERCADO_PAGO = [
  { titular: 'APRO', resultado: 'Pago aprobado', documento: 'Otro · 123456789' },
  { titular: 'OTHE', resultado: 'Rechazado por error general', documento: 'Otro · 123456789' },
  { titular: 'CONT', resultado: 'Pago pendiente', documento: '—' },
  { titular: 'FUND', resultado: 'Rechazado por monto insuficiente', documento: '—' },
  { titular: 'SECU', resultado: 'Rechazado por código de seguridad', documento: '—' },
];
