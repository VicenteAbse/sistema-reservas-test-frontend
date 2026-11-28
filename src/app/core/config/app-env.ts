import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AppEnvironment } from '../../../environments/environment.model';

/**
 * Environment inyectable. Se usa en lugar de importar `environment` directamente
 * para que los tests puedan sobrescribirlo (ej. `useMocks: true/false`).
 */
export const APP_ENV = new InjectionToken<AppEnvironment>('APP_ENV', {
  providedIn: 'root',
  factory: () => environment,
});
