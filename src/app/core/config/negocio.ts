/** Datos del negocio de ejemplo que se muestran en el sitio público. */
export const NEGOCIO = {
  nombre: 'Estudio Calma',
  eslogan: 'Masajes y bienestar en el corazón de Providencia',
  descripcion:
    'Somos un pequeño centro de masajes y estética. Reserva tu hora en línea, paga por adelantado ' +
    'y llega directo a disfrutar: sin llamadas ni esperas.',
  direccion: 'Av. Providencia 1234, of. 56, Providencia, Santiago',
  telefono: '+56 2 2345 6789',
  email: 'hola@estudiocalma.cl',
  horarioAtencion: 'Lunes a viernes 10:00–19:00 · Sábados 10:00–14:00',
} as const;

/** Reglas de reserva que el frontend necesita conocer (el backend es la fuente de verdad). */
export const REGLAS_RESERVA = {
  /** Cuántos días hacia adelante se puede reservar. */
  diasMaximosAnticipacion: 60,
  /** Minutos que tiene el cliente para pagar antes de que la reserva expire. */
  minutosParaPagar: 10,
} as const;
