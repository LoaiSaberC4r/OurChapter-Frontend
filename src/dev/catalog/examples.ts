import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@core/i18n/i18n';
import { AuthShell } from '@layouts/auth-shell/auth-shell';
import { WorkspaceShell } from '@layouts/workspace-shell/workspace-shell';
import { AdminShell } from '@layouts/admin-shell/admin-shell';
import { StudioShell } from '@layouts/studio-shell/studio-shell';
import { ReaderShell } from '@layouts/reader-shell/reader-shell';
import type { ShellAccess } from '@layouts/access';
import { Inspector, Layers, Toolbar } from '@shared/ui/studio';
import { PhotoCard } from '@shared/ui/cards';
import { Fixtures } from './fixtures';
import { Gallery } from './gallery';
import { TransferSamples } from './transfers';
import { JobTable } from './job-table';
import { SampleForm } from './sample-form';

@Component({
  selector: 'oc-examples',
  providers: [Fixtures],
  imports: [
    TranslatePipe,
    RouterLink,
    AuthShell,
    WorkspaceShell,
    AdminShell,
    StudioShell,
    ReaderShell,
    PhotoCard,
    SampleForm,
    Gallery,
    TransferSamples,
    JobTable,
    Inspector,
    Layers,
    Toolbar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './examples.html',
  styles: `
    .example {
      padding: 0.65rem var(--gutter);
      border-block-end: 1px solid var(--border);
      background: var(--surface);
      font-size: 0.8125rem;
    }
    .example p {
      flex: 1;
      min-width: min(100%, 14rem);
    }
    .example a,
    .example button {
      font-size: 0.875rem;
    }
    .book {
      max-inline-size: 17rem;
    }
    .sheet {
      place-self: center;
      display: grid;
      gap: 1rem;
      background: var(--surface);
      padding: 1rem;
      box-shadow: var(--shadow);
      max-width: 100%;
    }
    figure img {
      width: 100%;
    }
    figure {
      margin-block: var(--s4);
    }
    .rail {
      display: grid;
      gap: var(--s2);
    }
    .rail button {
      height: auto;
    }
  `,
})
export class Examples {
  protected readonly fixture = inject(Fixtures);
  protected readonly route = inject(ActivatedRoute).snapshot.routeConfig?.path;
  protected readonly restricted = signal(false);
  protected readonly access = computed<ShellAccess>(() =>
    this.restricted()
      ? { kind: 'hidden' }
      : this.route === 'admin'
        ? this.fixture.admin
        : this.fixture.membership(),
  );
  protected readonly page = signal(0);
  protected readonly active = computed(() => this.fixture.cards()[this.page()]);
  protected readonly failed = signal(false);
  protected readonly zoom = signal(90);
  protected readonly order = signal(['photo', 'text']);
  protected readonly items = computed(() =>
    this.order().map((value) => ({ value, label: this.fixture.language.t(`ui-catalog.${value}`) })),
  );
  protected readonly fields = computed(() => [
    {
      key: 'zoom',
      label: this.fixture.language.t('ui-catalog.zoom'),
      unit: this.fixture.language.t('ui-catalog.unit'),
      min: 25,
      max: 100,
      step: 5,
      value: this.zoom(),
    },
  ]);
  protected readonly orientation = signal('landscape');
  protected turn(step: number) {
    this.page.update((p) => Math.max(0, Math.min(p + step, this.fixture.cards().length - 1)));
  }
}
