import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../http/api-config';

const SESSION_URL = `${API_BASE}/session`;

interface SessionInfo {
  required: boolean;
  siteKey: string;
  scriptUrl: string;
  active: boolean;
}

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      appearance: 'interaction-only';
      callback: (token: string) => void;
      'error-callback': () => void;
    },
  ): string;
  remove(widgetId: string): void;
}

interface TurnstileWindow {
  turnstile?: TurnstileApi;
}

/**
 * Opens the session that the stories API needs. The API says whether it needs one.
 * When it does, the Cloudflare Turnstile widget runs, and the token that it gives opens a session cookie.
 */
@Injectable({ providedIn: 'root' })
export class HumanCheck {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private ready: Promise<void> | undefined;
  private opening = false;
  private script: Promise<TurnstileApi> | undefined;

  /** Resolves when the browser has a session or needs none. The answer is kept, so later calls do not ask again. A failure is not kept. */
  ensure(): Promise<void> {
    this.ready ??= this.start(false);
    return this.ready;
  }

  /** Opens a new session, because the API refused the old one. Calls that run together share one check. */
  renew(): Promise<void> {
    if (!this.opening) {
      this.ready = this.start(true);
    }
    return this.ready!;
  }

  private async start(force: boolean): Promise<void> {
    this.opening = true;
    try {
      await this.open(force);
    } catch (error) {
      this.ready = undefined;
      throw error;
    } finally {
      this.opening = false;
    }
  }

  private async open(force: boolean): Promise<void> {
    const info = await firstValueFrom(this.http.get<SessionInfo>(SESSION_URL));
    if (!info.required || (info.active && !force)) {
      return;
    }
    const token = await this.challenge(info.siteKey, info.scriptUrl);
    await firstValueFrom(this.http.post<void>(SESSION_URL, { challengeToken: token }));
  }

  private async challenge(siteKey: string, scriptUrl: string): Promise<string> {
    const turnstile = await this.loadScript(scriptUrl);
    const container = this.document.createElement('div');
    container.className = 'human-check';
    this.document.body.appendChild(container);
    let widgetId = '';
    try {
      return await new Promise<string>((resolve, reject) => {
        widgetId = turnstile.render(container, {
          sitekey: siteKey,
          appearance: 'interaction-only',
          callback: resolve,
          'error-callback': () => reject(new Error('The human check failed.')),
        });
      });
    } finally {
      turnstile.remove(widgetId);
      container.remove();
    }
  }

  private loadScript(scriptUrl: string): Promise<TurnstileApi> {
    const existing = (this.document.defaultView as TurnstileWindow | null)?.turnstile;
    if (existing !== undefined) {
      return Promise.resolve(existing);
    }
    this.script ??= new Promise<TurnstileApi>((resolve, reject) => {
      const element = this.document.createElement('script');
      element.src = scriptUrl;
      element.async = true;
      element.onload = () => {
        const loaded = (this.document.defaultView as TurnstileWindow | null)?.turnstile;
        if (loaded === undefined) {
          this.script = undefined;
          element.remove();
          reject(new Error('The human check script did not start.'));
          return;
        }
        resolve(loaded);
      };
      element.onerror = () => {
        this.script = undefined;
        element.remove();
        reject(new Error('The human check script did not load.'));
      };
      this.document.head.appendChild(element);
    });
    return this.script;
  }
}
