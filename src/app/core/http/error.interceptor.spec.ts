import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { provideTestEnv } from '../../../testing/test-env';
import { AuthService } from '../auth/auth.service';
import { NotificationService } from '../notification/notification.service';
import { ApiError } from './api-error';
import { sinAvisoGlobal } from './contexto-peticion';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  const notificar = vi.fn();
  const cerrarSesion = vi.fn();
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    notificar.mockReset();
    cerrarSesion.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideTestEnv({ apiUrl: '/api' }),
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: { error: notificar } },
        { provide: AuthService, useValue: { cerrarSesion } },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  function capturar(url: string): Promise<ApiError> {
    return firstValueFrom(http.get(url)).then(
      () => {
        throw new Error('se esperaba un error');
      },
      (e: unknown) => e as ApiError,
    );
  }

  async function fallar(status: number, body: object | null = null, url = '/api/x'): Promise<ApiError> {
    const promesa = capturar(url);
    ctrl.expectOne(url).flush(body, { status, statusText: 'Error' });
    return promesa;
  }

  it('convierte un ProblemDetail de negocio en ApiError con su detalle, sin snackbar', async () => {
    const error = await fallar(409, { status: 409, codigo: 'HORARIO_NO_DISPONIBLE', detail: 'El horario ya no está disponible.' });
    expect(error).toBeInstanceOf(ApiError);
    expect(error.codigo).toBe('HORARIO_NO_DISPONIBLE');
    expect(error.mensaje).toBe('El horario ya no está disponible.');
    expect(notificar).not.toHaveBeenCalled();
  });

  it('agrega el código de la solicitud al mensaje para poder encontrar el error', async () => {
    const error = await fallar(500, { detail: 'técnico', codigoSolicitud: 'K7F3-9QPX' });
    expect(error.mensaje).toBe('Ocurrió un error en el servidor. Inténtalo nuevamente en unos minutos.\nCódigo: K7F3-9QPX');
    expect(notificar).toHaveBeenCalledWith(error.mensaje);
  });

  it('un 500 muestra un mensaje genérico (nunca el detalle técnico) y notifica', async () => {
    const error = await fallar(500, { detail: 'NullPointerException en ReservaService' });
    expect(error.mensaje).not.toContain('NullPointer');
    expect(notificar).toHaveBeenCalledWith(error.mensaje);
  });

  it('sin conexión (status 0) notifica un mensaje amigable', async () => {
    const promesa = capturar('/api/y');
    ctrl.expectOne('/api/y').error(new ProgressEvent('error'), { status: 0 });
    const error = await promesa;
    expect(error.status).toBe(0);
    expect(error.mensaje).toContain('conectar');
    expect(notificar).toHaveBeenCalled();
  });

  it('un 401 cierra la sesión y lleva al login', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await fallar(401, null, '/api/admin/reservas');
    expect(cerrarSesion).toHaveBeenCalled();
    expect(navigate.mock.calls[0][0]).toEqual(['/admin/login']);
  });

  it('un 401 de un endpoint público no cierra la sesión ni redirige', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    await fallar(401, null, '/api/servicios');
    expect(cerrarSesion).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('con SIN_AVISO_GLOBAL entrega el error pero no muestra el snackbar', async () => {
    const promesa = firstValueFrom(http.get('/api/z', { context: sinAvisoGlobal() })).catch((e: unknown) => e as ApiError);
    ctrl.expectOne('/api/z').flush(null, { status: 503, statusText: 'Error' });
    expect(((await promesa) as ApiError).status).toBe(503);
    expect(notificar).not.toHaveBeenCalled();
  });

  it('un 401 del propio login no redirige (credenciales inválidas)', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    const error = await fallar(401, { detail: 'Correo o contraseña incorrectos.' }, '/api/auth/login');
    expect(cerrarSesion).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(error.mensaje).toBe('Correo o contraseña incorrectos.');
  });
});
