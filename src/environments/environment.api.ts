import { AppEnvironment } from './environment.model';

/** Desarrollo contra el backend Spring Boot local (ng serve -c api). */
export const environment: AppEnvironment = {
  production: false,
  useMocks: false,
  apiUrl: 'http://localhost:8080/api',
  mercadoPago: false,
  demoMode: true,
  mock: { latenciaMinMs: 0, latenciaMaxMs: 0, tasaError: 0 },
};
