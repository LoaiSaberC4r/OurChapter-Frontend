import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideGlobe } from '@lucide/angular';
import { I18n, TranslatePipe } from '@core/i18n/i18n';

@Component({
  selector: 'oc-identity',
  imports: [RouterLink, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a routerLink="/" class="brand" dir="ltr">
    <svg aria-hidden="true" width="39" height="36" viewBox="0 0 42 38" fill="none">
      <path
        d="M21 11Q14 4 4 5V29Q14 28 21 35Q28 28 38 29V5Q28 4 21 11V35"
        stroke="currentColor"
        stroke-linejoin="round"
        stroke-width="2.25"
      />
      <path
        d="M21 22Q10 15 14 11Q17 8 21 13Q25 8 28 11Q32 15 21 22"
        fill="var(--brand-accent, #7c3aed)"
      />
    </svg>
    {{ 'common.title' | t }}
  </a>`,
  styles: `
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      text-decoration: none;
      color: var(--text);
      font: 600 clamp(1.25rem, 4vw, 1.55rem) var(--display);
      letter-spacing: -0.035em;
      min-height: var(--target);
    }
    svg {
      color: var(--primary);
    }
  `,
})
export class Identity {}

@Component({
  selector: 'oc-language',
  imports: [LucideGlobe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button
    class="oc-btn ghost"
    type="button"
    data-testid="language"
    [attr.aria-label]="'common.switchLabel' | t"
    (click)="i18n.toggle()"
  >
    <svg lucideGlobe [size]="19" aria-hidden="true"></svg>
    <bdi [attr.lang]="i18n.locale() === 'ar' ? 'en' : 'ar'">{{ 'common.switch' | t }}</bdi>
  </button>`,
  styles: `
    button.oc-btn {
      padding-inline: 0.55rem;
      font-size: 1rem;
    }
  `,
})
export class Language {
  protected readonly i18n = inject(I18n);
}
