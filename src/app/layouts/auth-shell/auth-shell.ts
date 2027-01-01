import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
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

@Component({
  selector: 'oc-auth-layout',
  imports: [RouterOutlet, TranslatePipe, Identity, Language],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="atelier-stage">
      <div class="atelier-motes" aria-hidden="true">
        <span class="mote mote-1"></span>
        <span class="mote mote-2 warm"></span>
        <span class="mote mote-3"></span>
        <span class="mote mote-4 warm"></span>
        <span class="mote mote-5"></span>
        <span class="mote mote-6"></span>
      </div>
      <a class="oc-skip" href="#main">{{ 'common.skip' | t }}</a>
      <header class="atelier-header">
        <div class="oc-container oc-row oc-between atelier-header-inner">
          <oc-identity />
          <oc-language />
        </div>
      </header>
      <main id="main" tabindex="-1" class="oc-container atelier-main">
        <router-outlet />
      </main>
    </div>
  `,
  styleUrl: './auth-shell.scss',
})
export class AuthLayout {}
