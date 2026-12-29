import { AppEnvironment } from './environment.model';

/** Producción: API real (Spring Boot) servida bajo el mismo dominio en /api. */
export const environment: AppEnvironment = {
  production: true,
  useMocks: false,
  apiUrl: '/api',
  mercadoPago: false,
  demoMode: true,
  mock: { latenciaMinMs: 0, latenciaMaxMs: 0, tasaError: 0 },
};
