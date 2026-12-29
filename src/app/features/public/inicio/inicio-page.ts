import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { APP_ENV } from '../../../core/config/app-env';
import { NEGOCIO, REGLAS_RESERVA } from '../../../core/config/negocio';
import { Servicio } from '../../../core/models';
import { ServiciosApi } from '../../../core/services/servicios.api';
import { Cargando } from '../../../shared/components/cargando';
import { EstadoVacio } from '../../../shared/components/estado-vacio';
import { ClpPipe } from '../../../shared/pipes/clp.pipe';
import { DuracionPipe } from '../../../shared/pipes/duracion.pipe';
import { ReservaPendienteAviso } from '../reservar/reserva-pendiente-aviso';

@Component({
  selector: 'app-inicio-page',
  imports: [RouterLink, MatButtonModule, MatCardModule, MatIconModule, ClpPipe, DuracionPipe, Cargando, EstadoVacio, ReservaPendienteAviso],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inicio-page.html',
  styleUrl: './inicio-page.scss',
})
export class InicioPage {
  private readonly serviciosApi = inject(ServiciosApi);

  protected readonly mercadoPago = inject(APP_ENV).mercadoPago;
  protected readonly negocio = NEGOCIO;
  protected readonly minutosParaPagar = REGLAS_RESERVA.minutosParaPagar;
  protected readonly servicios = signal<Servicio[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);

  constructor() {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.serviciosApi.listar().subscribe({
      next: (servicios) => {
        this.servicios.set(servicios);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }
}
