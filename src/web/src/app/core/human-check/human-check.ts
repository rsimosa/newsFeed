import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../http/api-config';

const SESSION_URL = `${API_BASE}/session`;

/**
 * Asks the API for the session state before the first call to the stories API.
 */
@Injectable({ providedIn: 'root' })
export class HumanCheck {
  private readonly http = inject(HttpClient);
  private ready: Promise<void> | undefined;

  /** Resolves when the API has answered the session call. The answer is kept, so later calls do not ask again. A failure is not kept. */
  ensure(): Promise<void> {
    this.ready ??= this.start();
    return this.ready;
  }

  private async start(): Promise<void> {
    try {
      await firstValueFrom(this.http.get(SESSION_URL));
    } catch (error) {
      this.ready = undefined;
      throw error;
    }
  }
}
