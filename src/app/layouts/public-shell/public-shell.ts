import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { LucideArrowLeft, LucideBookOpen } from '@lucide/angular';
import { filter, map } from 'rxjs';
import { NavigationResolver } from '@core/auth/navigation-resolver';
import { AdminPermissionsService } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { TranslatePipe } from '@core/i18n/i18n';
import { Language } from '../identity';
import { LandingArtwork } from './landing-artwork';
export { LandingPage } from './landing.page';

@Component({
  selector: 'oc-public-shell',
  imports: [RouterLink, RouterOutlet, Language, TranslatePipe, LandingArtwork],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'oc-public-stage' },
  template: `
    <a class="oc-skip" href="#main">{{ 'common.skip' | t }}</a>
    <header class="pub-header">
      <div class="pub-header-inner">
        <a routerLink="/" class="pub-brand" dir="ltr">
          <oc-landing-artwork kind="brand-mark" />
          <span>{{ 'common.title' | t }}</span>
        </a>

        @if (isHome()) {
          <nav class="pub-nav" [attr.aria-label]="'common.landingNavLabel' | t">
            <a href="#timeline-section">{{ 'common.landingNavTimeline' | t }}</a>
            <a href="#book-section">{{ 'common.landingNavBook' | t }}</a>
            <a href="#capsule-section">{{ 'common.landingNavCapsule' | t }}</a>
            <a href="#sanctuary-section">{{ 'common.landingNavPrivacy' | t }}</a>
          </nav>
        }

        <div class="pub-actions">
          @if (authenticatedRoute(); as destination) {
            <a [routerLink]="destination" class="pub-btn-primary">
              {{ (isAdminOnly() ? 'auth.continueToAdmin' : 'auth.continueToSpace') | t }}
            </a>
          } @else {
            <a routerLink="/auth/login" class="pub-btn-ghost">{{ 'auth.signIn' | t }}</a>
            <a routerLink="/auth/register" class="pub-btn-primary pub-hide-xs">
              {{ 'auth.createAccount' | t }}
            </a>
          }
          <oc-language />
        </div>
      </div>
    </header>
    <main id="main" tabindex="-1" class="pub-main"><router-outlet /></main>
  `,
  styleUrl: './public-shell.scss',
})
export class PublicShell {
  private readonly router = inject(Router);
  private readonly session = inject(SessionCoordinator);
  private readonly permissions = inject(AdminPermissionsService);
  private readonly resolver = inject(NavigationResolver);

  private readonly currentPath = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects.split(/[?#]/)[0]),
    ),
    { initialValue: this.router.url.split(/[?#]/)[0] },
  );

  protected readonly isHome = computed(() => {
    const url = this.currentPath();
    return url === '' || url === '/';
  });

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
  template: `
    <section class="unav-wrap" aria-labelledby="unav-title">
      <div class="unav-card">
        <div class="unav-icon" aria-hidden="true">
          <svg lucideBookOpen [size]="38"></svg>
        </div>
        <h1 id="unav-title">{{ 'common.unavailable' | t }}</h1>
        <p>{{ 'common.neutral' | t }}</p>
        <a routerLink="/" class="unav-home">
          <svg lucideArrowLeft [size]="18" class="oc-direction" aria-hidden="true"></svg>
          {{ 'common.home' | t }}
        </a>
      </div>
    </section>
  `,
  styles: `
    .unav-wrap {
      min-block-size: calc(100svh - 6rem);
      display: grid;
      place-items: center;
      padding: clamp(2rem, 8vh, 5rem) var(--gutter);
    }
    .unav-card {
      inline-size: min(32rem, 100%);
      padding: clamp(2rem, 5vw, 3rem);
      border-radius: 1.5rem;
      background: linear-gradient(155deg, rgb(41 36 73 / 92%) 0%, rgb(20 17 41 / 96%) 100%);
      border: 1px solid rgb(224 231 255 / 22%);
      box-shadow: 0 24px 52px rgb(5 4 15 / 62%);
      display: grid;
      justify-items: center;
      text-align: center;
      gap: 1rem;
      color: #f8f7ff;
    }
    .unav-icon {
      inline-size: 4rem;
      block-size: 4rem;
      border-radius: 1.15rem;
      background: rgb(129 140 248 / 18%);
      border: 1px solid rgb(165 180 252 / 34%);
      color: #e0e7ff;
      display: grid;
      place-items: center;
    }
    h1 {
      margin: 0;
      font-family: var(--editorial);
      font-size: clamp(1.65rem, 3vw, 2.15rem);
      color: #ffffff;
    }
    p {
      margin: 0;
      color: #d5d2ee;
      line-height: 1.85;
    }
    .unav-home {
      margin-block-start: 0.5rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      min-block-size: 2.85rem;
      padding: 0.65rem 1.4rem;
      border-radius: 0.8rem;
      background: linear-gradient(135deg, #4338ca 0%, #7c3aed 100%);
      color: #ffffff;
      font-weight: 700;
      text-decoration: none;
      box-shadow: 0 12px 26px rgb(67 56 202 / 44%);
    }
    .unav-home:focus-visible {
      outline: 2px solid #a5b4fc;
      outline-offset: 3px;
    }
  `,
})
export class UnavailablePage {}
