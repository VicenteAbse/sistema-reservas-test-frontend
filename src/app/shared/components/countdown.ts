import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Segundos restantes hasta `expiraEn` (nunca negativo). */
export function segundosRestantes(expiraEn: string, ahora: number = Date.now()): number {
  return Math.max(0, Math.ceil((new Date(expiraEn).getTime() - ahora) / 1000));
}

/** 125 → "02:05". */
export function formatearMmSs(segundos: number): string {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Contador regresivo hasta que expire la reserva. Avisa visualmente cuando quedan
 * menos de 2 minutos y emite `expirado` una sola vez al llegar a cero.
 */
@Component({
  selector: 'app-countdown',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="countdown" [class.advertencia]="advertencia()" [class.expirado]="restantes() === 0">
      <mat-icon aria-hidden="true">{{ restantes() === 0 ? 'timer_off' : 'timer' }}</mat-icon>
      @if (restantes() > 0) {
        <span>{{ etiqueta() }}</span>
        <strong class="tiempo" [attr.aria-label]="textoAccesible()">{{ tiempo() }}</strong>
      } @else {
        <span>El tiempo para pagar terminó</span>
      }
    </div>
  `,
  styles: `
    .countdown {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: 999px;
      background: var(--mat-sys-surface-container-high);
      color: var(--mat-sys-on-surface);
      font: var(--mat-sys-body-large);
    }
    .tiempo { font-variant-numeric: tabular-nums; font-size: 1.15em; }
    .advertencia { background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); }
    .expirado { background: var(--mat-sys-surface-container); color: var(--mat-sys-on-surface-variant); }
  `,
})
export class Countdown {
  /** Instante ISO en que vence el plazo. */
  readonly expiraEn = input.required<string>();
  readonly etiqueta = input('Tiempo restante para pagar:');
  /** Segundos bajo los cuales se muestra en modo advertencia. */
  readonly umbralAdvertencia = input(120);
  readonly expirado = output<void>();

  private readonly ahora = signal(Date.now());
  protected readonly restantes = computed(() => segundosRestantes(this.expiraEn(), this.ahora()));
  protected readonly tiempo = computed(() => formatearMmSs(this.restantes()));
  protected readonly advertencia = computed(() => this.restantes() > 0 && this.restantes() <= this.umbralAdvertencia());
  protected readonly textoAccesible = computed(() => {
    const s = this.restantes();
    return `${Math.floor(s / 60)} minutos y ${s % 60} segundos`;
  });

  private notificado = false;

  constructor() {
    const id = setInterval(() => this.ahora.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));

    effect(() => {
      if (this.restantes() === 0 && !this.notificado) {
        this.notificado = true;
        this.expirado.emit();
      }
    });
  }
}
