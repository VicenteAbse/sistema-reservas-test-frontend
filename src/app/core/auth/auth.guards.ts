import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { APP_ENV } from '../config/app-env';
import { AuthService } from './auth.service';

/** Protege /admin: sin sesión vigente redirige al login, conservando la URL pedida. */
export const authGuard: CanMatchFn = () => {
  if (inject(AuthService).estaAutenticado()) {
    return true;
  }
  const router = inject(Router);
  // En canMatch los segmentos son relativos a la ruta hija; la URL completa está en la navegación en curso.
  const returnUrl = router.currentNavigation()?.extractedUrl.toString() ?? '/admin';
  return router.createUrlTree(['/admin/login'], { queryParams: { returnUrl } });
};

/** Evita mostrar el login a quien ya inició sesión. */
export const guestGuard: CanActivateFn = () =>
  inject(AuthService).estaAutenticado() ? inject(Router).createUrlTree(['/admin']) : true;

/** La pasarela simulada solo existe en modo mock. */
export const mockOnlyGuard: CanActivateFn = () =>
  inject(APP_ENV).useMocks ? true : inject(Router).createUrlTree(['/']);
