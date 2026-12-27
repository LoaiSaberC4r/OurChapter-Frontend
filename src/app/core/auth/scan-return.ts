import { Injectable } from '@angular/core';
@Injectable({ providedIn: 'root' })
export class ScanReturn {
  private reference?: { id: string; until: number };
  valid(id: string) {
    return /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id);
  }
  save(id: string) {
    if (!this.valid(id)) return false;
    this.reference = { id, until: Date.now() + 300000 };
    return true;
  }
  take() {
    const current = this.reference;
    this.reference = undefined;
    return current && current.until > Date.now() && this.valid(current.id) ? current.id : null;
  }
}
