import { inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

/** The most toasts in the stack. A new one over this number removes the oldest. */
export const MAX_TOASTS = 3;

/** How long a toast stays before it closes by itself. */
export const TOAST_DURATION_MS = 5000;

/** The kind of a toast. A success toast has a check icon and the success colors. */
export type ToastKind = 'info' | 'success';

/** A message that the stack shows. */
export interface ToastMessage {
  id: number;
  text: string;
  kind: ToastKind;
}

/**
 * The open messages. Each one closes by itself after a few seconds, or when the reader closes it.
 * While the reader points at the stack, no message closes by itself. The ToastStack component shows them.
 */
@Injectable({ providedIn: 'root' })
export class Toast {
  private readonly transloco = inject(TranslocoService);
  private readonly list = signal<ToastMessage[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private nextId = 1;
  private held = false;

  /** The open messages, the oldest first. */
  readonly messages = this.list.asReadonly();

  /** Adds the message of a translation key in front of the others. A message over the limit removes the oldest. */
  show(messageKey: string, kind: ToastKind = 'info'): void {
    const message = { id: this.nextId++, text: this.transloco.translate(messageKey), kind };
    this.list.update((open) => [...open, message].slice(-MAX_TOASTS));
    this.clearTimersOfClosed();
    if (!this.held) {
      this.arm(message.id);
    }
  }

  /** Closes a message. An unknown id changes nothing. */
  dismiss(id: number): void {
    this.list.update((open) => open.filter((message) => message.id !== id));
    this.clearTimersOfClosed();
    if (this.list().length === 0) {
      this.held = false;
    }
  }

  /** Stops every message from closing by itself. Call it when the reader points at the stack. */
  hold(): void {
    this.held = true;
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
  }

  /** Starts the time of every message again. Call it when the reader leaves the stack. */
  release(): void {
    this.held = false;
    this.list().forEach((message) => this.arm(message.id));
  }

  private arm(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.set(
      id,
      setTimeout(() => this.dismiss(id), TOAST_DURATION_MS),
    );
  }

  private clearTimersOfClosed(): void {
    const open = new Set(this.list().map((message) => message.id));
    for (const [id, timer] of this.timers) {
      if (!open.has(id)) {
        clearTimeout(timer);
        this.timers.delete(id);
      }
    }
  }
}
