import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ESTADOS_RESERVA, ETIQUETA_ESTADO_RESERVA, EstadoReserva, Pagina, Reserva } from '../../../core/models';
import { AdminReservasApi } from '../../../core/services/admin.api';
import { aFechaLocal } from '../../../core/utils/fechas';
import { EstadoBadge } from '../../../shared/components/estado-badge';
import { EstadoVacio } from '../../../shared/components/estado-vacio';
import { ClpPipe } from '../../../shared/pipes/clp.pipe';
import { FechaClPipe } from '../../../shared/pipes/fecha-cl.pipe';

@Component({
  selector: 'app-admin-reservas-page',
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    EstadoBadge,
    EstadoVacio,
    ClpPipe,
    FechaClPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../admin-page.scss',
  template: `
    <div class="encabezado">
      <h1>Reservas</h1>
    </div>

    <form class="filtros" [formGroup]="filtros" (ngSubmit)="buscar()">
      <mat-form-field appearance="outline" class="rango" subscriptSizing="dynamic">
        <mat-label>Fecha de la cita</mat-label>
        <mat-date-range-input [rangePicker]="picker">
          <input matStartDate formControlName="desde" placeholder="Desde" />
          <input matEndDate formControlName="hasta" placeholder="Hasta" />
        </mat-date-range-input>
        <mat-datepicker-toggle matIconSuffix [for]="picker" />
        <mat-date-range-picker #picker />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Estado</mat-label>
        <mat-select formControlName="estado">
          <mat-option [value]="null">Todos</mat-option>
          @for (estado of estados; track estado) {
            <mat-option [value]="estado">{{ etiquetas[estado] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <button mat-flat-button type="submit"><mat-icon>filter_alt</mat-icon> Filtrar</button>
      <button mat-button type="button" (click)="limpiar()">Limpiar</button>
    </form>

    <div class="tabla-contenedor carga-tabla">
      @if (cargando()) {
        <mat-progress-bar mode="indeterminate" />
      }
      <table mat-table [dataSource]="pagina()?.content ?? []">
        <ng-container matColumnDef="inicio">
          <th mat-header-cell *matHeaderCellDef>Cita</th>
          <td mat-cell *matCellDef="let r">
            {{ r.inicio | fechaCl: 'fechaCorta' }}<br />
            <span class="secundario">{{ r.inicio | fechaCl: 'hora' }} – {{ r.fin | fechaCl: 'hora' }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="servicio">
          <th mat-header-cell *matHeaderCellDef>Servicio</th>
          <td mat-cell *matCellDef="let r">{{ r.servicio.nombre }}</td>
        </ng-container>
        <ng-container matColumnDef="cliente">
          <th mat-header-cell *matHeaderCellDef>Cliente</th>
          <td mat-cell *matCellDef="let r">
            {{ r.cliente.nombre }}<br />
            <span class="secundario">{{ r.cliente.email }} · {{ r.cliente.telefono }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="monto">
          <th mat-header-cell *matHeaderCellDef class="numero">Monto</th>
          <td mat-cell *matCellDef="let r" class="numero">{{ r.monto | clp }}</td>
        </ng-container>
        <ng-container matColumnDef="estado">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let r"><app-estado-badge [estado]="r.estado" /></td>
        </ng-container>
        <ng-container matColumnDef="creadaEn">
          <th mat-header-cell *matHeaderCellDef>Creada</th>
          <td mat-cell *matCellDef="let r" class="secundario">{{ r.creadaEn | fechaCl: 'fechaHora' }}</td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let row; columns: columnas"></tr>
      </table>
      @if (!cargando() && pagina()?.content?.length === 0) {
        <app-estado-vacio icono="event_busy" titulo="No hay reservas con estos filtros" />
      }
      <mat-paginator
        [length]="pagina()?.page?.totalElements ?? 0"
        [pageIndex]="pageIndex()"
        [pageSize]="pageSize()"
        [pageSizeOptions]="[10, 20, 50]"
        (page)="cambiarPagina($event)"
        aria-label="Páginas de reservas"
      />
    </div>
  `,
})
export class AdminReservasPage implements OnInit {
  private readonly api = inject(AdminReservasApi);

  protected readonly estados = ESTADOS_RESERVA;
  protected readonly etiquetas = ETIQUETA_ESTADO_RESERVA;
  protected readonly columnas = ['inicio', 'servicio', 'cliente', 'monto', 'estado', 'creadaEn'];
  protected readonly pagina = signal<Pagina<Reserva> | null>(null);
  protected readonly cargando = signal(false);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly filtros = inject(NonNullableFormBuilder).group({
    desde: [null as Date | null],
    hasta: [null as Date | null],
    estado: [null as EstadoReserva | null],
  });

  ngOnInit(): void {
    this.cargar();
  }

  protected buscar(): void {
    this.pageIndex.set(0);
    this.cargar();
  }

  protected limpiar(): void {
    this.filtros.reset();
    this.buscar();
  }

  protected cambiarPagina(evento: PageEvent): void {
    this.pageIndex.set(evento.pageIndex);
    this.pageSize.set(evento.pageSize);
    this.cargar();
  }

  private cargar(): void {
    const { desde, hasta, estado } = this.filtros.getRawValue();
    this.cargando.set(true);
    this.api
      .listar({
        desde: desde ? aFechaLocal(desde) : null,
        hasta: hasta ? aFechaLocal(hasta) : null,
        estado,
        page: this.pageIndex(),
        size: this.pageSize(),
      })
      .subscribe({
        next: (pagina) => {
          this.pagina.set(pagina);
          this.cargando.set(false);
        },
        error: () => this.cargando.set(false),
      });
  }
}
