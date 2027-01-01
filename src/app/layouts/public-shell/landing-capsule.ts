import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { LivingText } from '@shared/typography/living-text';
import { LandingArtwork } from './landing-artwork';

interface CapsuleOccasion {
  readonly id: number;
  readonly titleKey: MessageKey;
  readonly dateKey: MessageKey;
  readonly draftKey: MessageKey;
  readonly sealedKey: MessageKey;
}

const OCCASIONS = [
  {
    id: 0,
    titleKey: 'common.landingCapsuleOpt0Title',
    dateKey: 'common.landingCapsuleOpt0Date',
    draftKey: 'common.landingCapsuleOpt0Draft',
    sealedKey: 'common.landingCapsuleOpt0Sealed',
  },
  {
    id: 1,
    titleKey: 'common.landingCapsuleOpt1Title',
    dateKey: 'common.landingCapsuleOpt1Date',
    draftKey: 'common.landingCapsuleOpt1Draft',
    sealedKey: 'common.landingCapsuleOpt1Sealed',
  },
  {
    id: 2,
    titleKey: 'common.landingCapsuleOpt2Title',
    dateKey: 'common.landingCapsuleOpt2Date',
    draftKey: 'common.landingCapsuleOpt2Draft',
    sealedKey: 'common.landingCapsuleOpt2Sealed',
  },
] as const satisfies readonly CapsuleOccasion[];

const FIRST_OCCASION: CapsuleOccasion = OCCASIONS[0];

