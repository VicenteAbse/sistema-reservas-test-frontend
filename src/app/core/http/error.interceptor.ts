import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { APP_ENV } from '../config/app-env';
import { ApiError } from './api-error';
import { ApiErrorPresenter } from './api-error-presenter';
import { esEndpointAdmin, SIN_AVISO_GLOBAL } from './contexto-peticion';

/**
 * Manejo centralizado de errores HTTP:
 * - Convierte HttpErrorResponse (ProblemDetail) en ApiError con un mensaje amigable.
 * - Muestra un snackbar para errores globales (sin conexión, 5xx, 403, 429), salvo que la petición
 *   lleve `SIN_AVISO_GLOBAL` (la pantalla lo muestra a su manera).
 * - Ante un 401 de un endpoint admin, cierra la sesión y lleva al login. Un 401 público nunca redirige.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const presenter = inject(ApiErrorPresenter);
  const auth = inject(AuthService);
  const router = inject(Router);
  const { apiUrl } = inject(APP_ENV);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      const apiError = ApiError.desdeHttp(error);

      if (error.status === 401 && esEndpointAdmin(req.url, apiUrl)) {
        auth.cerrarSesion();
        void router.navigate(['/admin/login'], {
          queryParams: { returnUrl: router.url, motivo: 'sesion-expirada' },
        });
      }

      if (!req.context.get(SIN_AVISO_GLOBAL)) {
        presenter.presentar(apiError);
      }
      return throwError(() => apiError);
    }),
  );
};
