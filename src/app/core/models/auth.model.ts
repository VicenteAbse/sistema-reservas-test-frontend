export interface LoginRequest {
  email: string;
  password: string;
}

export interface UsuarioAdmin {
  email: string;
  nombre: string;
  rol: 'ADMIN';
}

export interface LoginResponse {
  /** JWT firmado por el backend. */
  token: string;
  tipo: 'Bearer';
  /** Instante de expiración del token. */
  expiraEn: string;
  usuario: UsuarioAdmin;
}
