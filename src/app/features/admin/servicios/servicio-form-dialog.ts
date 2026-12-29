import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { aApiError } from '../../../core/http/api-error';
import { aplicarErroresServidor } from '../../../core/http/errores-formulario';
import { Servicio } from '../../../core/models';
import { AdminServiciosApi } from '../../../core/services/admin.api';

/** Crear o editar un servicio. Cierra con el servicio guardado. */
@Component({
  selector: 'app-servicio-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatSlideToggleModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ servicio ? 'Editar servicio' : 'Nuevo servicio' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <mat-dialog-content class="campos">
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <mat-form-field appearance="outline">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" maxlength="80" />
          @if (form.controls.nombre.invalid) {
            <mat-error>{{ form.controls.nombre.getError('servidor') ?? 'Ingresa un nombre de 3 a 80 caracteres.' }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Descripción</mat-label>
          <textarea matInput formControlName="descripcion" rows="3" maxlength="300"></textarea>
          <mat-hint align="end">{{ form.controls.descripcion.value.length }}/300</mat-hint>
          @if (form.controls.descripcion.invalid) {
            <mat-error>{{ form.controls.descripcion.getError('servidor') ?? 'Máximo 300 caracteres.' }}</mat-error>
          }
        </mat-form-field>
        <div class="fila">
          <mat-form-field appearance="outline">
            <mat-label>Duración (min)</mat-label>
            <input matInput type="number" formControlName="duracionMinutos" min="15" max="480" step="15" />
            @if (form.controls.duracionMinutos.invalid) {
              <mat-error>{{ form.controls.duracionMinutos.getError('servidor') ?? 'Entre 15 y 480, múltiplo de 15.' }}</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Precio (CLP)</mat-label>
            <span matTextPrefix>$&nbsp;</span>
            <input matInput type="number" formControlName="precio" min="1000" step="10" />
            @if (form.controls.precio.invalid) {
              <mat-error>{{ form.controls.precio.getError('servidor') ?? 'Mínimo $1.000, sin decimales.' }}</mat-error>
            }
          </mat-form-field>
        </div>
        <mat-slide-toggle formControlName="activo">Visible en el sitio público</mat-slide-toggle>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .campos { display: flex; flex-direction: column; gap: 4px; min-width: min(480px, 80vw); }
    .fila { display: flex; gap: 12px; flex-wrap: wrap; mat-form-field { flex: 1; min-width: 160px; } }
    .error { padding: 10px 12px; border-radius: 8px; background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); white-space: pre-line; }
  `,
})
export class ServicioFormDialog {
  protected readonly servicio = inject<Servicio | null>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ServicioFormDialog, Servicio>);
  private readonly api = inject(AdminServiciosApi);

  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    nombre: [this.servicio?.nombre ?? '', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    descripcion: [this.servicio?.descripcion ?? '', Validators.maxLength(300)],
    duracionMinutos: [
      this.servicio?.duracionMinutos ?? 60,
      [Validators.required, Validators.min(15), Validators.max(480), Validators.pattern(/^\d+$/), multiploDe15],
    ],
    precio: [this.servicio?.precio ?? 25000, [Validators.required, Validators.min(1000), Validators.pattern(/^\d+$/)]],
    activo: [this.servicio?.activo ?? true],
  });

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set(null);
    const valor = this.form.getRawValue();
    const request = { ...valor, nombre: valor.nombre.trim(), descripcion: valor.descripcion.trim() };
    const accion = this.servicio ? this.api.actualizar(this.servicio.id, request) : this.api.crear(request);
    accion.subscribe({
      next: (guardado) => this.ref.close(guardado),
      error: (err: unknown) => {
        const { mensaje, errores } = aApiError(err);
        const generales = aplicarErroresServidor(this.form, errores);
        this.error.set(generales.length > 0 ? generales.join(' ') : mensaje);
        this.guardando.set(false);
      },
    });
  }
}

function multiploDe15(control: { value: number }) {
  return control.value % 15 === 0 ? null : { multiplo: true };
}
