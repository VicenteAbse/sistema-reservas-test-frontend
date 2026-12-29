import { AppEnvironment } from './environment.model';

/** Build de producción con mocks, para publicar la demo como sitio estático (ng build -c demo). */
export const environment: AppEnvironment = {
  production: true,
  useMocks: true,
  apiUrl: '/api',
  mercadoPago: true,
  demoMode: true,
  mock: { latenciaMinMs: 300, latenciaMaxMs: 900, tasaError: 0 },
};
