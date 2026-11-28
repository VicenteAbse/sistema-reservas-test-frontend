import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { aApiError } from '../../../core/http/api-error';
import { ETIQUETA_METODO_PAGO, MetodoPago } from '../../../core/models';
import {
  MockPasarelaService,
  ResultadoSimulado,
  TransaccionSimulada,
} from '../../../core/services/mock/mock-pasarela.service';
import { Cargando } from '../../../shared/components/cargando';
import { Countdown } from '../../../shared/components/countdown';
import { EstadoVacio } from '../../../shared/components/estado-vacio';
import { ClpPipe } from '../../../shared/pipes/clp.pipe';
import { FechaClPipe } from '../../../shared/pipes/fecha-cl.pipe';
import { NEGOCIO } from '../../../core/config/negocio';

/**
 * Pasarela de pago FALSA (solo modo mock). Reemplaza a Webpay / Mercado Pago para poder
 * recorrer todos los resultados sin backend: aprobar, rechazar, dejar pendiente o anular.
 * Recibe `token_ws` (como Webpay, vía FORM_POST) o `pagoId` (como el init_point de Mercado Pago).
 */
@Component({
  selector: 'app-pago-simulado-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, Cargando, Countdown, EstadoVacio, ClpPipe, FechaClPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="contenedor pagina">
      @if (cargando()) {
        <app-cargando mensaje="Conectando con la pasarela…" />
      } @else if (error()) {
        <app-estado-vacio icono="error" titulo="No encontramos la transacción" [detalle]="error()!">
          <a mat-flat-button routerLink="/">Volver al inicio</a>
        </app-estado-vacio>
      } @else if (transaccion(); as tx) {
        <article class="pasarela" [class.mp]="tx.metodo === 'MERCADO_PAGO'">
          <header>
            <mat-icon aria-hidden="true">{{ tx.metodo === 'WEBPAY' ? 'credit_card' : 'account_balance_wallet' }}</mat-icon>
            <div>
              <p class="tag">Pasarela de prueba</p>
              <h1>{{ etiquetas[tx.metodo] }} <small>(simulada)</small></h1>
            </div>
          </header>

          <dl>
            <dt>Comercio</dt>
            <dd>{{ comercio }}</dd>
            <dt>Detalle</dt>
            <dd>{{ tx.servicioNombre }} · {{ tx.inicio | fechaCl: 'fechaHora' }}</dd>
            <dt>Monto</dt>
            <dd class="monto">{{ tx.monto | clp }}</dd>
          </dl>

          @if (tx.pendiente) {
            <app-countdown [expiraEn]="tx.expiraEn" (expirado)="expirado.set(true)" />

            <p class="explicacion">
              En los ambientes sandbox reales aquí ingresarías una tarjeta de prueba. En esta demo eliges directamente
              qué responde el emisor:
            </p>

            <div class="botones">
              <button mat-flat-button type="button" class="aprobar" [disabled]="procesando() !== null || expirado()" (click)="resolver('APROBAR')">
                @if (procesando() === 'APROBAR') { <mat-progress-spinner diameter="18" mode="indeterminate" /> }
                <mat-icon>check_circle</mat-icon> Aprobar pago
              </button>
              <button mat-flat-button type="button" class="rechazar" [disabled]="procesando() !== null || expirado()" (click)="resolver('RECHAZAR')">
                @if (procesando() === 'RECHAZAR') { <mat-progress-spinner diameter="18" mode="indeterminate" /> }
                <mat-icon>cancel</mat-icon> Rechazar pago
              </button>
              <button mat-stroked-button type="button" [disabled]="procesando() !== null || expirado()" (click)="resolver('PENDIENTE')">
                @if (procesando() === 'PENDIENTE') { <mat-progress-spinner diameter="18" mode="indeterminate" /> }
                <mat-icon>hourglass_top</mat-icon> Dejar pendiente
              </button>
            </div>
            <p class="nota">"Dejar pendiente" simula un pago en revisión que se aprueba solo unos segundos después.</p>

            <button mat-button type="button" class="anular" [disabled]="procesando() !== null" (click)="resolver('ANULAR')">
              Anular y volver al comercio
            </button>
          } @else {
            <p class="explicacion">Esta transacción ya fue procesada.</p>
            <a mat-flat-button [routerLink]="['/pago/resultado', tx.reservaId]">Ver el resultado</a>
          }
        </article>
      }
    </div>
  `,
  styles: `
    .pagina { display: flex; justify-content: center; padding-top: 32px; }
    .pasarela {
      width: 100%;
      max-width: 520px;
      padding: 24px;
      border-radius: 20px;
      border: 2px dashed var(--mat-sys-outline);
      background: var(--mat-sys-surface-container-lowest);
      --acento: #6b1f7c;
      &.mp { --acento: #0a6fb8; }
    }
    header { display: flex; gap: 12px; align-items: center; color: var(--acento); }
    header mat-icon { width: 40px; height: 40px; font-size: 40px; }
    .tag { margin: 0; font: var(--mat-sys-label-medium); text-transform: uppercase; letter-spacing: 0.08em; }
    h1 { margin: 0; font: var(--mat-sys-headline-small); }
    h1 small { font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface-variant); }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 16px; margin: 20px 0; }
    dt { color: var(--mat-sys-on-surface-variant); }
    dd { margin: 0; }
    .monto { font: var(--mat-sys-title-large); }
    .explicacion { color: var(--mat-sys-on-surface-variant); }
    .botones { display: flex; flex-wrap: wrap; gap: 8px; }
    .aprobar { --mat-button-filled-container-color: var(--app-color-exito); }
    .rechazar { --mat-button-filled-container-color: var(--mat-sys-error); }
    mat-progress-spinner { display: inline-block; margin-right: 6px; }
    .nota { font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
    .anular { margin-top: 8px; }
  `,
})
export class PagoSimuladoPage implements OnInit {
  /** Query params (withComponentInputBinding). */
  readonly token_ws = input<string | undefined>();
  readonly pagoId = input<string | undefined>();
  readonly metodo = input<MetodoPago | undefined>();

  private readonly pasarela = inject(MockPasarelaService);
  private readonly router = inject(Router);

  protected readonly etiquetas = ETIQUETA_METODO_PAGO;
  protected readonly comercio = NEGOCIO.nombre;
  protected readonly transaccion = signal<TransaccionSimulada | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly procesando = signal<ResultadoSimulado | null>(null);
  protected readonly expirado = signal(false);

  ngOnInit(): void {
    const token = this.token_ws();
    const pagoId = Number(this.pagoId());
    if (!token && !pagoId) {
      this.error.set('Faltan los datos de la transacción.');
      this.cargando.set(false);
      return;
    }
    this.pasarela.obtener({ token, pagoId }).subscribe({
      next: (tx) => {
        this.transaccion.set(tx);
        this.cargando.set(false);
      },
      error: (err: unknown) => {
        this.error.set(aApiError(err).mensaje);
        this.cargando.set(false);
      },
    });
  }

  protected resolver(resultado: ResultadoSimulado): void {
    const tx = this.transaccion();
    if (!tx) return;
    this.procesando.set(resultado);
    this.pasarela.resolver(tx.pagoId, resultado).subscribe({
      // replaceUrl: igual que el retorno real, "atrás" no vuelve a la pasarela.
      next: (reservaId) => void this.router.navigate(['/pago/resultado', reservaId], { replaceUrl: true }),
      error: () => this.procesando.set(null),
    });
  }
}
