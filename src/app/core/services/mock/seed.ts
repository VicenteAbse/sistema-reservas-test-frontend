import { BloqueHorario, EstadoPago, EstadoReserva, MetodoPago, Reserva, Servicio } from '../../models';
import {
  ahoraIso,
  diaSemanaIso,
  hoyEnSantiago,
  instanteSantiago,
  rangoFechas,
  sumarDias,
  sumarMinutos,
} from '../../utils/fechas';
import { esFeriado } from './feriados';
import { MockState, PagoMock, RESERVAS_DEMO, REGLAS_MOCK } from './mock-state';
import { crearAleatorio, hexAleatorio, referenciaPago } from './mock-utils';

function uuidDeterminista(aleatorio: () => number): string {
  const h = (n: number) => hexAleatorio(n, aleatorio);
  return `${h(8)}-${h(4)}-4${h(3)}-a${h(3)}-${h(12)}`;
}

export const VERSION_SEED = 5;

const SERVICIOS: Servicio[] = [
  {
    id: 1,
    nombre: 'Masaje descontracturante',
    descripcion: 'Trabajo profundo en espalda, cuello y hombros para liberar tensiones acumuladas.',
    duracionMinutos: 60,
    precio: 32990,
    activo: true,
  },
  {
    id: 2,
    nombre: 'Masaje de relajación',
    descripcion: 'Movimientos suaves y envolventes con aceites esenciales para bajar el estrés.',
    duracionMinutos: 45,
    precio: 24990,
    activo: true,
  },
  {
    id: 3,
    nombre: 'Masaje con piedras calientes',
    descripcion: 'Piedras volcánicas templadas que relajan la musculatura y mejoran la circulación.',
    duracionMinutos: 90,
    precio: 45990,
    activo: true,
  },
  {
    id: 4,
    nombre: 'Limpieza facial profunda',
    descripcion: 'Limpieza, exfoliación, extracción e hidratación adaptadas a tu tipo de piel.',
    duracionMinutos: 60,
    precio: 29990,
    activo: true,
  },
  {
    id: 5,
    nombre: 'Reflexología podal',
    descripcion: 'Estimulación de puntos reflejos en los pies para equilibrar cuerpo y mente.',
    duracionMinutos: 30,
    precio: 18990,
    activo: true,
  },
  {
    id: 6,
    nombre: 'Drenaje linfático',
    descripcion: 'Técnica manual suave que favorece la eliminación de líquidos. (Temporalmente no disponible)',
    duracionMinutos: 60,
    precio: 34990,
    activo: false,
  },
];

const NOMBRES = [
  'Camila Rojas', 'Matías González', 'Valentina Muñoz', 'Benjamín Díaz', 'Javiera Soto',
  'Sebastián Contreras', 'Antonia Silva', 'Joaquín Martínez', 'Catalina Sepúlveda', 'Tomás Morales',
  'Fernanda Fuentes', 'Diego Araya', 'Isidora Castillo', 'Vicente Espinoza', 'Martina Reyes',
];

/** Bloques de atención: L–V 10:00–14:00 y 15:00–19:00, sábado 10:00–14:00; feriados sin atención. */
function crearBloques(hoy: string): BloqueHorario[] {
  const bloques: BloqueHorario[] = [];
  let id = 1;
  for (const fecha of rangoFechas(sumarDias(hoy, -21), sumarDias(hoy, 60))) {
    if (esFeriado(fecha)) continue;
    const dia = diaSemanaIso(fecha);
    if (dia <= 6) {
      bloques.push({ id: id++, fecha, horaInicio: '10:00', horaFin: '14:00' });
    }
    if (dia <= 5) {
      bloques.push({ id: id++, fecha, horaInicio: '15:00', horaFin: '19:00' });
    }
  }
  return bloques;
}

interface ReservaSeed {
  id: string;
  servicio: Servicio;
  fecha: string;
  hora: string;
  estado: EstadoReserva;
  /** Minutos antes de "ahora" en que se creó la reserva. */
  creadaHaceMin: number;
  pagos: { metodo: MetodoPago; estado: EstadoPago }[];
}

function motivoDemo({ estado, metodo }: ReservaSeed['pagos'][number], reserva: EstadoReserva): string | null {
  if (estado === 'RECHAZADO') {
    return `${metodo === 'WEBPAY' ? 'Transbank -4' : 'Mercado Pago'}: rechazada por el emisor de la tarjeta`;
  }
  if (estado === 'ANULADO') return reserva === 'EXPIRADA' ? 'Venció el plazo para pagar' : 'La reserva fue cancelada';
  return null;
}

/**
 * Genera el estado inicial del backend simulado relativo a `ahora`,
 * de modo que siempre haya citas pasadas, futuras y reservas en todos los estados.
 */
