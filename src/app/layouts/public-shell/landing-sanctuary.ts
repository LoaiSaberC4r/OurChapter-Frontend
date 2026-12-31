import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronDown, LucideLockKeyhole } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { LandingArtwork } from './landing-artwork';

@Component({
  selector: 'oc-landing-sanctuary',
  imports: [RouterLink, TranslatePipe, LucideChevronDown, LucideLockKeyhole, LandingArtwork],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sanc-inner">
      <div class="sanc-card">
        <div class="sanc-intro">
          <div class="sanc-crest" aria-hidden="true">
            <oc-landing-artwork kind="guardian-lock" />
          </div>
          <h2 id="sanctuary-heading">{{ 'common.landingSanctuaryTitle' | t }}</h2>
          <p class="sanc-desc">{{ 'common.landingSanctuaryDesc' | t }}</p>

          <details class="sanc-privacy">
            <summary>
              <span class="sanc-summary-label">
                <svg lucideLockKeyhole [size]="18" aria-hidden="true"></svg>
                {{ 'common.privacy' | t }}
              </span>
              <svg lucideChevronDown class="sanc-chevron" [size]="18" aria-hidden="true"></svg>
            </summary>
            <p>{{ 'common.privacyText' | t }}</p>
          </details>
        </div>

        <div class="sanc-pillars">
          <article class="sanc-pillar">
            <h3>{{ 'common.landingPillar1Title' | t }}</h3>
            <p>{{ 'common.landingPillar1Desc' | t }}</p>
          </article>
          <article class="sanc-pillar">
            <h3>{{ 'common.landingPillar2Title' | t }}</h3>
            <p>{{ 'common.landingPillar2Desc' | t }}</p>
          </article>
          <article class="sanc-pillar">
            <h3>{{ 'common.landingPillar3Title' | t }}</h3>
            <p>{{ 'common.landingPillar3Desc' | t }}</p>
          </article>
          <article class="sanc-pillar">
            <h3>{{ 'common.landingPillar4Title' | t }}</h3>
            <p>{{ 'common.landingPillar4Desc' | t }}</p>
          </article>
        </div>
      </div>

      <div class="sanc-bridge">
        <div class="sanc-bridge-glow" aria-hidden="true"></div>
        <div class="sanc-bridge-inner">
          <div class="sanc-closing-book" aria-hidden="true">
            <oc-landing-artwork kind="closed-book" />
          </div>
          <h2>{{ 'common.landingBridgeTitle' | t }}</h2>
          <p class="sanc-bridge-whisper">{{ 'common.landingBridgeWhisper' | t }}</p>
          <div class="sanc-bridge-cta">
            @if (authenticatedRoute(); as destination) {
              <a [routerLink]="destination" class="sanc-btn-primary">
                {{ (isAdminOnly() ? 'auth.continueToAdmin' : 'auth.continueToSpace') | t }}
              </a>
            } @else {
              <a routerLink="/auth/register" class="sanc-btn-primary">
                {{ 'auth.createAccount' | t }}
              </a>
              <a routerLink="/auth/login" class="sanc-btn-ghost">
                {{ 'auth.signIn' | t }}
              </a>
            }
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrl: './landing-sanctuary.scss',
})
export class LandingSanctuarySection {
  readonly authenticatedRoute = input<string | null>(null);
  readonly isAdminOnly = input(false);
}
