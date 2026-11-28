import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { LoginRequest, LoginResponse, UsuarioAdmin } from '../models';
import { AuthApi } from '../services/auth.api';

const CLAVE_SESION = 'estudio-calma.sesion';

interface Sesion {
  token: string;
  expiraEn: string;
  usuario: UsuarioAdmin;
}

/** Sesión del administrador (JWT) basada en signals y persistida en localStorage. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly sesion = signal<Sesion | null>(leerSesion());

  readonly usuario = computed(() => this.sesion()?.usuario ?? null);

  /** Token vigente, o null si no hay sesión o ya expiró. */
  token(): string | null {
    const sesion = this.sesion();
    if (!sesion) return null;
    if (new Date(sesion.expiraEn).getTime() <= Date.now()) {
      this.cerrarSesion();
      return null;
    }
    return sesion.token;
  }

  estaAutenticado(): boolean {
    return this.token() !== null;
  }

  iniciarSesion(credenciales: LoginRequest): Observable<LoginResponse> {
    return this.api.login(credenciales).pipe(
      tap((respuesta) => {
        const sesion: Sesion = { token: respuesta.token, expiraEn: respuesta.expiraEn, usuario: respuesta.usuario };
        this.sesion.set(sesion);
        guardarSesion(sesion);
      }),
    );
  }

  cerrarSesion(): void {
    this.sesion.set(null);
    guardarSesion(null);
  }
}

function leerSesion(): Sesion | null {
  try {
    const raw = localStorage.getItem(CLAVE_SESION);
    return raw ? (JSON.parse(raw) as Sesion) : null;
  } catch {
    return null;
  }
}

function guardarSesion(sesion: Sesion | null): void {
  try {
    if (sesion) localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
    else localStorage.removeItem(CLAVE_SESION);
  } catch {
    // Sin storage disponible: la sesión dura lo que dure la pestaña.
  }
}
