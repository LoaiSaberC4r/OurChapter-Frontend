import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@core/i18n/i18n';
import { Identity, Language } from '../identity';

@Component({
  selector: 'oc-auth-shell',
  imports: [TranslatePipe, Identity, Language],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header class="oc-container oc-row oc-between"><oc-identity /><oc-language /></header>
    <main class="oc-container">
      <section class="oc-stack oc-panel">
        <h1>{{ 'auth-shell.title' | t }}</h1>
        <p>{{ 'auth-shell.explanation' | t }}</p>
        <ng-content />
      </section>
    </main>`,
  styles: `
    header {
      padding-block: var(--s6);
    }
    main {
      padding-block: clamp(1rem, 6svh, 5rem);
    }
    section {
      max-width: 30rem;
      margin-inline: auto;
      padding: clamp(1.2rem, 4vw, 3rem);
    }
    p {
      color: var(--muted);
    }
  `,
})
export class AuthShell {}
