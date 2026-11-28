import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ETIQUETA_ESTADO_PAGO, ETIQUETA_ESTADO_RESERVA, EstadoPago, EstadoReserva } from '../../core/models';

type Tono = 'exito' | 'error' | 'pendiente' | 'neutro';

const TONOS: Record<EstadoReserva | EstadoPago, Tono> = {
  CONFIRMADA: 'exito',
  APROBADO: 'exito',
  PAGO_RECHAZADO: 'error',
  RECHAZADO: 'error',
  PENDIENTE_PAGO: 'pendiente',
  PENDIENTE: 'pendiente',
  EXPIRADA: 'neutro',
  CANCELADA: 'neutro',
  ANULADO: 'neutro',
};

/** Etiqueta de color para estados de reserva o de pago. */
@Component({
  selector: 'app-estado-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="'badge ' + tono()">{{ etiqueta() }}</span>`,
  styles: `
    .badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
    }
    .exito { background: var(--app-color-exito-container); color: var(--app-color-on-exito-container); }
    .error { background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); }
    .pendiente { background: var(--app-color-pendiente-container); color: var(--app-color-on-pendiente-container); }
    .neutro { background: var(--mat-sys-surface-container-highest); color: var(--mat-sys-on-surface-variant); }
  `,
})
export class EstadoBadge {
  readonly estado = input.required<EstadoReserva | EstadoPago>();
  readonly tipo = input<'reserva' | 'pago'>('reserva');

  protected readonly tono = computed(() => TONOS[this.estado()]);
  protected readonly etiqueta = computed(() => {
    const estado = this.estado();
    return this.tipo() === 'pago'
      ? ETIQUETA_ESTADO_PAGO[estado as EstadoPago]
      : ETIQUETA_ESTADO_RESERVA[estado as EstadoReserva];
  });
}
