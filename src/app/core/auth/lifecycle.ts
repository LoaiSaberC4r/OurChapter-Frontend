import { Injectable, signal } from '@angular/core';
@Injectable({ providedIn: 'root' })
export class Lifecycle {
  private readonly generation = signal(0);
  readonly epoch = this.generation.asReadonly();
  private readonly disposers = new Set<() => void>();
  register(teardown: () => void): () => void {
    this.disposers.add(teardown);
    return () => {
      this.disposers.delete(teardown);
    };
  }
  clear(): void {
    this.generation.update((n) => n + 1);
    const pending = [...this.disposers];
    this.disposers.clear();
    for (const release of pending) {
      try {
        release();
      } catch {
        /* One failed disposer must not retain unrelated resources. */
      }
    }
  }
}