@Component({
  selector: 'oc-landing-capsule',
  imports: [TranslatePipe, LandingArtwork, LivingText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cap-inner" [class.is-inview]="inView() || reduced()">
      <div class="cap-grid">
        <div class="cap-copy" [style.transform]="copyTransform()">
          <p class="cap-eyebrow cap-reveal cap-d1">{{ 'common.landingCapsuleEyebrow' | t }}</p>
          <h2 id="capsule-heading" class="cap-reveal cap-d2">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="curtain"
              [delayMs]="120"
              [durationMs]="1350"
              [text]="'common.landingCapsuleTitle' | t"
            />
          </h2>
          <p class="cap-subtitle cap-reveal cap-d3">
            <oc-living-text
              tag="span"
              variant="inherit"
              reveal="ink"
              [delayMs]="340"
              [durationMs]="1800"
              [text]="'common.landingCapsuleSubtitle' | t"
            />
          </p>

          <div class="cap-picker cap-reveal cap-d3">
            <p class="cap-pick-label">{{ 'common.landingCapsulePickLabel' | t }}</p>
            <div
              class="cap-options"
              role="group"
              [attr.aria-label]="'common.landingCapsuleGroupLabel' | t"
            >
              @for (opt of occasions; track opt.id) {
                <button
                  type="button"
                  class="cap-opt-btn"
                  [class.is-active]="selectedIndex() === opt.id"
                  [attr.aria-pressed]="selectedIndex() === opt.id"
                  [attr.data-testid]="'landing-capsule-opt-' + opt.id"
                  (click)="pick(opt.id)"
                >
                  {{ opt.titleKey | t }}
                </button>
              }
            </div>
          </div>

          <div class="cap-actions">
            @if (!sealed()) {
              <button
                type="button"
                class="cap-seal-btn"
                data-testid="landing-capsule-seal"
                (click)="seal()"
              >
                {{ 'common.landingCapsuleSealBtn' | t }}
              </button>
            } @else {
              <button
                type="button"
                class="cap-reset-btn"
                data-testid="landing-capsule-reset"
                (click)="reset()"
              >
                {{ 'common.landingCapsuleResetBtn' | t }}
              </button>
            }
          </div>
        </div>

        <div class="cap-stage-3d">
          <div
            class="cap-envelope"
            [class.is-sealed]="sealed()"
            [style.transform]="envelopeTransform()"
          >
            <div class="cap-flap" [style.transform]="flapTransform()" aria-hidden="true"></div>

            <div class="cap-env-top">
              <span class="cap-status-pill" role="status" aria-live="polite">
                {{
                  (sealed()
                    ? 'common.landingCapsuleSealedState'
                    : 'common.landingCapsuleDraftState'
                  ) | t
                }}
              </span>
              <span class="cap-date" dir="ltr">{{ current().dateKey | t }}</span>
            </div>

            <div class="cap-env-center">
              <div class="cap-seal-wrap" aria-hidden="true">
                <div
                  class="cap-halo"
                  [style.transform]="haloTransform()"
                  [style.opacity]="haloOpacity()"
                ></div>
                <div class="cap-wax" [style.transform]="waxTransform()">
                  <oc-landing-artwork kind="wax-heart" />
                </div>
              </div>
              <h3>{{ current().titleKey | t }}</h3>
              <div [style.transform]="whisperTransform()">
                <oc-living-text
                  class="cap-whisper"
                  [text]="(sealed() ? current().sealedKey : current().draftKey) | t"
                  variant="handwritten"
                  reveal="ink"
                  [replayKey]="whisperReplay()"
                />
              </div>
            </div>

            <p class="cap-env-note">
              {{
                (sealed() ? 'common.landingCapsuleSealedNote' : 'common.landingCapsuleDraftNote')
                  | t
              }}
            </p>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrl: './landing-capsule.scss',
})
export class LandingCapsuleSection {
  readonly scrollProgress = input(0.5);
  readonly scrollOffset = input(0);
  readonly inView = input(true);
  readonly replayKey = input(0);
  readonly reduced = input(false);

  protected readonly occasions = OCCASIONS;
  protected readonly selectedIndex = signal(0);
  protected readonly sealed = signal(false);

  protected readonly current = computed<CapsuleOccasion>(
    () => OCCASIONS[this.selectedIndex()] ?? FIRST_OCCASION,
  );

  protected readonly whisperReplay = computed(
    () => this.replayKey() * 10 + this.selectedIndex() * 2 + (this.sealed() ? 1 : 0),
  );

  protected readonly copyTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(0, ${(d * 20).toFixed(1)}px, 0)`;
  });

  protected readonly envelopeTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    const absD = Math.abs(d);
    return `translate3d(0, ${(d * -50).toFixed(1)}px, 0) rotateX(${(d * -11).toFixed(2)}deg) scale(${(1 - absD * 0.055).toFixed(3)})`;
  });

  protected readonly flapTransform = computed(() => {
    if (this.sealed()) return 'perspective(600px) rotateX(0deg)';
    if (this.reduced()) return 'perspective(600px) rotateX(42deg)';
    const proximity = Math.max(0, 1 - Math.abs(this.scrollOffset()));
    const deg = 56 - proximity * 32;
    return `perspective(600px) rotateX(${deg.toFixed(1)}deg)`;
  });

  protected readonly waxTransform = computed(() => {
    if (this.sealed()) return 'scale(1.1)';
    if (this.reduced()) return 'scale(1)';
    const proximity = Math.max(0, 1 - Math.abs(this.scrollOffset()));
    const scale = 0.88 + proximity * 0.16;
    return `scale(${scale.toFixed(3)})`;
  });

  protected readonly haloTransform = computed(() => {
    if (this.reduced()) return 'scale(1)';
    const proximity = Math.max(0, 1 - Math.abs(this.scrollProgress() - 0.5) * 2);
    const scale = 0.68 + proximity * 0.78;
    return `scale(${scale.toFixed(3)})`;
  });

  protected readonly haloOpacity = computed(() => {
    if (this.reduced()) return 0.7;
    const proximity = Math.max(0, 1 - Math.abs(this.scrollProgress() - 0.5) * 2);
    return +(0.25 + proximity * 0.75).toFixed(2);
  });

  protected readonly whisperTransform = computed(() => {
    if (this.reduced()) return 'none';
    const d = this.scrollOffset();
    return `translate3d(${(d * -18).toFixed(1)}px, 0, 0)`;
  });

  protected pick(index: number) {
    this.selectedIndex.set(index);
    this.sealed.set(false);
  }

  protected seal() {
    this.sealed.set(true);
  }

  protected reset() {
    this.sealed.set(false);
  }
}
