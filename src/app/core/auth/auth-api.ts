import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient, type ApiInput } from '@core/http/api-client';
export type Credentials = ApiInput<'POST /api/v1/auth/login'>['body'];
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly api = inject(ApiClient);
  login(body: Credentials) {
    return firstValueFrom(this.api.request('POST /api/v1/auth/login', { body }));
  }
  refresh(refreshToken: string) {
    return firstValueFrom(
      this.api.request('POST /api/v1/auth/refresh', { body: { refreshToken }, timeout: 10000 }),
    );
  }
  logout() {
    return firstValueFrom(this.api.request('POST /api/v1/auth/logout', { timeout: 5000 }));
  }
  profile() {
    return firstValueFrom(this.api.request('GET /api/v1/account'));
  }
  security() {
    return firstValueFrom(this.api.request('GET /api/v1/account/security'));
  }
  locale() {
    return firstValueFrom(this.api.request('GET /api/v1/locale'));
  }
  space() {
    return firstValueFrom(this.api.request('GET /api/v1/space'));
  }
  preferences(body: ApiInput<'PUT /api/v1/account'>['body']) {
    return firstValueFrom(this.api.request('PUT /api/v1/account', { body }));
  }
}
