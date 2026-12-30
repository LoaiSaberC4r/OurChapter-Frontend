import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import {
  LucideArrowLeft,
  LucideChevronDown,
  LucideLockKeyhole,
  LucideBookOpen,
} from '@lucide/angular';
import { NavigationResolver } from '@core/auth/navigation-resolver';
import { AdminPermissionsService } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';
import { Identity, Language } from '../identity';

@Component({
  selector: 'oc-public-shell',
  imports: [RouterLink, RouterOutlet, Identity, Language, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <a class="oc-skip" href="#main">{{ 'common.skip' | t }}</a>
    <header class="oc-container oc-row oc-between">
      <oc-identity />
      <div class="oc-row">
        @if (authenticatedRoute(); as destination) {
          <a [routerLink]="destination" class="oc-btn secondary">{{
            (isAdminOnly() ? 'auth.continueToAdmin' : 'auth.continueToSpace') | t
          }}</a>
        } @else {
          <a routerLink="/auth/login" class="oc-btn ghost">{{ 'auth.signIn' | t }}</a>
          <a routerLink="/auth/register" class="oc-btn secondary">{{ 'auth.createAccount' | t }}</a>
        }
        <oc-language />
      </div>
    </header>
    <main id="main" tabindex="-1" class="oc-container"><router-outlet /></main>`,
  styles: `
    header {
      padding-block: clamp(0.9rem, 3vw, 2rem);
      border-block-end: 1px solid var(--border);
    }
  `,
})
export class PublicShell {
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly resolver = inject(NavigationResolver);
  protected readonly isAdminOnly = computed(
    () => this.permissions.isAdmin() && this.session.membership().kind === 'unpaired',
  );
  protected readonly authenticatedRoute = computed(() => {
    const member = this.session.membership();
    return 'user' in member ? this.resolver.syncLandingRoute() : null;
  });
}

@Component({
  selector: 'oc-landing',
  imports: [RouterLink, TranslatePipe, LucideChevronDown, LucideLockKeyhole],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <section class="spread" aria-labelledby="headline">
    <div class="story">
      <h1 id="headline">
        {{ 'common.headline' | t }} <span>{{ 'common.headlineEnd' | t }}</span>
      </h1>
      <p>{{ 'common.intro' | t }}</p>
      <div class="oc-row cta-row">
        @if (authenticatedRoute(); as destination) {
          <a [routerLink]="destination" class="oc-btn">{{
            (isAdminOnly() ? 'auth.continueToAdmin' : 'auth.continueToSpace') | t
          }}</a>
        } @else {
          <a routerLink="/auth/register" class="oc-btn">{{ 'auth.createAccount' | t }}</a>
          <a routerLink="/auth/login" class="oc-btn secondary">{{ 'auth.signIn' | t }}</a>
        }
      </div>
      <details>
        <summary>
          <svg lucideLockKeyhole [size]="18" aria-hidden="true"></svg>{{ 'common.privacy' | t
          }}<svg lucideChevronDown [size]="19" aria-hidden="true"></svg>
        </summary>
        <p>{{ 'common.privacyText' | t }}</p>
      </details>
    </div>
    <img
      width="760"
      height="615"
      fetchpriority="high"
      src="assets/book.svg"
      [alt]="'common.bookAlt' | t"
    />
  </section>`,
  styleUrl: './landing.scss',
})
export class LandingPage {
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly resolver = inject(NavigationResolver);
  protected readonly isAdminOnly = computed(
    () => this.permissions.isAdmin() && this.session.membership().kind === 'unpaired',
  );
  protected readonly authenticatedRoute = computed(() => {
    const member = this.session.membership();
    return 'user' in member ? this.resolver.syncLandingRoute() : null;
  });
}

@Component({
  selector: 'oc-unavailable',
  imports: [RouterLink, TranslatePipe, LucideArrowLeft, LucideBookOpen],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="oc-stack">
    <svg lucideBookOpen [size]="44" aria-hidden="true"></svg>
    <h1>{{ 'common.unavailable' | t }}</h1>
    <p>{{ 'common.neutral' | t }}</p>
    <a routerLink="/" class="oc-btn"
      ><svg lucideArrowLeft [size]="18" class="oc-direction" aria-hidden="true"></svg
      >{{ 'common.home' | t }}</a
    >
  </section>`,
  styles: `
    section {
      max-inline-size: 34rem;
      margin: clamp(3rem, 15vh, 9rem) auto;
      text-align: center;
      justify-items: center;
    }
    a {
      margin-block-start: var(--s4);
    }
  `,
})
export class UnavailablePage {}
