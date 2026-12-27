import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { of } from 'rxjs';
import { provideTestEnv } from '../../../testing/test-env';
import { LoginResponse } from '../models';
import { AuthApi } from '../services/auth.api';
import { authGuard, guestGuard, mockOnlyGuard } from './auth.guards';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const API = 'http://api.test/api';

function respuestaLogin(minutos = 60): LoginResponse {
  return {
    token: 'jwt.de.prueba',
    tipo: 'Bearer',
    expiraEn: new Date(Date.now() + minutos * 60_000).toISOString(),
    usuario: { email: 'admin@demo.cl', nombre: 'Admin', rol: 'ADMIN' },
  };
}

describe('Autenticación', () => {
  const login = vi.fn();

  function configurar(env: Parameters<typeof provideTestEnv>[0] = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideTestEnv(env),
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthApi, useValue: { login } },
      ],
    });
  }

  beforeEach(() => {
    localStorage.clear();
    login.mockReset().mockReturnValue(of(respuestaLogin()));
  });

  describe('AuthService', () => {
    it('inicia sesión, expone el usuario y persiste el token', () => {
      configurar();
      const auth = TestBed.inject(AuthService);
      auth.iniciarSesion({ email: 'admin@demo.cl', password: 'x' }).subscribe();
      expect(auth.estaAutenticado()).toBe(true);
      expect(auth.usuario()?.nombre).toBe('Admin');
      expect(localStorage.getItem('estudio-calma.sesion')).toContain('jwt.de.prueba');
    });

    it('un token expirado cuenta como sesión cerrada', () => {
      login.mockReturnValue(of(respuestaLogin(-1)));
      configurar();
      const auth = TestBed.inject(AuthService);
      auth.iniciarSesion({ email: 'a@b.cl', password: 'x' }).subscribe();
      expect(auth.token()).toBeNull();
      expect(auth.usuario()).toBeNull();
    });

    it('cerrar sesión limpia el storage', () => {
      configurar();
      const auth = TestBed.inject(AuthService);
      auth.iniciarSesion({ email: 'a@b.cl', password: 'x' }).subscribe();
      auth.cerrarSesion();
      expect(auth.estaAutenticado()).toBe(false);
      expect(localStorage.getItem('estudio-calma.sesion')).toBeNull();
    });
  });

  describe('authInterceptor', () => {
    it('agrega el Bearer token solo a los endpoints del panel', () => {
      configurar();
      TestBed.inject(AuthService).iniciarSesion({ email: 'a@b.cl', password: 'x' }).subscribe();
      const http = TestBed.inject(HttpClient);
      const ctrl = TestBed.inject(HttpTestingController);

      http.get(`${API}/admin/reservas`).subscribe();
      http.get(`${API}/servicios`).subscribe();
      http.get('https://otro-dominio.cl/datos').subscribe();

      expect(ctrl.expectOne(`${API}/admin/reservas`).request.headers.get('Authorization')).toBe('Bearer jwt.de.prueba');
      expect(ctrl.expectOne(`${API}/servicios`).request.headers.has('Authorization')).toBe(false);
      expect(ctrl.expectOne('https://otro-dominio.cl/datos').request.headers.has('Authorization')).toBe(false);
      ctrl.verify();
    });

    it('sin sesión no agrega cabecera', () => {
      configurar();
      TestBed.inject(HttpClient).get(`${API}/admin/pagos`).subscribe();
      const req = TestBed.inject(HttpTestingController).expectOne(`${API}/admin/pagos`);
      expect(req.request.headers.has('Authorization')).toBe(false);
    });
  });

  describe('guards', () => {
    const route = {} as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    it('authGuard deja pasar con sesión', () => {
      configurar();
      TestBed.inject(AuthService).iniciarSesion({ email: 'a@b.cl', password: 'x' }).subscribe();
      expect(TestBed.runInInjectionContext(() => authGuard({}, [], {} as never))).toBe(true);
    });

    it('authGuard sin sesión redirige al login con returnUrl', () => {
      configurar();
      const router = TestBed.inject(Router);
      vi.spyOn(router, 'currentNavigation').mockReturnValue({ extractedUrl: router.parseUrl('/admin/pagos') } as never);
      const resultado = TestBed.runInInjectionContext(() => authGuard({}, [], {} as never)) as UrlTree;
      expect(resultado.toString()).toBe('/admin/login?returnUrl=%2Fadmin%2Fpagos');
    });

    it('guestGuard manda al panel a quien ya inició sesión', () => {
      configurar();
      expect(TestBed.runInInjectionContext(() => guestGuard(route, state))).toBe(true);
      TestBed.inject(AuthService).iniciarSesion({ email: 'a@b.cl', password: 'x' }).subscribe();
      expect((TestBed.runInInjectionContext(() => guestGuard(route, state)) as UrlTree).toString()).toBe('/admin');
    });

    it('mockOnlyGuard permite la pasarela simulada solo en modo mock', () => {
      configurar({ useMocks: true });
      expect(TestBed.runInInjectionContext(() => mockOnlyGuard(route, state))).toBe(true);
    });

    it('mockOnlyGuard redirige al inicio con la API real', () => {
      configurar({ useMocks: false });
      expect((TestBed.runInInjectionContext(() => mockOnlyGuard(route, state)) as UrlTree).toString()).toBe('/');
    });
  });
});
