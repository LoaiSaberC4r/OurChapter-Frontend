import { Injectable, inject, effect, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { I18n, type MessageKey } from './i18n';
@Injectable()
export class LocalizedTitle extends TitleStrategy {
  private readonly key = signal<MessageKey>('common.title');
  private readonly title = inject(Title);
  private readonly i18n = inject(I18n);
  constructor() {
    super();
    effect(() => this.title.setTitle(this.i18n.t(this.key())));
  }
  override updateTitle(snapshot: RouterStateSnapshot) {
    this.key.set((this.buildTitle(snapshot) ?? 'common.title') as MessageKey);
  }
}
