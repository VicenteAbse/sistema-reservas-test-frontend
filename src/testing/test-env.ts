import { Provider } from '@angular/core';
import { APP_ENV } from '../app/core/config/app-env';
import { AppEnvironment } from '../environments/environment.model';

export const ENV_TEST: AppEnvironment = {
  production: false,
  useMocks: true,
  apiUrl: 'http://api.test/api',
  mercadoPago: true,
  demoMode: true,
  mock: { latenciaMinMs: 0, latenciaMaxMs: 0, tasaError: 0 },
};

/** Sobrescribe el environment en un TestBed. */
export function provideTestEnv(cambios: Partial<AppEnvironment> = {}): Provider {
  return { provide: APP_ENV, useValue: { ...ENV_TEST, ...cambios } };
}
