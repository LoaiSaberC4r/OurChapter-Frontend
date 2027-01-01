import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@core/i18n/i18n';
import { LivingText } from '@shared/typography/living-text';
import type { MirrorMilestone } from './onboarding-mirror-page';

@Component({
  selector: 'oc-onboarding-bound-cover',
  imports: [TranslatePipe, LivingText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--book-accent]': 'accentColor()',
  },
  template: `
    <div class="bound-cover" aria-hidden="true">
      <div class="bound-spine"></div>
      <div class="bound-ribbon"></div>

      <div class="bound-top">
        <span class="bound-kicker">{{ 'onboarding.boundCoverKicker' | t }}</span>
        <span class="bound-badge">{{ 'onboarding.boundCoverBadge' | t }}</span>
      </div>

      @if (photoPreview()) {
        <div class="bound-photo">
          <img [src]="photoPreview()" alt="" />
        </div>
      }

      <div class="bound-scrim">
        <p class="bound-title">
          <bdi>{{ spaceName() }}</bdi>
        </p>
        @if (story()) {
          <oc-living-text
            class="bound-quote"
            variant="handwritten"
            reveal="ink"
            [delayMs]="160"
            [text]="story()"
          />
        }
      </div>

      @if (milestones().length) {
        <div class="bound-chips">
          @for (item of milestones(); track item.label) {
            <span class="bound-chip"
              >{{ item.label }}: <bdi>{{ item.formatted }}</bdi></span
            >
          }
        </div>
      }
    </div>
  `,
  styleUrl: './onboarding-bound-cover.scss',
})
export class OnboardingBoundCover {
  readonly spaceName = input('');
  readonly story = input('');
  readonly photoPreview = input('');
  readonly accentColor = input('#4338CA');
  readonly milestones = input<readonly MirrorMilestone[]>([]);
}
