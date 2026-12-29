import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { APP_ENV } from '../../../core/config/app-env';
import { NEGOCIO } from '../../../core/config/negocio';
import { aApiError } from '../../../core/http/api-error';
import { CREDENCIALES_DEMO } from '../../../core/services/mock/mock-state';
import { emailEstricto } from '../../../shared/validators/validadores';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="fondo">
      <form class="tarjeta" [formGroup]="form" (ngSubmit)="ingresar()" novalidate>
        <a routerLink="/" class="marca"><mat-icon aria-hidden="true">spa</mat-icon> {{ negocio }}</a>
        <h1>Administración</h1>

        @if (motivo() === 'sesion-expirada') {
          <p class="aviso" role="status">Tu sesión expiró. Vuelve a ingresar.</p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <mat-form-field appearance="outline">
          <mat-label>Correo</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="username" />
          @if (form.controls.email.hasError('required')) {
            <mat-error>Ingresa tu correo.</mat-error>
          } @else if (form.controls.email.hasError('email')) {
            <mat-error>El correo no es válido.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Contraseña</mat-label>
          <input matInput [type]="verPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
          <button
            mat-icon-button
            matSuffix
            type="button"
            (click)="verPassword.set(!verPassword())"
            [attr.aria-label]="verPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
          >
            <mat-icon>{{ verPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
          @if (form.controls.password.hasError('required')) {
            <mat-error>Ingresa tu contraseña.</mat-error>
          }
        </mat-form-field>

        <button mat-flat-button type="submit" [disabled]="cargando()">
          @if (cargando()) {
            <mat-progress-spinner mode="indeterminate" diameter="18" />
          }
          Ingresar
        </button>

        @if (demo) {
          <div class="demo">
            <p>
              <strong>Credenciales de demostración</strong><br />
              <span class="mono">{{ credenciales.email }}</span> / <span class="mono">{{ credenciales.password }}</span>
            </p>
            <button mat-stroked-button type="button" (click)="usarDemo()">Usar credenciales de demo</button>
          </div>
        }
      </form>
    </main>
  `,
  styles: `
    .fondo {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 16px;
      background: linear-gradient(160deg, var(--mat-sys-secondary-container), var(--mat-sys-surface) 70%);
    }
    .tarjeta {
      width: 100%;
      max-width: 400px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 32px 24px;
      border-radius: 24px;
      background: var(--mat-sys-surface);
      box-shadow: var(--mat-sys-level2);
    }
    .marca { display: inline-flex; gap: 6px; align-items: center; text-decoration: none; color: var(--mat-sys-primary); }
    h1 { margin: 0 0 8px; font: var(--mat-sys-headline-small); font-family: var(--mat-sys-display-medium-font); }
    .error, .aviso { margin: 0 0 8px; padding: 10px 12px; border-radius: 8px; }
    .error { background: var(--mat-sys-error-container); color: var(--mat-sys-on-error-container); white-space: pre-line; }
    .aviso { background: var(--app-color-pendiente-container); color: var(--app-color-on-pendiente-container); }
    mat-progress-spinner { display: inline-block; margin-right: 8px; }
    .demo {
      margin-top: 16px;
      padding: 12px;
      border-radius: 12px;
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
      p { margin: 0 0 8px; }
    }
  `,
})
export class LoginPage {
  readonly returnUrl = input<string | undefined>();
  readonly motivo = input<string | undefined>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly negocio = NEGOCIO.nombre;
  protected readonly demo = inject(APP_ENV).demoMode;
  protected readonly credenciales = CREDENCIALES_DEMO;
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly verPassword = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, emailEstricto]],
    password: ['', Validators.required],
  });

  protected usarDemo(): void {
    this.form.setValue({ ...CREDENCIALES_DEMO });
  }

  protected ingresar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.cargando.set(true);
    this.error.set(null);
    this.auth.iniciarSesion(this.form.getRawValue()).subscribe({
      next: () => {
        const destino = this.returnUrl();
        // Solo rutas internas del panel (evita redirecciones abiertas).
        void this.router.navigateByUrl(destino?.startsWith('/admin') ? destino : '/admin');
      },
      error: (err: unknown) => {
        const e = aApiError(err);
        // Los globales (sin conexión, demasiados intentos) ya se avisaron con un snackbar.
        if (!e.esGlobal) this.error.set(e.status === 401 ? 'Correo o contraseña incorrectos.' : e.mensaje);
        this.cargando.set(false);
      },
    });
  }
}
