import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  contentChild,
  input,
  output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@core/i18n/i18n';
import { Reader } from '@shared/ui/reader';
import { Language } from '../identity';
import type { ShellAccess } from '../access';

@Component({
  selector: 'oc-reader-shell',
  imports: [Reader, NgTemplateOutlet, Language, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (access().kind === 'member') {
      <header class="oc-row oc-between oc-container">
        <h1 class="oc-title">{{ 'reader-shell.title' | t }}</h1>
        <oc-language />
      </header>
      <main>
        <oc-reader
          [label]="'reader-shell.controls' | t"
          [progress]="progress()"
          [secondPage]="!!second()"
          [previousLabel]="'common.previous' | t"
          [nextLabel]="'common.next' | t"
          [fullscreenLabel]="'reader-shell.full' | t"
          [exitLabel]="'reader-shell.exit' | t"
          [hasPrevious]="hasPrevious()"
          [hasNext]="hasNext()"
          (page)="page.emit($event)"
          (denied)="denied.emit()"
        >
          <ng-container firstPage [ngTemplateOutlet]="first() ?? null" />
          <ng-container secondPage [ngTemplateOutlet]="second() ?? null" />
          <ng-container [ngTemplateOutlet]="controls() ?? null" />
        </oc-reader>
      </main>
    } @else {
      <p role="status">{{ 'common.unavailable' | t }}</p>
    }`,
  styles: `
    header {
      padding-block: var(--s4);
    }
  `,
})
export class ReaderShell {
  readonly access = input<ShellAccess>({ kind: 'hidden' });
  readonly hasPrevious = input(false);
  readonly hasNext = input(false);
  readonly progress = input.required<string>();
  readonly page = output<-1 | 1>();
  readonly denied = output<void>();
  protected readonly first = contentChild<TemplateRef<unknown>>('first');
  protected readonly second = contentChild<TemplateRef<unknown>>('second');
  protected readonly controls = contentChild<TemplateRef<unknown>>('controls');
}
