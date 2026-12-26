import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SessionCoordinator } from '@core/auth/session';
import { fallbackErrorKey, mapApiError } from '@core/http/api-error';
import { I18n, TranslatePipe } from '@core/i18n/i18n';
import { CoupleDomain } from '@domains/couple/index';
import { Button } from '@shared/ui/buttons';
import { NoticeView, StateView } from '@shared/ui/feedback';
import { Modal } from '@shared/ui/modal';

@Component({
  selector: 'oc-invite-landing-page',
  imports: [RouterLink, TranslatePipe, Button, NoticeView, StateView, Modal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="invite-card oc-stack oc-panel" aria-labelledby="invite-heading">
      <div class="oc-stack heading-group">
        <h1 id="invite-heading">{{ 'auth.inviteLandingTitle' | t }}</h1>
        <p class="lead">{{ 'auth.inviteLandingSubtitle' | t }}</p>
      </div>

      @if (!tokenValid()) {
        <oc-notice tone="danger">{{ 'auth.inviteTokenInvalid' | t }}</oc-notice>
        <a routerLink="/" class="oc-btn secondary">{{ 'common.home' | t }}</a>
      } @else if (rejected()) {
        <oc-notice tone="info">{{ 'auth.inviteRejectedTitle' | t }}</oc-notice>
        <p>{{ 'auth.inviteRejectedBody' | t }}</p>
        <div class="oc-row">
          <a routerLink="/onboarding" class="oc-btn">{{ 'auth.inviteCreateOwnSpace' | t }}</a>
          <a routerLink="/" class="oc-btn secondary">{{ 'common.home' | t }}</a>
        </div>
      } @else if (revalidating()) {
        <oc-state state="loading" [label]="'common.loading' | t" />
      } @else if (!isAuthenticated()) {
        <p>{{ 'auth.inviteAnonymousLead' | t }}</p>
        <small class="oc-metadata">{{ 'auth.inviteEqualTerms' | t }}</small>
        <div class="oc-row">
          <button ocButton data-testid="invite-go-login" (click)="goToAuth('/auth/login')">
            {{ 'auth.signIn' | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="invite-go-register"
            (click)="goToAuth('/auth/register')"
          >
            {{ 'auth.createAccount' | t }}
          </button>
        </div>
      } @else if (alreadyPaired()) {
        <oc-notice tone="warning">{{ 'auth.inviteAlreadyPairedTitle' | t }}</oc-notice>
        <p>{{ 'auth.inviteAlreadyPairedBody' | t }}</p>
        <div class="oc-row">
          <a routerLink="/app/home" class="oc-btn">{{ 'auth.continueToSpace' | t }}</a>
          <button ocButton variant="secondary" (click)="switchAccount()">
            {{ 'auth.inviteSwitchAccount' | t }}
          </button>
        </div>
      } @else {
        @if (accountEmail()) {
          <div class="account-pill oc-row">
            <small class="oc-metadata">{{ 'auth.inviteSignedInAs' | t }}</small>
            <bdi dir="ltr">{{ accountEmail() }}</bdi>
          </div>
        }

        <p>{{ 'auth.inviteEqualTerms' | t }}</p>

        @if (errorMessage()) {
          <oc-notice tone="danger">{{ errorMessage() }}</oc-notice>
        }

        <div class="oc-row">
          <button
            ocButton
            data-testid="invite-accept"
            [loading]="accepting()"
            [blocked]="rejecting()"
            (click)="accept()"
          >
            {{ (accepting() ? 'auth.inviteAccepting' : 'auth.inviteAccept') | t }}
          </button>
          <button
            ocButton
            variant="secondary"
            data-testid="invite-reject"
            [loading]="rejecting()"
            [blocked]="accepting()"
            (click)="rejectModal().open()"
          >
            {{ 'auth.inviteReject' | t }}
          </button>
          <button ocButton variant="ghost" (click)="switchAccount()">
            {{ 'auth.inviteSwitchAccount' | t }}
          </button>
        </div>
      }

      <oc-modal
        #rejectDialog
        [heading]="'auth.inviteRejectConfirmTitle' | t"
        [closeLabel]="'common.close' | t"
        [cancelLabel]="'common.cancel' | t"
        [confirmLabel]="'auth.inviteReject' | t"
        [danger]="true"
        (confirmed)="reject()"
      >
        <p>{{ 'auth.inviteRejectConfirmBody' | t }}</p>
      </oc-modal>
    </section>
  `,
  styles: `
    .invite-card {
      max-inline-size: 34rem;
      margin-inline: auto;
      padding: clamp(1.25rem, 4vw, 2.5rem);
    }
    .heading-group {
      gap: var(--s2);
    }
    .lead {
      color: var(--muted);
    }
    .account-pill {
      padding: var(--s2) var(--s3);
      border-radius: var(--r8);
      background: var(--surface);
      border: 1px solid var(--border);
    }
  `,
})
export class InviteLandingPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly session = inject(SessionCoordinator);
  private readonly couple = inject(CoupleDomain);
  private readonly i18n = inject(I18n);

  protected readonly rejectModal = viewChild.required<Modal>('rejectDialog');

  private readonly rawToken = signal(this.extractInitialToken());
  protected readonly tokenValid = computed(() => {
    const token = this.rawToken();
    return token.length > 0 && token.length <= 128 && !/\s/.test(token);
  });
  protected readonly revalidating = signal(false);
  protected readonly accepting = signal(false);
  protected readonly rejecting = signal(false);
  protected readonly rejected = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly isAuthenticated = computed(() => !!this.session.accessToken());
  protected readonly accountEmail = computed(() => this.session.account()?.email ?? '');
  protected readonly alreadyPaired = computed(() => {
    const kind = this.session.membership().kind;
    return kind === 'pending' || kind === 'active';
  });

  async ngOnInit() {
    this.scrubTokenFromAddressBar();

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const fromParam = (params.get('token') ?? '').trim();
      if (fromParam && fromParam !== this.rawToken()) {
        this.rawToken.set(fromParam);
        this.errorMessage.set('');
        this.rejected.set(false);
        this.scrubTokenFromAddressBar();
      }
    });

    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => {
      const fromFragment = this.parseFragmentToken(fragment);
      if (fromFragment && fromFragment !== this.rawToken()) {
        this.rawToken.set(fromFragment);
        this.errorMessage.set('');
        this.rejected.set(false);
        this.scrubTokenFromAddressBar();
      }
    });

    if (!this.tokenValid()) return;
    if (this.session.accessToken() && this.session.membership().kind === 'unknown') {
      this.revalidating.set(true);
      try {
        await this.session.revalidate();
      } finally {
        this.revalidating.set(false);
      }
    }
  }

  private extractInitialToken(): string {
    const fromFragment = this.parseFragmentToken(
      this.route.snapshot.fragment ??
        (typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : null),
    );
    if (fromFragment) return fromFragment;
    const fromParam = (this.route.snapshot.paramMap.get('token') ?? '').trim();
    if (fromParam) return fromParam;
    return (this.session.pendingInvite() ?? '').trim();
  }

  private parseFragmentToken(fragment: string | null | undefined): string {
    if (!fragment) return '';
    const cleaned = fragment.replace(/^#/, '').trim();
    if (!cleaned) return '';
    try {
      const params = new URLSearchParams(cleaned);
      const token = (params.get('token') ?? '').trim();
      if (token) return token;
    } catch {
      /* fall through to direct prefix parsing */
    }
    if (cleaned.startsWith('token=')) {
      try {
        return decodeURIComponent(cleaned.slice('token='.length)).trim();
      } catch {
        return cleaned.slice('token='.length).trim();
      }
    }
    return '';
  }

  private scrubTokenFromAddressBar(): void {
    const hasHash = typeof window !== 'undefined' && window.location.hash.length > 0;
    const currentPath = this.location.path(false);
    if (hasHash || currentPath.startsWith('/invite/')) {
      this.location.replaceState('/invite');
    }
  }

  protected goToAuth(target: '/auth/login' | '/auth/register') {
    if (this.tokenValid()) {
      this.session.setPendingInvite(this.rawToken());
    }
    void this.router.navigate([target]);
  }

  protected async switchAccount() {
    const token = this.rawToken();
    await this.session.logout();
    if (this.tokenValid()) {
      this.session.setPendingInvite(token);
    }
    await this.router.navigate(['/auth/login']);
  }

  protected async accept() {
    if (this.accepting() || !this.tokenValid()) return;
    this.errorMessage.set('');
    this.accepting.set(true);
    try {
      await this.couple.acceptInvitation(this.rawToken());
      this.session.clearPendingInvite();
      const ok = await this.session.revalidate();
      if (!ok) {
        await this.router.navigate(['/unavailable']);
        return;
      }
      this.session.setBanner('invitation-accepted');
      await this.router.navigate(['/app/home']);
    } catch (error) {
      await this.handleResponseError(error);
    } finally {
      this.accepting.set(false);
    }
  }

  protected async reject() {
    if (this.rejecting() || !this.tokenValid()) return;
    this.errorMessage.set('');
    this.rejecting.set(true);
    try {
      await this.couple.rejectInvitation(this.rawToken());
      this.session.clearPendingInvite();
      this.rejected.set(true);
    } catch (error) {
      await this.handleResponseError(error);
    } finally {
      this.rejecting.set(false);
    }
  }

  private async handleResponseError(error: unknown) {
    const mapped = mapApiError(error);
    if (mapped.status === 404 || mapped.code === 'missing') {
      this.errorMessage.set(this.i18n.t('auth.inviteNotFound'));
      return;
    }
    if (mapped.status === 403 || mapped.code === 'invitation.invalid') {
      this.session.clearPendingInvite();
      this.errorMessage.set(this.i18n.t('auth.inviteInvalid'));
      return;
    }
    if (mapped.code === 'space.full') {
      this.session.clearPendingInvite();
      this.errorMessage.set(this.i18n.t('auth.inviteFull'));
      return;
    }
    if (mapped.code === 'space.exists') {
      this.session.clearPendingInvite();
      await this.session.revalidate();
      this.errorMessage.set(this.i18n.t('auth.inviteAlreadyPairedBody'));
      return;
    }
    this.errorMessage.set(mapped.title || this.i18n.t(fallbackErrorKey(mapped)));
  }
}
