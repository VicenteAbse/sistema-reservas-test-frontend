import { inject, Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { aApiError } from '../http/api-error';

/** Mensajes breves al usuario (snackbar de Angular Material). */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  exito(mensaje: string): void {
    this.abrir(mensaje, 'snack-exito', 4000);
  }

  error(mensaje: string): void {
    // Más tiempo que los demás: puede traer un código que el usuario quiera anotar o capturar.
    this.abrir(mensaje, 'snack-error', 12_000);
  }

  /** Muestra el mensaje de un error de API, salvo los globales (ya notificados por ApiErrorPresenter). */
  errorDe(error: unknown): void {
    const apiError = aApiError(error);
    if (!apiError.esGlobal) this.error(apiError.mensaje);
  }

  info(mensaje: string): void {
    this.abrir(mensaje, 'snack-info', 4000);
  }

  private abrir(mensaje: string, panelClass: string, duration: number): void {
    this.snackBar.open(mensaje, 'Cerrar', { duration, panelClass, politeness: 'assertive' });
  }
}
