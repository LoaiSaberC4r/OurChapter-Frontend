import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideChevronDown, LucideLockKeyhole } from '@lucide/angular';
import { TranslatePipe } from '@core/i18n/i18n';
import { LivingText } from '@shared/typography/living-text';
import { LandingArtwork } from './landing-artwork';

@Component({
  selector: 'oc-landing-sanctuary',
  imports: [
    RouterLink,
    TranslatePipe,
    LucideChevronDown,
    LucideLockKeyhole,
    LandingArtwork,
    LivingText,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sanc-inner" [class.is-inview]="inView() || reduced()">
      <div class="sanc-card" [style.transform]="cardTransform()">
        <div class="sanc-intro">
          <div class="sanc-crest" aria-hidden="true">
            <oc-landing-artwork kind="guardian-lock" />
          </div>
          <h2 id="sanctuary-heading" class="sanc-reveal sanc-d1">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="curtain"
              [delayMs]="120"
              [durationMs]="1350"
              [text]="'common.landingSanctuaryTitle' | t"
            />
          </h2>
          <p class="sanc-desc sanc-reveal sanc-d2">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="ink"
              [delayMs]="340"
              [durationMs]="1800"
              [text]="'common.landingSanctuaryDesc' | t"
            />
          </p>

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
          <article class="sanc-pillar sanc-wave" style="--w-delay: 40ms">
            <h3>{{ 'common.landingPillar1Title' | t }}</h3>
            <p>{{ 'common.landingPillar1Desc' | t }}</p>
          </article>
          <article class="sanc-pillar sanc-wave" style="--w-delay: 130ms">
            <h3>{{ 'common.landingPillar2Title' | t }}</h3>
            <p>{{ 'common.landingPillar2Desc' | t }}</p>
          </article>
          <article class="sanc-pillar sanc-wave" style="--w-delay: 220ms">
            <h3>{{ 'common.landingPillar3Title' | t }}</h3>
            <p>{{ 'common.landingPillar3Desc' | t }}</p>
          </article>
          <article class="sanc-pillar sanc-wave" style="--w-delay: 310ms">
            <h3>{{ 'common.landingPillar4Title' | t }}</h3>
            <p>{{ 'common.landingPillar4Desc' | t }}</p>
          </article>
        </div>
      </div>

      <div class="sanc-bridge" [style.transform]="bridgeTransform()">
        <div class="sanc-bridge-glow" [style.transform]="glowTransform()" aria-hidden="true"></div>
        <div class="sanc-bridge-inner">
          <div class="sanc-closing-book" [style.transform]="bookTransform()" aria-hidden="true">
            <oc-landing-artwork kind="closed-book" />
          </div>
          <h2 class="sanc-reveal sanc-d2">{{ 'common.landingBridgeTitle' | t }}</h2>
          <oc-living-text
            class="sanc-bridge-whisper"
            [text]="'common.landingBridgeWhisper' | t"
            variant="handwritten"
            reveal="ink"
            [replayKey]="replayKey()"
          />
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
  readonly scrollOffset = input(0);
  readonly inView = input(true);
  readonly replayKey = input(0);
  readonly reduced = input(false);

  protected readonly cardTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * -24).toFixed(1)}px, 0)`;
  });

  protected readonly bridgeTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    const scale = 1 - Math.abs(d) * 0.06;
    return `translate3d(0, ${(d * -36).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  });

  protected readonly bookTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * -22).toFixed(1)}px, 0) rotate(${(d * -6).toFixed(2)}deg)`;
  });

  protected readonly glowTransform = computed(() => {
    if (this.reduced()) return 'none';
    const proximity = Math.max(0, 1 - Math.abs(this.scrollOffset()));
    return `scale(${(0.9 + proximity * 0.32).toFixed(3)})`;
  });
}
