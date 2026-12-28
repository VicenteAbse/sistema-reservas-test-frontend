import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { provideTestEnv } from '../../../../testing/test-env';
import { provideDataServices } from '../../api/provide-data-services';
import { ApiError } from '../../http/api-error';
import { HorarioDisponible } from '../../models';
import { hoyEnSantiago, sumarDias } from '../../utils/fechas';
import { DisponibilidadApi } from '../disponibilidad.api';
import { PagosApi } from '../pagos.api';
import { ReservasApi } from '../reservas.api';
import { MockPasarelaService } from './mock-pasarela.service';
import { MockDisponibilidadApi, MockPagosApi, MockReservasApi } from './mock-publico.service';

const CLIENTE = { nombre: 'Ana Pérez', email: 'ana@correo.cl', telefono: '+56912345678' };

describe('Backend simulado: flujo de reserva y pago', () => {
  let reservas: ReservasApi;
  let pagos: PagosApi;
  let disponibilidad: DisponibilidadApi;
  let pasarela: MockPasarelaService;

  beforeEach(() => {
    sessionStorage.clear();
    vi.setSystemTime(new Date('2026-12-01T12:00:00-03:00')); // martes
    TestBed.configureTestingModule({ providers: [provideTestEnv(), provideDataServices({ useMocks: true })] });
    reservas = TestBed.inject(ReservasApi);
    pagos = TestBed.inject(PagosApi);
    disponibilidad = TestBed.inject(DisponibilidadApi);
    pasarela = TestBed.inject(MockPasarelaService);
  });

  afterEach(() => vi.useRealTimers());

  async function primerHorarioLibre(servicioId = 1): Promise<HorarioDisponible> {
    const hoy = hoyEnSantiago();
    const dias = await firstValueFrom(disponibilidad.diasDisponibles(servicioId, hoy, sumarDias(hoy, 14)));
    // dias[1]: un día que no sea hoy, para que la regla de anticipación mínima no interfiera al mover el reloj.
    const horarios = await firstValueFrom(disponibilidad.horariosDisponibles(servicioId, dias[1]));
    return horarios[0];
  }

  async function crearReserva() {
    const horario = await primerHorarioLibre();
    return firstValueFrom(reservas.crear({ servicioId: 1, inicio: horario.inicio, cliente: CLIENTE }));
  }

  it('usa las implementaciones mock cuando useMocks = true', () => {
    expect(reservas).toBeInstanceOf(MockReservasApi);
    expect(pagos).toBeInstanceOf(MockPagosApi);
    expect(disponibilidad).toBeInstanceOf(MockDisponibilidadApi);
  });

  it('crea la reserva en PENDIENTE_PAGO con 10 minutos para pagar', async () => {
    const reserva = await crearReserva();
    expect(reserva.estado).toBe('PENDIENTE_PAGO');
    expect(reserva.monto).toBe(32990);
    expect(new Date(reserva.expiraEn).getTime() - new Date(reserva.creadaEn).getTime()).toBe(10 * 60_000);
  });

  it('el horario reservado deja de estar disponible y no se puede reservar dos veces', async () => {
    const horario = await primerHorarioLibre();
    await firstValueFrom(reservas.crear({ servicioId: 1, inicio: horario.inicio, cliente: CLIENTE }));

    const fecha = horario.inicio.slice(0, 10);
    const libres = await firstValueFrom(disponibilidad.horariosDisponibles(1, fecha));
    expect(libres.some((h) => h.inicio === horario.inicio)).toBe(false);

    const error = await firstValueFrom(reservas.crear({ servicioId: 1, inicio: horario.inicio, cliente: CLIENTE })).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, codigo: 'HORARIO_NO_DISPONIBLE' });
  });

  it('Webpay devuelve url + token; Mercado Pago solo url', async () => {
    const reserva = await crearReserva();
    const webpay = await firstValueFrom(pagos.iniciarPago(reserva.id, 'WEBPAY'));
    expect(webpay.token).toMatch(/^[0-9a-f]{64}$/);
    expect(webpay.url).toBe('/pago/simulado?metodo=WEBPAY');

    const mp = await firstValueFrom(pagos.iniciarPago(reserva.id, 'MERCADO_PAGO'));
    expect(mp.token).toBeNull();
    expect(mp.url).toContain(`pagoId=${mp.pagoId}`);
  });

  it('pago aprobado → reserva CONFIRMADA', async () => {
    const reserva = await crearReserva();
    const inicio = await firstValueFrom(pagos.iniciarPago(reserva.id, 'WEBPAY'));
    await firstValueFrom(pasarela.resolver(inicio.pagoId, 'APROBAR'));

    const estado = await firstValueFrom(reservas.consultarEstado(reserva.id));
    expect(estado.estado).toBe('CONFIRMADA');
    expect(estado.ultimoPago).toMatchObject({ metodo: 'WEBPAY', estado: 'APROBADO' });
  });

  it('pago rechazado → PAGO_RECHAZADO, y se puede reintentar mientras no expire', async () => {
    const reserva = await crearReserva();
    const primero = await firstValueFrom(pagos.iniciarPago(reserva.id, 'WEBPAY'));
    await firstValueFrom(pasarela.resolver(primero.pagoId, 'RECHAZAR'));
    expect((await firstValueFrom(reservas.consultarEstado(reserva.id))).estado).toBe('PAGO_RECHAZADO');

    await firstValueFrom(pagos.iniciarPago(reserva.id, 'MERCADO_PAGO'));
    const estado = await firstValueFrom(reservas.consultarEstado(reserva.id));
    expect(estado.estado).toBe('PENDIENTE_PAGO');
    expect(estado.ultimoPago).toMatchObject({ metodo: 'MERCADO_PAGO', estado: 'PENDIENTE' });
  });

  it('pago pendiente se aprueba solo a los 15 segundos', async () => {
    const reserva = await crearReserva();
    const inicio = await firstValueFrom(pagos.iniciarPago(reserva.id, 'MERCADO_PAGO'));
    await firstValueFrom(pasarela.resolver(inicio.pagoId, 'PENDIENTE'));

    expect((await firstValueFrom(reservas.consultarEstado(reserva.id))).ultimoPago?.estado).toBe('PENDIENTE');

    vi.setSystemTime(new Date(Date.now() + 16_000));
    const estado = await firstValueFrom(reservas.consultarEstado(reserva.id));
    expect(estado.estado).toBe('CONFIRMADA');
    expect(estado.ultimoPago?.estado).toBe('APROBADO');
  });

  it('sin pago a tiempo la reserva EXPIRA, libera el horario y ya no admite pagos', async () => {
    const reserva = await crearReserva();
    await firstValueFrom(pagos.iniciarPago(reserva.id, 'WEBPAY'));

    vi.setSystemTime(new Date(Date.now() + 11 * 60_000));
    const estado = await firstValueFrom(reservas.consultarEstado(reserva.id));
    expect(estado.estado).toBe('EXPIRADA');
    expect(estado.ultimoPago?.estado).toBe('ANULADO');

    const error = await firstValueFrom(pagos.iniciarPago(reserva.id, 'WEBPAY')).catch((e) => e);
    expect(error).toMatchObject({ status: 409, codigo: 'RESERVA_EXPIRADA' });

    const libres = await firstValueFrom(disponibilidad.horariosDisponibles(1, reserva.inicio.slice(0, 10)));
    expect(libres.some((h) => h.inicio === reserva.inicio)).toBe(true);
  });

  it('anular en la pasarela deja la reserva pagable', async () => {
    const reserva = await crearReserva();
    const inicio = await firstValueFrom(pagos.iniciarPago(reserva.id, 'WEBPAY'));
    await firstValueFrom(pasarela.resolver(inicio.pagoId, 'ANULAR'));

    const estado = await firstValueFrom(reservas.consultarEstado(reserva.id));
    expect(estado.estado).toBe('PENDIENTE_PAGO');
    expect(estado.ultimoPago?.estado).toBe('ANULADO');
  });

  it('la pasarela encuentra la transacción por token de Webpay', async () => {
    const reserva = await crearReserva();
    const inicio = await firstValueFrom(pagos.iniciarPago(reserva.id, 'WEBPAY'));
    const tx = await firstValueFrom(pasarela.obtener({ token: inicio.token }));
    expect(tx).toMatchObject({ pagoId: inicio.pagoId, reservaId: reserva.id, pendiente: true });
  });

  it('una reserva inexistente responde 404', async () => {
    const error = await firstValueFrom(reservas.consultarEstado('no-existe')).catch((e) => e);
    expect(error).toMatchObject({ status: 404, codigo: 'NO_ENCONTRADO' });
  });
});
