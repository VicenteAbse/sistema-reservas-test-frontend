import { Observable } from 'rxjs';
import { LoginRequest, LoginResponse } from '../models';

export abstract class AuthApi {
  /** POST /auth/login */
  abstract login(request: LoginRequest): Observable<LoginResponse>;
}
