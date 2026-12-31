import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import { LivingText } from '@shared/typography/living-text';
import { AuthBookStateService, type AuthChapter } from './auth-book.state';
import { BookArtwork, type BookArtworkKind } from './book-artwork';

interface ChapterMeta {
  readonly folio: string;
  readonly badgeKey: MessageKey;
  readonly quoteKey: MessageKey;
  readonly subquoteKey: MessageKey;
  readonly artwork: BookArtworkKind | null;
}

const CHAPTER_META: Record<AuthChapter, ChapterMeta> = {
  login: {
    folio: '01',
    badgeKey: 'auth.chapterLoginBadge',
    quoteKey: 'auth.chapterLoginQuote',
    subquoteKey: 'auth.chapterLoginSubquote',
    artwork: null,
  },
  register: {
    folio: '03',
    badgeKey: 'auth.chapterRegisterBadge',
    quoteKey: 'auth.chapterRegisterQuote',
    subquoteKey: 'auth.chapterRegisterSubquote',
    artwork: 'fountain-pen',
  },
  forgot: {
    folio: '05',
    badgeKey: 'auth.chapterForgotBadge',
    quoteKey: 'auth.chapterForgotQuote',
    subquoteKey: 'auth.chapterForgotSubquote',
    artwork: 'envelope',
  },
  reset: {
    folio: '07',
    badgeKey: 'auth.chapterResetBadge',
    quoteKey: 'auth.chapterResetQuote',
    subquoteKey: 'auth.chapterResetSubquote',
    artwork: 'silver-key',
  },
  verify: {
    folio: '09',
    badgeKey: 'auth.chapterVerifyBadge',
    quoteKey: 'auth.chapterVerifyQuote',
    subquoteKey: 'auth.chapterVerifySubquote',
    artwork: 'personal-seal',
  },
  twofa: {
    folio: '11',
    badgeKey: 'auth.chapterTwoFactorBadge',
    quoteKey: 'auth.chapterTwoFactorQuote',
    subquoteKey: 'auth.chapterTwoFactorSubquote',
    artwork: 'guardian-lock',
  },
};

@Component({
  selector: 'oc-book-emotional-page',
  imports: [TranslatePipe, LivingText, BookArtwork],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="oc-emo-header">
      <span class="oc-emo-brand">
        <oc-book-artwork kind="crest" tone="ink" />
        <span class="oc-emo-brand-name">{{ 'common.title' | t }}</span>
      </span>
      <span class="oc-emo-badge">{{ meta().badgeKey | t }}</span>
    </div>

    <div class="oc-emo-center">
      @switch (book.chapter()) {
        @case ('login') {
          <div class="oc-photo-collage">
            <figure class="oc-photo-print oc-photo-primary">
              <img
                src="assets/auth/memory-sunset.webp"
                [alt]="'auth.photoSunsetAlt' | t"
                width="360"
                height="270"
                loading="eager"
                decoding="async"
              />
              <figcaption>
                <oc-living-text
                  [text]="'auth.photoSunsetCaption' | t"
                  variant="caption"
                  reveal="rise"
                  [delayMs]="180"
                  tag="span"
                />
              </figcaption>
            </figure>

            <figure class="oc-photo-print oc-photo-secondary">
              <img
                src="assets/auth/memory-morning.webp"
                [alt]="'auth.photoMorningAlt' | t"
                width="360"
                height="270"
                loading="eager"
                decoding="async"
              />
              <figcaption>
                <oc-living-text
                  [text]="'auth.photoMorningCaption' | t"
                  variant="caption"
                  reveal="rise"
                  [delayMs]="260"
                  tag="span"
                />
              </figcaption>
            </figure>
          </div>
        }

        @case ('register') {
          <div class="oc-new-chapter-stage">
            <div class="oc-empty-frames">
              <div class="oc-unwritten-frame oc-frame-one">
                <img
                  src="assets/auth/memory-morning.webp"
                  [alt]="'auth.photoMorningAlt' | t"
                  width="240"
                  height="180"
                  loading="lazy"
                  decoding="async"
                  class="oc-frame-preview"
                />
                <span>{{ 'auth.registerFrameFirst' | t }}</span>
              </div>
              <div class="oc-unwritten-frame oc-frame-two" aria-hidden="true">
                <span class="oc-frame-spark">✦</span>
                <span>{{ 'auth.registerFrameSecond' | t }}</span>
              </div>
            </div>
            <oc-book-artwork kind="fountain-pen" [action]="book.action()" />
          </div>
        }

        @default {
          <div class="oc-object-stage">
            <div class="oc-lantern-vignette" aria-hidden="true">
              <img
                src="assets/auth/memory-lanterns.webp"
                alt=""
                width="320"
                height="240"
                loading="lazy"
                decoding="async"
              />
            </div>
            @if (meta().artwork; as kind) {
              <div class="oc-hero-object">
                <oc-book-artwork [kind]="kind" [action]="book.action()" />
              </div>
            }
          </div>
        }
      }

      <div class="oc-emo-story">
        <oc-living-text
          class="oc-emo-quote"
          [text]="meta().quoteKey | t"
          variant="handwritten"
          reveal="ink"
          [delayMs]="120"
          tag="blockquote"
        />
        <oc-living-text
          class="oc-emo-subquote"
          [text]="meta().subquoteKey | t"
          variant="editorial"
          reveal="ink"
          [delayMs]="260"
        />
      </div>
    </div>

    <div class="oc-emo-footer">
      <span>{{ 'auth.bookPrivateNote' | t }}</span>
      <span class="oc-folio" dir="ltr">{{ meta().folio }}</span>
    </div>
  `,
})
export class BookEmotionalPage {
  protected readonly book = inject(AuthBookStateService);
  protected readonly meta = computed(() => CHAPTER_META[this.book.chapter()]);
}
