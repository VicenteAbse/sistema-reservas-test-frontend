import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { Router } from '@angular/router';
import { switchMap, tap } from 'rxjs';
import { APP_ENV } from '../../../../core/config/app-env';
import { REGLAS_RESERVA } from '../../../../core/config/negocio';
import { aApiError, ErrorCampo } from '../../../../core/http/api-error';
import { ETIQUETA_METODO_PAGO, MetodoPago, Reserva } from '../../../../core/models';
import { NotificationService } from '../../../../core/notification/notification.service';
import { PasarelaRedirectService } from '../../../../core/payment/pasarela-redirect.service';
import { PagosApi } from '../../../../core/services/pagos.api';
import { ReservasApi } from '../../../../core/services/reservas.api';
import { ClpPipe } from '../../../../shared/pipes/clp.pipe';
import { DuracionPipe } from '../../../../shared/pipes/duracion.pipe';
import { FechaClPipe } from '../../../../shared/pipes/fecha-cl.pipe';
import { EstadoNavegacionResultado } from '../../pago-resultado/vista-resultado';
import { ReservaFlowStore } from '../reserva-flow.store';

interface OpcionPago {
  metodo: MetodoPago;
  descripcion: string;
  icono: string;
  disponible: boolean;
}

/** Paso 3: resumen, elección de pasarela y confirmación (crea la reserva y redirige a pagar). */
@Component({
  selector: 'app-paso-resumen',
  imports: [
    FormsModule,
    MatRadioModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    ClpPipe,
    DuracionPipe,
    FechaClPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let servicio = store.servicio();
    @let horario = store.horario();
    @let cliente = store.cliente();
    @if (servicio && horario && cliente) {
      <div class="layout">
        <section class="resumen" aria-labelledby="titulo-resumen">
          <h3 id="titulo-resumen">Tu reserva</h3>
          <dl>
            <dt>Servicio</dt>
            <dd>{{ servicio.nombre }} <small>({{ servicio.duracionMinutos | duracion }})</small></dd>
            <dt>Fecha</dt>
            <dd class="capital">{{ horario.inicio | fechaCl: 'fechaLarga' }}</dd>
            <dt>Hora</dt>
            <dd>{{ horario.inicio | fechaCl: 'hora' }} – {{ horario.fin | fechaCl: 'hora' }}</dd>
            <dt>A nombre de</dt>
            <dd>{{ cliente.nombre }}<br /><small>{{ cliente.email }} · {{ cliente.telefono }}</small></dd>
          </dl>
          <div class="total">
            <span>Total a pagar</span>
            <strong>{{ servicio.precio | clp }}</strong>
          </div>
        </section>

        <section aria-labelledby="titulo-pago">
          <h3 id="titulo-pago">Medio de pago</h3>
          <mat-radio-group
            class="opciones"
            aria-labelledby="titulo-pago"
            [ngModel]="store.metodo()"
            (ngModelChange)="store.seleccionarMetodo($event)"
          >
            @for (opcion of opciones; track opcion.metodo) {
              <label class="opcion" [class.activa]="store.metodo() === opcion.metodo" [class.inactiva]="!opcion.disponible">
                <mat-radio-button [value]="opcion.metodo" [disabled]="!opcion.disponible" />
                <mat-icon aria-hidden="true">{{ opcion.icono }}</mat-icon>
                <span>
                  <strong>{{ etiquetas[opcion.metodo] }}</strong>
                  <small>{{ opcion.disponible ? opcion.descripcion : 'Próximamente' }}</small>
                </span>
              </label>
            }
          </mat-radio-group>

          <mat-checkbox [(ngModel)]="aceptaCondiciones">
            Entiendo que la hora queda reservada por {{ minutosParaPagar }} minutos y se confirma al completar el pago.
          </mat-checkbox>

          <div class="acciones">
            <button mat-button type="button" (click)="volver.emit()" [disabled]="procesando()">
              <mat-icon>arrow_back</mat-icon> Volver
            </button>
            <button mat-flat-button type="button" (click)="confirmar()" [disabled]="!puedeConfirmar()">
              @if (procesando()) {
                <mat-progress-spinner mode="indeterminate" diameter="18" />
                Redirigiendo…
              } @else {
                <ng-container><mat-icon>lock</mat-icon> Pagar {{ servicio.precio | clp }}</ng-container>
              }
            </button>
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
    h3 { font: var(--mat-sys-title-medium); margin: 0 0 12px; }
    .resumen { padding: 20px; border-radius: 16px; background: var(--mat-sys-surface-container-low); }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; margin: 0; }
    dt { color: var(--mat-sys-on-surface-variant); }
    dd { margin: 0; }
    .capital::first-letter { text-transform: uppercase; }
    small { color: var(--mat-sys-on-surface-variant); }
    .total {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid var(--mat-sys-outline-variant);
      strong { font: var(--mat-sys-headline-small); color: var(--mat-sys-primary); }
    }
    .opciones { display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; }
    .opcion {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
      cursor: pointer;
      span { display: flex; flex-direction: column; }
      &.activa { border-color: var(--mat-sys-primary); background: var(--mat-sys-primary-container); }
      &.inactiva { cursor: default; opacity: 0.6; }
    }
    .acciones { display: flex; justify-content: space-between; margin-top: 24px; gap: 8px; }
    mat-progress-spinner { display: inline-block; margin-right: 8px; vertical-align: middle; }
    @media (max-width: 760px) { .layout { grid-template-columns: 1fr; gap: 24px; } }
  `,
})
export class PasoResumen {
  readonly volver = output<void>();
  /** El horario se ocupó mientras el cliente completaba el formulario. */
  readonly horarioNoDisponible = output<void>();
  /** El backend rechazó datos del cliente (campos `cliente.*`). */
  readonly datosInvalidos = output<ErrorCampo[]>();

  protected readonly store = inject(ReservaFlowStore);
  private readonly reservasApi = inject(ReservasApi);
  private readonly pagosApi = inject(PagosApi);
  private readonly pasarela = inject(PasarelaRedirectService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly etiquetas = ETIQUETA_METODO_PAGO;
  protected readonly minutosParaPagar = REGLAS_RESERVA.minutosParaPagar;
  protected readonly opciones: OpcionPago[] = [
    { metodo: 'WEBPAY', descripcion: 'Tarjetas de crédito, débito y prepago', icono: 'credit_card', disponible: true },
    {
      metodo: 'MERCADO_PAGO',
      descripcion: 'Tarjetas, saldo en cuenta y más',
      icono: 'account_balance_wallet',
      disponible: inject(APP_ENV).mercadoPago,
    },
  ];

  protected readonly aceptaCondiciones = signal(false);
  protected readonly procesando = signal(false);
  protected readonly puedeConfirmar = computed(
    () => this.store.listoParaPagar() && this.aceptaCondiciones() && !this.procesando(),
  );

  protected confirmar(): void {
    const servicio = this.store.servicio();
    const horario = this.store.horario();
    const cliente = this.store.cliente();
    const metodo = this.store.metodo();
    if (!servicio || !horario || !cliente || !metodo) return;

    this.procesando.set(true);
    let reserva: Reserva | null = null;

    this.reservasApi
      .crear({ servicioId: servicio.id, inicio: horario.inicio, cliente })
      .pipe(
        tap((creada) => {
          reserva = creada;
          this.store.registrarReserva(creada.id);
        }),
        switchMap((creada) => this.pagosApi.iniciarPago(creada.id, metodo)),
        // Dentro del pipe para que un fallo al redirigir llegue al manejo de errores de abajo.
        tap((respuesta) => this.pasarela.redirigir(respuesta)),
      )
      .subscribe({
        error: (err: unknown) => {
          this.procesando.set(false);
          const error = aApiError(err);
          if (reserva) {
            // La reserva existe pero la pasarela falló: en la página de resultado puede reintentar.
            const state: EstadoNavegacionResultado = { pagoSinCompletar: true };
            this.notifications.errorDe(error);
            void this.router.navigate(['/pago/resultado', (reserva as Reserva).id], { state });
            return;
          }
          const erroresCliente = error.errores.filter((e) => e.campo.startsWith('cliente.'));
          if (erroresCliente.length > 0) {
            this.notifications.error(error.mensaje);
            this.datosInvalidos.emit(erroresCliente);
            return;
          }
          if (error.codigo === 'HORARIO_NO_DISPONIBLE') {
            this.notifications.error(error.mensaje);
            this.horarioNoDisponible.emit();
          } else {
            this.notifications.errorDe(error);
          }
        },
      });
  }
}
