import { AppEnvironment } from './environment.model';

/** Desarrollo (ng serve por defecto): todo funciona con mocks, sin backend. */
export const environment: AppEnvironment = {
  production: false,
  useMocks: true,
  apiUrl: 'http://localhost:8080/api',
  mercadoPago: true,
  demoMode: true,
  mock: { latenciaMinMs: 300, latenciaMaxMs: 900, tasaError: 0 },
};
