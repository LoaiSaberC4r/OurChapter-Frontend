import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { Field, type Option } from '@shared/forms/fields';
import { LivingText } from '@shared/typography/living-text';
import { AtelierEmblem } from './atelier-emblem';

interface ColorOrb {
  readonly hex: string;
  readonly labelKey: MessageKey;
}

const COLOR_ORBS: readonly ColorOrb[] = [
  { hex: '#7C3AED', labelKey: 'settings.spaceColorViolet' },
  { hex: '#4338CA', labelKey: 'settings.spaceColorIndigo' },
  { hex: '#D97706', labelKey: 'settings.spaceColorGold' },
  { hex: '#BE185D', labelKey: 'settings.spaceColorRose' },
  { hex: '#047857', labelKey: 'settings.spaceColorEmerald' },
  { hex: '#2563EB', labelKey: 'settings.spaceColorAzure' },
];

@Component({
  selector: 'oc-space-atmosphere',
  imports: [TranslatePipe, Field, LivingText, AtelierEmblem],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="workshop-grid">
      <!-- Illuminated Manuscript: Name & Story -->
      <section class="atelier-card manuscript-card" aria-labelledby="space-manuscript-heading">
        <div class="card-head">
          <oc-atelier-emblem kind="quill" [active]="typing()" [accentColor]="accentColor()" />
          <div class="head-copy">
            <oc-living-text
              tag="h2"
              headingId="space-manuscript-heading"
              class="card-title"
              variant="display"
              reveal="curtain"
              [delayMs]="100"
              [durationMs]="1350"
              [text]="'settings.spaceManuscriptTitle' | t"
            />
            <oc-living-text
              class="head-sub"
              variant="body"
              reveal="ink"
              [delayMs]="320"
              [durationMs]="1750"
              [text]="'settings.spaceManuscriptSub' | t"
            />
          </div>
        </div>

        <div
          class="manuscript-fields"
          (input)="pulseTyping()"
          (focusin)="typing.set(true)"
          (focusout)="typing.set(false)"
        >
          <oc-field
            id="space-name"
            type="text"
            testId="space-name"
            [label]="'onboarding.nameLabel' | t"
            [help]="'onboarding.nameHelp' | t"
            [control]="name()"
            [required]="true"
            [maxLength]="120"
            [error]="nameError()"
          />

          <oc-field
            id="space-story"
            type="textarea"
            testId="space-story"
            [rows]="6"
            [label]="'onboarding.storyLabel' | t"
            [help]="'onboarding.storyHelp' | t"
            [control]="story()"
            [maxLength]="20000"
            [error]="storyError()"
          />
        </div>
      </section>

      <!-- Atmosphere & 3D Luminous Color Orbs Workshop -->
      <section class="atelier-card atmosphere-card" aria-labelledby="space-atmosphere-heading">
        <div class="card-head">
          <oc-atelier-emblem kind="prism" [accentColor]="accentColor()" />
          <div class="head-copy">
            <oc-living-text
              tag="h2"
              headingId="space-atmosphere-heading"
              class="card-title"
              variant="display"
              reveal="curtain"
              [delayMs]="180"
              [durationMs]="1350"
              [text]="'settings.spaceAtmosphereTitle' | t"
            />
            <oc-living-text
              class="head-sub"
              variant="body"
              reveal="ink"
              [delayMs]="400"
              [durationMs]="1750"
              [text]="'settings.spaceAtmosphereSub' | t"
            />
          </div>
        </div>

        <div class="atmosphere-body">
          @if (themeOptions().length > 1) {
            <div class="theme-tiles" role="group" [attr.aria-label]="'onboarding.themeLabel' | t">
              @for (opt of themeOptions(); track opt.value) {
                <button
                  type="button"
                  class="theme-tile"
                  [class.is-picked]="theme().value === opt.value"
                  [attr.aria-pressed]="theme().value === opt.value"
                  (click)="pickTheme(opt.value)"
                >
                  <span class="tile-dot" aria-hidden="true"></span>
                  <span class="tile-name">{{ opt.label }}</span>
                </button>
              }
            </div>

            <oc-field
              id="space-theme"
              type="select"
              testId="space-theme"
              [label]="'onboarding.themeLabel' | t"
              [control]="theme()"
              [options]="themeOptions()"
            />
          } @else {
            <small class="catalog-empty">{{ 'onboarding.themeCatalogEmpty' | t }}</small>
          }

          <!-- Interactive 3D Luminous Color Orbs -->
          <div class="orbs-block">
            <span class="orbs-label">{{ 'settings.spaceColorOrbsLabel' | t }}</span>
            <div class="orbs-row">
              @for (orb of orbs; track orb.hex) {
                <button
                  type="button"
                  class="color-orb"
                  [class.is-active]="isOrbActive(orb.hex)"
                  [style.--orb-color]="orb.hex"
                  [attr.data-orb-hex]="orb.hex"
                  [attr.aria-pressed]="isOrbActive(orb.hex)"
                  [attr.aria-label]="'settings.spaceColorOrbPick' | t: { name: (orb.labelKey | t) }"
                  (click)="selectOrb(orb.hex)"
                >
                  <span class="orb-sphere" aria-hidden="true"></span>
                  <span class="orb-name">{{ orb.labelKey | t }}</span>
                </button>
              }
            </div>
          </div>

          <div class="color-row">
            <oc-field
              id="space-color"
              type="text"
              dir="ltr"
              testId="space-color"
              [label]="'onboarding.colorLabel' | t"
              [help]="'onboarding.colorHelp' | t"
              [control]="color()"
              [maxLength]="7"
              [error]="colorError()"
            />
            <input
              type="color"
              class="swatch"
              [attr.aria-label]="'onboarding.colorLabel' | t"
              [value]="swatchColor()"
              (input)="onColorPick($event)"
            />
            @if (color().value) {
              <button type="button" class="clear-color-btn" (click)="clearColor()">
                {{ 'onboarding.clearColor' | t }}
              </button>
            }
          </div>
        </div>
      </section>
    </div>
  `,
  styleUrl: './space-atmosphere.scss',
})
export class SpaceAtmosphereComponent {
  private readonly i18n = inject(I18n);

  readonly name = input.required<FormControl<string>>();
  readonly story = input.required<FormControl<string>>();
  readonly theme = input.required<FormControl<string>>();
  readonly color = input.required<FormControl<string>>();
  readonly themeOptions = input<readonly Option[]>([]);
  readonly accentColor = input('#4338ca');
  readonly formTick = input(0);

  readonly colorAurora = output<string>();

  protected readonly orbs = COLOR_ORBS;
  protected readonly typing = signal(false);

  protected pulseTyping() {
    this.typing.set(true);
  }

  protected pickTheme(value: string) {
    this.theme().setValue(value);
    this.theme().markAsDirty();
  }

  protected isOrbActive(hex: string): boolean {
    this.formTick();
    return this.color().value.trim().toUpperCase() === hex;
  }

  protected selectOrb(hex: string) {
    this.color().setValue(hex);
    this.color().markAsDirty();
    this.colorAurora.emit(hex);
  }

  protected swatchColor(): string {
    this.formTick();
    const value = this.color().value.trim();
    return /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#4338CA';
  }

  protected onColorPick(event: Event) {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      const hex = target.value.toUpperCase();
      this.color().setValue(hex);
      this.color().markAsDirty();
      this.colorAurora.emit(hex);
    }
  }

  protected clearColor() {
    this.color().setValue('');
    this.color().markAsDirty();
    this.colorAurora.emit('#4338CA');
  }

  protected nameError(): string {
    const control = this.name();
    if (!control.touched && !control.dirty) return '';
    if (control.hasError('required')) return this.i18n.t('onboarding.validationNameRequired');
    if (control.hasError('maxLength')) return this.i18n.t('onboarding.validationNameMax');
    return '';
  }

  protected storyError(): string {
    const control = this.story();
    if (!control.touched && !control.dirty) return '';
    return control.hasError('maxlength') ? this.i18n.t('onboarding.validationStoryMax') : '';
  }

  protected colorError(): string {
    const control = this.color();
    if (!control.touched && !control.dirty) return '';
    return control.hasError('hexColor') ? this.i18n.t('onboarding.validationColorInvalid') : '';
  }
}
