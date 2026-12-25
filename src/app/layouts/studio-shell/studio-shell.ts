import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  input,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@core/i18n/i18n';
import { Modal } from '@shared/ui/modal';
import { Language } from '../identity';
import type { ShellAccess } from '../access';

@Component({
  selector: 'oc-studio-shell',
  imports: [Modal, NgTemplateOutlet, Language, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (access().kind === 'member') {
      <div class="studio">
        <header class="oc-row oc-between">
          <h1 class="oc-title">{{ 'studio-shell.title' | t }}</h1>
          <ng-container [ngTemplateOutlet]="toolbar() ?? null" /><oc-language />
        </header>
        <div class="body">
          <aside>
            <h2 class="oc-title">{{ 'studio-shell.pages' | t }}</h2>
            <ng-container [ngTemplateOutlet]="rail() ?? null" />
          </aside>
          <main><ng-container [ngTemplateOutlet]="canvas() ?? null" /></main>
          <aside>
            <h2 class="oc-title">{{ 'studio-shell.inspector' | t }}</h2>
            <ng-container [ngTemplateOutlet]="inspector() ?? null" />
          </aside>
        </div>
        <div class="panels oc-row oc-between">
          <button
            type="button"
            class="oc-btn secondary"
            (click)="properties.set(false); sheet.open()"
          >
            {{ 'studio-shell.pages' | t }}
          </button>
          <button
            type="button"
            class="oc-btn secondary"
            (click)="properties.set(true); sheet.open()"
          >
            {{ 'studio-shell.inspector' | t }}
          </button>
        </div>
      </div>
      <oc-modal
        #sheet
        variant="sheet"
        [heading]="(properties() ? 'studio-shell.inspector' : 'studio-shell.pages') | t"
        [closeLabel]="'common.close' | t"
      >
        <ng-container [ngTemplateOutlet]="(properties() ? inspector() : rail()) ?? null" />
      </oc-modal>
    } @else {
      <p role="status">{{ 'common.unavailable' | t }}</p>
    }`,
  styleUrl: './studio-shell.scss',
})
export class StudioShell {
  readonly access = input<ShellAccess>({ kind: 'hidden' });
  protected readonly properties = signal(false);
  protected readonly toolbar = contentChild<TemplateRef<unknown>>('toolbar');
  protected readonly canvas = contentChild<TemplateRef<unknown>>('canvas');
  protected readonly rail = contentChild<TemplateRef<unknown>>('rail');
  protected readonly inspector = contentChild<TemplateRef<unknown>>('inspector');
}
