import { Injectable, signal } from '@angular/core';

export type DialogTone = 'indigo' | 'wax' | 'danger';

export interface ConfirmDialogOptions {
  readonly title: string;
  readonly message?: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly danger?: boolean;
  readonly tone?: DialogTone;
}

export interface PromptDialogOptions {
  readonly title: string;
  readonly label: string;
  readonly message?: string;
  readonly placeholder?: string;
  readonly initialValue?: string;
  readonly multiline?: boolean;
  readonly maxLength?: number;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly tone?: DialogTone;
}

export type ActiveDialog =
  | {
      readonly kind: 'confirm';
      readonly id: number;
      readonly options: ConfirmDialogOptions;
      readonly resolve: (accepted: boolean) => void;
    }
  | {
      readonly kind: 'prompt';
      readonly id: number;
      readonly options: PromptDialogOptions;
      readonly resolve: (value: string | null) => void;
    };

@Injectable({ providedIn: 'root' })
export class DialogService {
  private nextId = 0;
  private readonly queue: ActiveDialog[] = [];
  readonly active = signal<ActiveDialog | null>(null);

  confirm(options: ConfirmDialogOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.enqueue({
        kind: 'confirm',
        id: ++this.nextId,
        options,
        resolve,
      });
    });
  }

  prompt(options: PromptDialogOptions): Promise<string | null> {
    return new Promise<string | null>((resolve) => {
      this.enqueue({
        kind: 'prompt',
        id: ++this.nextId,
        options,
        resolve,
      });
    });
  }

  resolveConfirm(accepted: boolean): void {
    const current = this.active();
    if (!current || current.kind !== 'confirm') return;
    this.advance();
    current.resolve(accepted);
  }

  resolvePrompt(value: string | null): void {
    const current = this.active();
    if (!current || current.kind !== 'prompt') return;
    this.advance();
    current.resolve(value);
  }

  dismissCurrent(): void {
    const current = this.active();
    if (!current) return;
    this.advance();
    if (current.kind === 'confirm') current.resolve(false);
    else current.resolve(null);
  }

  dismissAll(): void {
    const current = this.active();
    const pending = this.queue.splice(0);
    this.active.set(null);
    if (current) {
      if (current.kind === 'confirm') current.resolve(false);
      else current.resolve(null);
    }
    for (const item of pending) {
      if (item.kind === 'confirm') item.resolve(false);
      else item.resolve(null);
    }
  }

  private enqueue(entry: ActiveDialog): void {
    if (!this.active()) {
      this.active.set(entry);
    } else {
      this.queue.push(entry);
    }
  }

  private advance(): void {
    const next = this.queue.shift() ?? null;
    this.active.set(next);
  }
}
