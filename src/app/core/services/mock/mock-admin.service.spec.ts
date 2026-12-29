import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { provideTestEnv } from '../../../../testing/test-env';
import { provideDataServices } from '../../api/provide-data-services';
import { AdminHorariosApi, AdminPagosApi, AdminReservasApi, AdminServiciosApi } from '../admin.api';
import { AuthApi } from '../auth.api';
import { CREDENCIALES_DEMO } from './mock-state';

describe('Backend simulado: administración', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.setSystemTime(new Date('2026-12-01T12:00:00-03:00'));
    TestBed.configureTestingModule({ providers: [provideTestEnv(), provideDataServices({ useMocks: true })] });
  });

  afterEach(() => vi.useRealTimers());

  it('login acepta las credenciales demo y rechaza otras con 401', async () => {
    const auth = TestBed.inject(AuthApi);
    const ok = await firstValueFrom(auth.login({ ...CREDENCIALES_DEMO }));
    expect(ok.token.split('.')).toHaveLength(3);
    expect(ok.usuario.rol).toBe('ADMIN');

    const error = await firstValueFrom(auth.login({ email: CREDENCIALES_DEMO.email, password: 'mala' })).catch((e) => e);
    expect(error).toMatchObject({ status: 401, codigo: 'CREDENCIALES_INVALIDAS' });
  });

  it('filtra y pagina reservas', async () => {
    const api = TestBed.inject(AdminReservasApi);
    const pagina = await firstValueFrom(api.listar({ page: 0, size: 5, estado: 'CONFIRMADA' }));
    expect(pagina.content.length).toBeLessThanOrEqual(5);
    expect(pagina.content.every((r) => r.estado === 'CONFIRMADA')).toBe(true);
    expect(pagina.page.totalPages).toBe(Math.ceil(pagina.page.totalElements / 5));
  });

  it('filtra pagos por proveedor y no expone campos internos del mock', async () => {
    const api = TestBed.inject(AdminPagosApi);
    const pagina = await firstValueFrom(api.listar({ page: 0, size: 50, metodo: 'WEBPAY' }));
    expect(pagina.content.length).toBeGreaterThan(0);
    expect(pagina.content.every((p) => p.metodo === 'WEBPAY')).toBe(true);
    expect(pagina.content[0]).not.toHaveProperty('token');
  });

  it('CRUD de servicios: crear, actualizar y desactivar', async () => {
    const api = TestBed.inject(AdminServiciosApi);
    const creado = await firstValueFrom(
      api.crear({ nombre: 'Masaje prenatal', descripcion: '', duracionMinutos: 60, precio: 30000, activo: true }),
    );
    expect(creado.id).toBeGreaterThan(6);

    const actualizado = await firstValueFrom(api.actualizar(creado.id, { ...creado, precio: 31000 }));
    expect(actualizado.precio).toBe(31000);

    await firstValueFrom(api.desactivar(creado.id));
    const todos = await firstValueFrom(api.listar());
    expect(todos.find((s) => s.id === creado.id)?.activo).toBe(false);
  });

  it('rechaza servicios inválidos con 400', async () => {
    const api = TestBed.inject(AdminServiciosApi);
    const error = await firstValueFrom(
      api.crear({ nombre: 'X', descripcion: '', duracionMinutos: 5, precio: 10, activo: true }),
    ).catch((e) => e);
    expect(error).toMatchObject({ status: 400, codigo: 'VALIDACION' });
  });

  it('horarios: crea bloque, rechaza superposición y crea en lote', async () => {
    const api = TestBed.inject(AdminHorariosApi);
    // Domingo sin bloques en el seed.
    const bloque = await firstValueFrom(api.crear({ fecha: '2026-12-06', horaInicio: '10:00', horaFin: '13:00' }));
    expect(bloque.id).toBeGreaterThan(0);

    const error = await firstValueFrom(api.crear({ fecha: '2026-12-06', horaInicio: '12:00', horaFin: '14:00' })).catch((e) => e);
    expect(error).toMatchObject({ status: 409, codigo: 'BLOQUE_SUPERPUESTO' });

    const lote = await firstValueFrom(
      api.crearLote({ desde: '2026-12-07', hasta: '2026-12-20', diasSemana: [7], horaInicio: '10:00', horaFin: '12:00' }),
    );
    expect(lote.map((b) => b.fecha)).toEqual(['2026-12-13', '2026-12-20']);
  });

  it('horarios: los feriados parten sin atención, el lote los omite y se pueden abrir a mano', async () => {
    const api = TestBed.inject(AdminHorariosApi);
    const feriados = await firstValueFrom(api.listarFeriados('2026-12-07', '2026-12-13'));
    expect(feriados).toEqual([{ fecha: '2026-12-08', nombre: 'Inmaculada Concepción' }]);
    expect(await firstValueFrom(api.listar('2026-12-08', '2026-12-08'))).toEqual([]);

    const lote = await firstValueFrom(
      api.crearLote({ desde: '2026-12-07', hasta: '2026-12-09', diasSemana: [1, 2, 3], horaInicio: '20:00', horaFin: '21:00' }),
    );
    expect(lote.map((b) => b.fecha)).toEqual(['2026-12-07', '2026-12-09']);

    const abierto = await firstValueFrom(api.crear({ fecha: '2026-12-08', horaInicio: '10:00', horaFin: '13:00' }));
    expect(abierto.fecha).toBe('2026-12-08');
  });

  it('no permite eliminar un bloque con reservas vigentes', async () => {
    const api = TestBed.inject(AdminHorariosApi);
    const reservas = await firstValueFrom(TestBed.inject(AdminReservasApi).listar({ page: 0, size: 500, estado: 'CONFIRMADA' }));
    const futura = reservas.content.find((r) => new Date(r.inicio) > new Date())!;
    const fecha = futura.inicio.slice(0, 10);
    const bloques = await firstValueFrom(api.listar(fecha, fecha));
    const hora = futura.inicio.slice(11, 16);
    const bloque = bloques.find((b) => b.horaInicio <= hora && hora < b.horaFin)!;

    const error = await firstValueFrom(api.eliminar(bloque.id)).catch((e) => e);
    expect(error).toMatchObject({ status: 409, codigo: 'BLOQUE_CON_RESERVAS' });
  });
});
