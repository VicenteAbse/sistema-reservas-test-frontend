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
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  ESTADOS_PAGO,
  ETIQUETA_ESTADO_PAGO,
  ETIQUETA_METODO_PAGO,
  EstadoPago,
  METODOS_PAGO,
  MetodoPago,
  Pago,
  Pagina,
} from '../../../core/models';
import { AdminPagosApi } from '../../../core/services/admin.api';
import { aFechaLocal } from '../../../core/utils/fechas';
import { EstadoBadge } from '../../../shared/components/estado-badge';
import { EstadoVacio } from '../../../shared/components/estado-vacio';
import { ClpPipe } from '../../../shared/pipes/clp.pipe';
import { FechaClPipe } from '../../../shared/pipes/fecha-cl.pipe';

@Component({
  selector: 'app-admin-pagos-page',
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
    MatTooltipModule,
    EstadoBadge,
    EstadoVacio,
    ClpPipe,
    FechaClPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../admin-page.scss',
  template: `
    <div class="encabezado">
      <h1>Pagos</h1>
    </div>

    <form class="filtros" [formGroup]="filtros" (ngSubmit)="buscar()">
      <mat-form-field appearance="outline" class="rango" subscriptSizing="dynamic">
        <mat-label>Fecha del pago</mat-label>
        <mat-date-range-input [rangePicker]="picker">
          <input matStartDate formControlName="desde" placeholder="Desde" />
          <input matEndDate formControlName="hasta" placeholder="Hasta" />
        </mat-date-range-input>
        <mat-datepicker-toggle matIconSuffix [for]="picker" />
        <mat-date-range-picker #picker />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Proveedor</mat-label>
        <mat-select formControlName="metodo">
          <mat-option [value]="null">Todos</mat-option>
          @for (m of metodos; track m) {
            <mat-option [value]="m">{{ etiquetasMetodo[m] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Estado</mat-label>
        <mat-select formControlName="estado">
          <mat-option [value]="null">Todos</mat-option>
          @for (e of estados; track e) {
            <mat-option [value]="e">{{ etiquetasEstado[e] }}</mat-option>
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
        <ng-container matColumnDef="creadoEn">
          <th mat-header-cell *matHeaderCellDef>Fecha</th>
          <td mat-cell *matCellDef="let p">{{ p.creadoEn | fechaCl: 'fechaHora' }}</td>
        </ng-container>
        <ng-container matColumnDef="cliente">
          <th mat-header-cell *matHeaderCellDef>Cliente / reserva</th>
          <td mat-cell *matCellDef="let p">
            {{ p.clienteNombre }}<br />
            <span class="secundario mono">{{ p.reservaId.slice(0, 8).toUpperCase() }}</span>
          </td>
        </ng-container>
        <ng-container matColumnDef="referencia">
          <th mat-header-cell *matHeaderCellDef>Código de pago</th>
          <td mat-cell *matCellDef="let p" class="mono">{{ p.referencia }}</td>
        </ng-container>
        <ng-container matColumnDef="metodo">
          <th mat-header-cell *matHeaderCellDef>Proveedor</th>
          <td mat-cell *matCellDef="let p">{{ etiquetaMetodo(p.metodo) }}</td>
        </ng-container>
        <ng-container matColumnDef="monto">
          <th mat-header-cell *matHeaderCellDef class="numero">Monto</th>
          <td mat-cell *matCellDef="let p" class="numero">{{ p.monto | clp }}</td>
        </ng-container>
        <ng-container matColumnDef="estado">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let p">
            <app-estado-badge tipo="pago" [estado]="p.estado" />
            @if (p.motivo) {
              <div class="secundario motivo">{{ p.motivo }}</div>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="transaccion">
          <th mat-header-cell *matHeaderCellDef>ID transacción</th>
          <td mat-cell *matCellDef="let p">
            @if (p.transaccionId) {
              <span class="mono" [matTooltip]="p.transaccionId">{{ abreviar(p.transaccionId) }}</span>
            } @else {
              <span class="secundario">—</span>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="autorizacion">
          <th mat-header-cell *matHeaderCellDef>Cód. autorización</th>
          <td mat-cell *matCellDef="let p" class="mono">{{ p.codigoAutorizacion ?? '—' }}</td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let row; columns: columnas"></tr>
      </table>
      @if (!cargando() && pagina()?.content?.length === 0) {
        <app-estado-vacio icono="receipt_long" titulo="No hay pagos con estos filtros" />
      }
      <mat-paginator
        [length]="pagina()?.page?.totalElements ?? 0"
        [pageIndex]="pageIndex()"
        [pageSize]="pageSize()"
        [pageSizeOptions]="[10, 20, 50]"
        (page)="cambiarPagina($event)"
        aria-label="Páginas de pagos"
      />
    </div>
  `,
})
export class AdminPagosPage implements OnInit {
  private readonly api = inject(AdminPagosApi);

  protected readonly metodos = METODOS_PAGO;
  protected readonly estados = ESTADOS_PAGO;
  protected readonly etiquetasMetodo = ETIQUETA_METODO_PAGO;
  protected readonly etiquetasEstado = ETIQUETA_ESTADO_PAGO;
  protected readonly columnas = ['creadoEn', 'referencia', 'cliente', 'metodo', 'monto', 'estado', 'transaccion', 'autorizacion'];
  protected readonly pagina = signal<Pagina<Pago> | null>(null);
  protected readonly cargando = signal(false);
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly filtros = inject(NonNullableFormBuilder).group({
    desde: [null as Date | null],
    hasta: [null as Date | null],
    metodo: [null as MetodoPago | null],
    estado: [null as EstadoPago | null],
  });

  ngOnInit(): void {
    this.cargar();
  }

  protected etiquetaMetodo(metodo: MetodoPago): string {
    return ETIQUETA_METODO_PAGO[metodo];
  }

  protected abreviar(id: string): string {
    return id.length > 16 ? `${id.slice(0, 8)}…${id.slice(-6)}` : id;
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
    const { desde, hasta, metodo, estado } = this.filtros.getRawValue();
    this.cargando.set(true);
    this.api
      .listar({
        desde: desde ? aFechaLocal(desde) : null,
        hasta: hasta ? aFechaLocal(hasta) : null,
        metodo,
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