export function crearSeed(ahora: Date = new Date()): MockState {
  const aleatorio = crearAleatorio(20261128);
  const hoy = hoyEnSantiago(ahora);
  const bloques = crearBloques(hoy);
  const activos = SERVICIOS.filter((s) => s.activo);
  const elegir = <T>(lista: readonly T[]): T => lista[Math.floor(aleatorio() * lista.length)];
  const metodo = (): MetodoPago => (aleatorio() < 0.6 ? 'WEBPAY' : 'MERCADO_PAGO');

  // Próximo día hábil (lunes a viernes): ahí parten las reservas de ejemplo.
  let manana = sumarDias(hoy, 1);
  while (diaSemanaIso(manana) > 5 || esFeriado(manana)) manana = sumarDias(manana, 1);
  const diasDemo = new Set([0, 1, 2, 3].map((d) => sumarDias(manana, d)));

  const semillas: ReservaSeed[] = [];
  const horasManana = ['10:00', '11:00', '12:00'];
  const horasTarde = ['15:00', '16:00', '17:00'];

  // Citas pasadas (historial para el panel admin) y futuras (ocupan horarios).
  for (let offset = -20; offset <= 12; offset++) {
    const fecha = sumarDias(hoy, offset);
    const dia = diaSemanaIso(fecha);
    if (dia === 7 || offset === 0 || diasDemo.has(fecha) || esFeriado(fecha)) continue;
    const horas = dia === 6 ? horasManana : [...horasManana, ...horasTarde];
    const cantidad = offset < 0 ? 2 : 1;
    const usadas = new Set<string>();
    for (let i = 0; i < cantidad; i++) {
      const hora = elegir(horas);
      if (usadas.has(hora)) continue;
      usadas.add(hora);
      const m = metodo();
      const cancelada = offset < 0 && aleatorio() < 0.08;
      semillas.push({
        id: uuidDeterminista(aleatorio),
        servicio: elegir(activos),
        fecha,
        hora,
        estado: cancelada ? 'CANCELADA' : 'CONFIRMADA',
        creadaHaceMin: (Math.abs(offset) + 3) * 24 * 60 + Math.floor(aleatorio() * 600),
        pagos: cancelada
          ? [{ metodo: m, estado: 'ANULADO' }]
          : aleatorio() < 0.15
            ? [
                { metodo: m, estado: 'RECHAZADO' },
                { metodo: m, estado: 'APROBADO' },
              ]
            : [{ metodo: m, estado: 'APROBADO' }],
      });
    }
  }

  // Reservas de ejemplo con id fijo (ver README).
  semillas.push(
    {
      id: RESERVAS_DEMO.confirmada,
      servicio: SERVICIOS[0],
      fecha: manana,
      hora: '13:00',
      estado: 'CONFIRMADA',
      creadaHaceMin: 90,
      pagos: [{ metodo: 'WEBPAY', estado: 'APROBADO' }],
    },
    {
      id: RESERVAS_DEMO.rechazada,
      servicio: SERVICIOS[2],
      fecha: sumarDias(manana, 2),
      hora: '11:00',
      estado: 'PAGO_RECHAZADO',
      creadaHaceMin: 2,
      pagos: [{ metodo: 'WEBPAY', estado: 'RECHAZADO' }],
    },
    {
      id: RESERVAS_DEMO.pendiente,
      servicio: SERVICIOS[3],
      fecha: sumarDias(manana, 3),
      hora: '12:00',
      estado: 'PENDIENTE_PAGO',
      creadaHaceMin: 1,
      pagos: [{ metodo: 'MERCADO_PAGO', estado: 'PENDIENTE' }],
    },
    {
      id: RESERVAS_DEMO.expirada,
      servicio: SERVICIOS[1],
      fecha: sumarDias(manana, 1),
      hora: '10:00',
      estado: 'EXPIRADA',
      creadaHaceMin: 26 * 60,
      pagos: [{ metodo: 'MERCADO_PAGO', estado: 'ANULADO' }],
    },
  );

  const reservas: Reserva[] = [];
  const pagos: PagoMock[] = [];
  let pagoId = 1;

  for (const s of semillas) {
    const inicio = instanteSantiago(s.fecha, s.hora);
    const creadaMs = ahora.getTime() - s.creadaHaceMin * 60_000;
    const creadaEn = ahoraIso(new Date(creadaMs));
    const nombre = elegir(NOMBRES);
    const email =
      nombre
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(' ', '.') + '@correo.cl';

    reservas.push({
      id: s.id,
      servicio: { id: s.servicio.id, nombre: s.servicio.nombre, duracionMinutos: s.servicio.duracionMinutos },
      inicio,
      fin: sumarMinutos(inicio, s.servicio.duracionMinutos),
      cliente: { nombre, email, telefono: `+5699${String(1000000 + Math.floor(aleatorio() * 8999999)).slice(0, 7)}` },
      monto: s.servicio.precio,
      estado: s.estado,
      creadaEn,
      expiraEn: sumarMinutos(creadaEn, REGLAS_MOCK.minutosParaPagar),
    });

    s.pagos.forEach((p, i) => {
      const creadoEn = ahoraIso(new Date(creadaMs + (i + 1) * 60_000));
      const token = p.metodo === 'WEBPAY' ? '01ab' + hexAleatorio(60, aleatorio) : null;
      const finalizado = p.estado === 'APROBADO' || p.estado === 'RECHAZADO';
      pagos.push({
        id: pagoId,
        reservaId: s.id,
        clienteNombre: nombre,
        metodo: p.metodo,
        monto: s.servicio.precio,
        estado: p.estado,
        referencia: referenciaPago(pagoId, s.id),
        motivo: motivoDemo(p, s.estado),
        transaccionId: token ?? (finalizado ? String(1320000000 + Math.floor(aleatorio() * 99999999)) : null),
        codigoAutorizacion: p.estado === 'APROBADO' ? String(100000 + Math.floor(aleatorio() * 899999)) : null,
        creadoEn,
        actualizadoEn: finalizado ? sumarMinutos(creadoEn, 2) : creadoEn,
        token,
        resolverEn: null,
      });
      pagoId++;
    });
  }

  return {
    version: VERSION_SEED,
    servicios: structuredClone(SERVICIOS),
    bloques,
    reservas,
    pagos,
    secuencias: {
      servicio: SERVICIOS.length,
      bloque: bloques.length,
      pago: pagoId - 1,
    },
  };
}
