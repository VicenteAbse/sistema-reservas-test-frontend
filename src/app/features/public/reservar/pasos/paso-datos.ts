import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, OnInit, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ErrorCampo } from '../../../../core/http/api-error';
import { aplicarErroresServidor } from '../../../../core/http/errores-formulario';
import { emailEstricto, nombreCompleto, normalizarTelefonoCl, telefonoChileno } from '../../../../shared/validators/validadores';
import { ReservaFlowStore } from '../reserva-flow.store';

/** Paso 2: datos de contacto del cliente. */
@Component({
  selector: 'app-paso-datos',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
      <mat-form-field appearance="outline">
        <mat-label>Nombre y apellido</mat-label>
        <input matInput formControlName="nombre" autocomplete="name" maxlength="80" />
        @if (form.controls.nombre.getError('servidor'); as mensaje) {
          <mat-error>{{ mensaje }}</mat-error>
        } @else if (form.controls.nombre.hasError('required')) {
          <mat-error>Ingresa tu nombre.</mat-error>
        } @else if (form.controls.nombre.hasError('nombreCompleto')) {
          <mat-error>Ingresa nombre y apellido, solo con letras.</mat-error>
        } @else if (form.controls.nombre.hasError('minlength')) {
          <mat-error>El nombre es demasiado corto.</mat-error>
        }
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Correo electrónico</mat-label>
        <input matInput type="email" formControlName="email" autocomplete="email" maxlength="120" />
        <mat-hint>Te enviaremos la confirmación a este correo.</mat-hint>
        @if (form.controls.email.getError('servidor'); as mensaje) {
          <mat-error>{{ mensaje }}</mat-error>
        } @else if (form.controls.email.hasError('required')) {
          <mat-error>Ingresa tu correo.</mat-error>
        } @else if (form.controls.email.hasError('email')) {
          <mat-error>El correo no es válido (ej. nombre&#64;correo.cl).</mat-error>
        }
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Teléfono</mat-label>
        <span matTextPrefix>+56&nbsp;</span>
        <input matInput type="tel" formControlName="telefono" autocomplete="tel-national" placeholder="9 1234 5678" maxlength="16" />
        @if (form.controls.telefono.getError('servidor'); as mensaje) {
          <mat-error>{{ mensaje }}</mat-error>
        } @else if (form.controls.telefono.hasError('required')) {
          <mat-error>Ingresa tu teléfono.</mat-error>
        } @else if (form.controls.telefono.hasError('telefono')) {
          <mat-error>Ingresa un teléfono chileno de 9 dígitos (ej. 9 1234 5678).</mat-error>
        }
      </mat-form-field>

      <div class="acciones">
        <button mat-button type="button" (click)="volver.emit()">
          <mat-icon>arrow_back</mat-icon> Volver
        </button>
        <button mat-flat-button type="submit">
          Continuar <mat-icon iconPositionEnd>arrow_forward</mat-icon>
        </button>
      </div>
    </form>
  `,
  styles: `
    form { display: flex; flex-direction: column; gap: 8px; max-width: 480px; }
    .acciones { display: flex; justify-content: space-between; margin-top: 16px; }
  `,
})
export class PasoDatos implements OnInit {
  readonly continuar = output<void>();
  readonly volver = output<void>();

  private readonly store = inject(ReservaFlowStore);
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly form = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, Validators.minLength(5), nombreCompleto]],
    email: ['', [Validators.required, emailEstricto]],
    telefono: ['', [Validators.required, telefonoChileno]],
  });

  ngOnInit(): void {
    const cliente = this.store.cliente();
    if (cliente) {
      this.form.setValue({
        nombre: cliente.nombre,
        email: cliente.email,
        telefono: formatearTelefonoLocal(cliente.telefono),
      });
    }
  }

  /** Marca los campos que rechazó el backend (`cliente.email` → control `email`). */
  mostrarErrores(errores: ErrorCampo[]): void {
    aplicarErroresServidor(this.form, errores, (campo) => campo.replace(/^cliente\./, ''));
    this.cdr.markForCheck();
  }

  protected enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { nombre, email, telefono } = this.form.getRawValue();
    this.store.guardarCliente({
      nombre: nombre.trim().replace(/\s+/g, ' '),
      email: email.trim().toLowerCase(),
      telefono: normalizarTelefonoCl(telefono)!,
    });
    this.continuar.emit();
  }
}

/** "+56912345678" → "9 1234 5678" (para mostrar en el input con prefijo +56). */
function formatearTelefonoLocal(e164: string): string {
  const d = e164.replace(/^\+56/, '');
  return d.length === 9 ? `${d[0]} ${d.slice(1, 5)} ${d.slice(5)}` : d;
}
