import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Observable } from 'rxjs';
import { aApiError } from '../../../core/http/api-error';
import { aplicarErroresServidor } from '../../../core/http/errores-formulario';
import { BloqueHorario } from '../../../core/models';
import { AdminHorariosApi } from '../../../core/services/admin.api';
import { aFechaLocal, deFechaLocal } from '../../../core/utils/fechas';

export interface BloqueFormData {
  modo: 'dia' | 'lote';
  /** Fecha sugerida ("yyyy-MM-dd"). */
  fecha: string;
}

const DIAS = [
  { valor: 1, corto: 'Lun' },
  { valor: 2, corto: 'Mar' },
  { valor: 3, corto: 'Mié' },
  { valor: 4, corto: 'Jue' },
  { valor: 5, corto: 'Vie' },
  { valor: 6, corto: 'Sáb' },
  { valor: 7, corto: 'Dom' },
];

function horasValidas(group: AbstractControl): ValidationErrors | null {
  const { horaInicio, horaFin } = group.value as { horaInicio: string; horaFin: string };
  return horaInicio && horaFin && horaInicio >= horaFin ? { rangoHoras: true } : null;
}

/** Crear un bloque para un día, o el mismo bloque para varios días de un rango (lote). */
@Component({
  selector: 'app-bloque-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, MatCheckboxModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.modo === 'dia' ? 'Agregar bloque' : 'Crear bloques en lote' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content class="campos">
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        @if (data.modo === 'dia') {
          <mat-form-field appearance="outline">
            <mat-label>Fecha</mat-label>
            <input matInput [matDatepicker]="pickerDia" formControlName="desde" />
            <mat-datepicker-toggle matIconSuffix [for]="pickerDia" />
            <mat-datepicker #pickerDia />
            <mat-error>{{ form.controls.desde.getError('servidor') ?? 'Ingresa una fecha válida.' }}</mat-error>
          </mat-form-field>
        } @else {
          <mat-form-field appearance="outline">
            <mat-label>Rango de fechas</mat-label>
            <mat-date-range-input [rangePicker]="pickerRango">
              <input matStartDate formControlName="desde" placeholder="Desde" />
              <input matEndDate formControlName="hasta" placeholder="Hasta" />
            </mat-date-range-input>
            <mat-datepicker-toggle matIconSuffix [for]="pickerRango" />
            <mat-date-range-picker #pickerRango />
            <mat-error>
              {{ form.controls.desde.getError('servidor') ?? form.controls.hasta.getError('servidor') ?? 'Ingresa un rango válido.' }}
            </mat-error>
          </mat-form-field>
          <fieldset>
            <legend>Días de la semana</legend>
            @for (dia of dias; track dia.valor) {
              <mat-checkbox [checked]="diasElegidos().includes(dia.valor)" (change)="alternarDia(dia.valor, $event.checked)">
                {{ dia.corto }}
              </mat-checkbox>
            }
            <p class="nota">Los feriados se omiten.</p>
          </fieldset>
        }
        <div class="fila">
          <mat-form-field appearance="outline">
            <mat-label>Desde</mat-label>
            <input matInput type="time" formControlName="horaInicio" step="900" />
            <mat-error>{{ form.controls.horaInicio.getError('servidor') ?? 'Ingresa una hora.' }}</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Hasta</mat-label>
            <input matInput type="time" formControlName="horaFin" step="900" />
            <mat-error>{{ form.controls.horaFin.getError('servidor') ?? 'Ingresa una hora.' }}</mat-error>
          </mat-form-field>
        </div>
        @if (form.hasError('rangoHoras')) {
          <p class="error-campo">La hora de inicio debe ser anterior a la de término.</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Crear</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .campos { display: flex; flex-direction: column; gap: 4px; min-width: min(420px, 80vw); }
    .fila { display: flex; gap: 12px; mat-form-field { flex: 1; } }
    fieldset { border: 1px solid var(--mat-sys-outline-variant); border-radius: 8px; margin: 0 0 16px; padding: 8px; }
    .nota { margin: 0 4px; font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant); }
    legend { padding: 0 4px; color: var(--mat-sys-on-surface-variant); }
    .error { padding: 10px 12px; border-radius: 8px; background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); white-space: pre-line; }
    .error-campo { margin: -8px 0 0; color: var(--mat-sys-error); font: var(--mat-sys-body-small); }
  `,
})
export class BloqueFormDialog {
  protected readonly data = inject<BloqueFormData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<BloqueFormDialog, BloqueHorario[]>);
  private readonly api = inject(AdminHorariosApi);

  protected readonly dias = DIAS;
  protected readonly diasElegidos = signal<number[]>([1, 2, 3, 4, 5]);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      desde: [deFechaLocal(this.data.fecha) as Date | null, Validators.required],
      hasta: [null as Date | null, this.data.modo === 'lote' ? Validators.required : []],
      horaInicio: ['10:00', Validators.required],
      horaFin: ['14:00', Validators.required],
    },
    { validators: horasValidas },
  );

  protected alternarDia(dia: number, elegido: boolean): void {
    this.diasElegidos.update((d) => (elegido ? [...d, dia].sort() : d.filter((x) => x !== dia)));
  }

  protected guardar(): void {
    if (this.form.invalid || (this.data.modo === 'lote' && this.diasElegidos().length === 0)) {
      this.form.markAllAsTouched();
      if (this.data.modo === 'lote' && this.diasElegidos().length === 0) this.error.set('Elige al menos un día.');
      return;
    }
    const { desde, hasta, horaInicio, horaFin } = this.form.getRawValue();
    const fecha = aFechaLocal(desde!);
    let accion: Observable<BloqueHorario | BloqueHorario[]>;
    if (this.data.modo === 'dia') {
      accion = this.api.crear({ fecha, horaInicio, horaFin });
    } else {
      accion = this.api.crearLote({ desde: fecha, hasta: aFechaLocal(hasta!), diasSemana: this.diasElegidos(), horaInicio, horaFin });
    }
    this.guardando.set(true);
    this.error.set(null);
    accion.subscribe({
      next: (resultado) => this.ref.close(Array.isArray(resultado) ? resultado : [resultado]),
      error: (err: unknown) => {
        const { mensaje, errores } = aApiError(err);
        // En el modo "día" la API llama `fecha` a lo que el formulario guarda en `desde`.
        const generales = aplicarErroresServidor(this.form, errores, (campo) => (campo === 'fecha' ? 'desde' : campo));
        this.error.set(generales.length > 0 ? generales.join(' ') : mensaje);
        this.guardando.set(false);
      },
    });
  }
}
