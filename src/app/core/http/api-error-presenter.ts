import { inject, Injectable } from '@angular/core';
import { NotificationService } from '../notification/notification.service';
import { ApiError } from './api-error';

/**
 * Punto único donde se decide qué errores se muestran globalmente.
 * Lo usan el interceptor HTTP y el backend simulado, para que ambos modos se comporten igual.
 */
@Injectable({ providedIn: 'root' })
export class ApiErrorPresenter {
  private readonly notifications = inject(NotificationService);

  presentar(error: ApiError): void {
    if (error.esGlobal) {
      this.notifications.error(error.mensaje);
    }
  }
}
