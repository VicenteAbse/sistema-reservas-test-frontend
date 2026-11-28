import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ApiError } from './api-error';
import { ApiErrorPresenter } from './api-error-presenter';

/**
 * Manejo centralizado de errores HTTP:
 * - Convierte HttpErrorResponse (ProblemDetail) en ApiError con un mensaje amigable.
 * - Muestra un snackbar para errores globales (sin conexión, 5xx, 403, 429).
 * - Ante un 401 de un endpoint admin, cierra la sesión y lleva al login.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const presenter = inject(ApiErrorPresenter);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }
      const apiError = ApiError.desdeHttp(error);

      if (error.status === 401 && !req.url.endsWith('/auth/login')) {
        auth.cerrarSesion();
        void router.navigate(['/admin/login'], {
          queryParams: { returnUrl: router.url, motivo: 'sesion-expirada' },
        });
      }

      presenter.presentar(apiError);
      return throwError(() => apiError);
    }),
  );
};
