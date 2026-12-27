import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { aApiError } from '../../../core/http/api-error';
import { ESTADOS_RESERVA_PAGABLES, EstadoReservaResponse } from '../../../core/models';
import { ReservasApi } from '../../../core/services/reservas.api';
import { Countdown } from '../../../shared/components/countdown';
import { FechaClPipe } from '../../../shared/pipes/fecha-cl.pipe';
import { EstadoNavegacionResultado } from '../pago-resultado/vista-resultado';
import { ReservaFlowStore } from './reserva-flow.store';

/**
 * Aviso "tienes una reserva por pagar". Cubre a quien salió a la pasarela y volvió atrás sin pagar:
 * su hora sigue retenida y, sin este aviso, no tendría cómo retomar el pago.
 */
@Component({
  selector: 'app-reserva-pendiente-aviso',
  imports: [RouterLink, MatButtonModule, MatIconModule, Countdown, FechaClPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (reserva(); as r) {
      <aside class="aviso" role="status">
        <mat-icon aria-hidden="true">event_note</mat-icon>
        <div class="texto">
          <strong>Tienes una reserva por pagar</strong>
          <span>{{ r.servicioNombre }} · {{ r.inicio | fechaCl: 'diaMes' }}, {{ r.inicio | fechaCl: 'hora' }} h</span>
        </div>
        <app-countdown etiqueta="Te quedan:" [expiraEn]="r.expiraEn" (expirado)="descartar(r.reservaId)" />
        <a mat-flat-button [routerLink]="['/pago/resultado', r.reservaId]" [state]="estadoNavegacion">Continuar el pago</a>
      </aside>
    }
  `,
  styles: `
    .aviso {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 16px;
      margin: 16px 0;
      padding: 12px 16px;
      border-radius: 16px;
      background: var(--app-color-pendiente-container);
      color: var(--app-color-on-pendiente-container);
    }
    mat-icon { flex-shrink: 0; }
    .texto { display: flex; flex-direction: column; flex: 1; min-width: 180px; }
  `,
})
export class ReservaPendienteAviso {
  private readonly store = inject(ReservaFlowStore);
  private readonly reservasApi = inject(ReservasApi);

  protected readonly reserva = signal<EstadoReservaResponse | null>(null);
  protected estadoNavegacion: EstadoNavegacionResultado = {};

  constructor() {
    const pendiente = this.store.reservaPendiente();
    if (!pendiente) return;
    // Si nunca llegó a ver el resultado, volvió de la pasarela sin terminar el pago.
    this.estadoNavegacion = { pagoSinCompletar: !pendiente.resultadoVisto };

    this.reservasApi
      .consultarEstado(pendiente.id)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe({
        next: (estado) => {
          if (ESTADOS_RESERVA_PAGABLES.includes(estado.estado)) this.reserva.set(estado);
          else this.store.olvidarReserva(pendiente.id);
        },
        // Es un aviso secundario: si la consulta falla no se muestra (y con 404 se olvida la reserva).
        error: (err: unknown) => {
          if (aApiError(err).status === 404) this.store.olvidarReserva(pendiente.id);
        },
      });
  }

  protected descartar(id: string): void {
    this.reserva.set(null);
    this.store.olvidarReserva(id);
  }
}
