import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { provideTestEnv } from '../../../../testing/test-env';
import { provideDataServices } from '../../api/provide-data-services';
import { AdminHorariosApi, AdminPagosApi, AdminReservasApi, AdminServiciosApi } from '../admin.api';
import { DisponibilidadApi } from '../disponibilidad.api';
import { PagosApi } from '../pagos.api';
import { ReservasApi } from '../reservas.api';
import { HttpPagosApi, HttpReservasApi } from './http-publico.service';

const API = 'http://api.test/api';

describe('Servicios HTTP', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideTestEnv({ useMocks: false }),
        provideDataServices({ useMocks: false }),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('usa las implementaciones HTTP cuando useMocks = false', () => {
    expect(TestBed.inject(ReservasApi)).toBeInstanceOf(HttpReservasApi);
    expect(TestBed.inject(PagosApi)).toBeInstanceOf(HttpPagosApi);
  });

  it('POST /reservas con el body del contrato', async () => {
    const body = { servicioId: 1, inicio: '2026-12-02T10:00:00-03:00', cliente: { nombre: 'Ana Pérez', email: 'a@b.cl', telefono: '+56912345678' } };
    const respuesta = firstValueFrom(TestBed.inject(ReservasApi).crear(body));
    const req = http.expectOne(`${API}/reservas`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({ id: 'abc', estado: 'PENDIENTE_PAGO' });
    expect((await respuesta).id).toBe('abc');
  });

  it('GET /reservas/{id}/estado', () => {
    TestBed.inject(ReservasApi).consultarEstado('r-1').subscribe();
    const req = http.expectOne(`${API}/reservas/r-1/estado`);
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('POST /reservas/{id}/pagos con el método', () => {
    TestBed.inject(PagosApi).iniciarPago('r-1', 'MERCADO_PAGO').subscribe();
    const req = http.expectOne(`${API}/reservas/r-1/pagos`);
    expect(req.request.body).toEqual({ metodo: 'MERCADO_PAGO' });
    req.flush({});
  });

  it('GET disponibilidad con query params', () => {
    const api = TestBed.inject(DisponibilidadApi);
    api.diasDisponibles(3, '2026-12-01', '2026-12-31').subscribe();
    api.horariosDisponibles(3, '2026-12-02').subscribe();
    http.expectOne(`${API}/servicios/3/disponibilidad/dias?desde=2026-12-01&hasta=2026-12-31`).flush([]);
    http.expectOne(`${API}/servicios/3/disponibilidad?fecha=2026-12-02`).flush([]);
  });

  it('GET /admin/feriados con rango', () => {
    TestBed.inject(AdminHorariosApi).listarFeriados('2026-12-28', '2027-01-03').subscribe();
    http.expectOne(`${API}/admin/feriados?desde=2026-12-28&hasta=2027-01-03`).flush([]);
  });

  it('GET /admin/reservas omite filtros vacíos', () => {
    TestBed.inject(AdminReservasApi).listar({ page: 1, size: 20, desde: '2026-12-01', hasta: null, estado: null }).subscribe();
    const req = http.expectOne((r) => r.url === `${API}/admin/reservas`);
    expect(req.request.params.keys().sort()).toEqual(['desde', 'page', 'size']);
    expect(req.request.params.get('page')).toBe('1');
    req.flush({ content: [], page: { size: 20, number: 1, totalElements: 0, totalPages: 0 } });
  });

  it('GET /admin/pagos con proveedor y estado', () => {
    TestBed.inject(AdminPagosApi).listar({ page: 0, size: 10, metodo: 'WEBPAY', estado: 'APROBADO' }).subscribe();
    const req = http.expectOne((r) => r.url === `${API}/admin/pagos`);
    expect(req.request.params.get('metodo')).toBe('WEBPAY');
    expect(req.request.params.get('estado')).toBe('APROBADO');
    req.flush({ content: [], page: { size: 10, number: 0, totalElements: 0, totalPages: 0 } });
  });

  it('PUT y DELETE de servicios', () => {
    const api = TestBed.inject(AdminServiciosApi);
    const request = { nombre: 'X', descripcion: '', duracionMinutos: 60, precio: 1000, activo: true };
    api.actualizar(7, request).subscribe();
    api.desactivar(7).subscribe();
    const put = http.expectOne({ method: 'PUT', url: `${API}/admin/servicios/7` });
    expect(put.request.body).toEqual(request);
    put.flush({ id: 7, ...request });
    http.expectOne({ method: 'DELETE', url: `${API}/admin/servicios/7` }).flush(null);
  });
});
