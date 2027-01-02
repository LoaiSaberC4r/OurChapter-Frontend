import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { I18n } from '@core/i18n/i18n';
import type { ApiOutput } from '@core/http/api-client';
import { UploadCheckpointStore } from '@core/media-transport/upload-checkpoints';
import type { components } from '@generated/api';
import { generateUuid } from '@shared/utils/uuid';
import { AuthApi, type Credentials } from './auth-api';
import { Lifecycle } from './lifecycle';
import { available, Cooperation, type Lease } from './cooperation';

export type AuthState =
  | 'initializing'
  | 'anonymous'
  | 'authenticating'
  | 'authenticated'
  | 'refreshing'
  | 'reauth-required';

export type Membership =
  | { kind: 'unknown' | 'unavailable' | 'restricted' | 'offline' | 'unverified' }
  | { kind: 'unpaired'; user: string }
  | { kind: 'pending' | 'active'; user: string; space: string };

export type BootstrapState =
  | 'initializing'
  | 'anonymous'
  | 'membership-unresolved'
  | 'unpaired'
  | 'pending-founder'
  | 'active-member'
  | 'access-unavailable'
  | 'session-expired'
  | 'recoverable-failure';

export type SessionBanner =
  | 'verified'
  | 'password-reset'
  | 'password-changed'
  | 'email-changed'
  | 'totp-enabled'
  | 'totp-disabled'
  | 'codes-regenerated'
  | 'factor-recovered'
  | 'sessions-revoked'
  | 'session-expired'
  | 'signed-out'
  | 'invitation-accepted';

export interface PendingLoginHandoff {
  readonly email: string;
  readonly password: string;
  readonly remember: boolean;
  readonly device: string;
  readonly returnUrl: string;
  readonly challenged?: boolean;
  readonly preferAdmin?: boolean;
}

export type AccountProfile = components['schemas']['Profile'];
export type AccountSecurity = components['schemas']['SecuritySummary'];
export type SpaceDetails = components['schemas']['SpaceDetails'];
export type LocaleSnapshot = ApiOutput<'GET /api/v1/locale'>;

const id = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);

function pair(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    !('sessionId' in value) ||
    !id(value.sessionId) ||
    !('accessToken' in value) ||
    typeof value.accessToken !== 'string' ||
    !value.accessToken ||
    !('refreshToken' in value) ||
    typeof value.refreshToken !== 'string' ||
    !value.refreshToken ||
    !('expires' in value) ||
    typeof value.expires !== 'string' ||
    !Number.isFinite(Date.parse(value.expires)) ||
    Date.parse(value.expires) <= Date.now()
  )
    throw new Error('auth.invalid');
  return {
    sessionId: value.sessionId,
    accessToken: value.accessToken,
    refreshToken: value.refreshToken,
    expiresAt: Date.parse(value.expires),
  };
}

function status(error: unknown) {
  return error && typeof error === 'object' && 'status' in error ? error.status : undefined;
}

@Injectable({ providedIn: 'root' })
export class SessionCoordinator {
  private readonly api = inject(AuthApi);
  private readonly lifecycle = inject(Lifecycle);
  private readonly i18n = inject(I18n);
  private readonly checkpoints = inject(UploadCheckpointStore);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly phase = signal<AuthState>('initializing');
  readonly state = this.phase.asReadonly();

  private readonly context = signal<Membership>({ kind: 'unknown' });
  readonly membership = this.context.asReadonly();

  private readonly serial = signal(0);
  readonly generation = this.serial.asReadonly();

  private readonly accountSnapshot = signal<AccountProfile | null>(null);
  readonly account = this.accountSnapshot.asReadonly();

  private readonly securitySnapshot = signal<AccountSecurity | null>(null);
  readonly security = this.securitySnapshot.asReadonly();

  private readonly spaceSnapshot = signal<SpaceDetails | null>(null);
  readonly space = this.spaceSnapshot.asReadonly();

  private readonly localeSnapshot = signal<LocaleSnapshot | null>(null);
  readonly localeInfo = this.localeSnapshot.asReadonly();

  private readonly activeSessionId = signal<string | null>(null);
  readonly sessionId = this.activeSessionId.asReadonly();

  private readonly bannerState = signal<SessionBanner | null>(null);
  readonly banner = this.bannerState.asReadonly();

  // Strictly ephemeral in-memory handoffs; never persisted to browser storage.
  private readonly loginHandoffState = signal<PendingLoginHandoff | null>(null);
  readonly loginHandoff = this.loginHandoffState.asReadonly();

  private readonly pendingInviteState = signal<string | null>(null);
  readonly pendingInvite = this.pendingInviteState.asReadonly();

  private readonly pendingEmailState = signal('');
  readonly pendingEmail = this.pendingEmailState.asReadonly();

  readonly bootstrapState = computed<BootstrapState>(() => {
    const auth = this.phase();
    if (auth === 'initializing' || auth === 'authenticating') return 'initializing';
    if (auth === 'anonymous') return 'anonymous';
    if (auth === 'reauth-required') return 'session-expired';
    const member = this.context();
    switch (member.kind) {
      case 'unknown':
        return 'membership-unresolved';
      case 'unpaired':
        return 'unpaired';
      case 'pending':
        return 'pending-founder';
      case 'active':
        return 'active-member';
      case 'offline':
        return 'recoverable-failure';
      case 'restricted':
      case 'unverified':
      case 'unavailable':
        return 'access-unavailable';
    }
  });

  private identity = 0;
  private revision = 0;
  private lease?: Lease;
  private credential?: string;
  private expiresAt = 0;
  private refreshTimer?: ReturnType<typeof setTimeout>;
  private bus?: Cooperation;
  private flight?: Promise<boolean>;
  private checks?: Promise<boolean>;

  private static readonly REFRESH_LEAD_MS = 90_000;
  private static readonly MAX_TIMER_MS = 2_147_483_647;

  constructor() {
    this.phase.set('anonymous');
    const onVisible = () => {
      if (this.doc.visibilityState !== 'visible') return;
      if (!this.lease || !this.credential || !this.expiresAt) return;
      if (this.expiresAt - Date.now() <= SessionCoordinator.REFRESH_LEAD_MS) {
        void this.refresh(this.generation());
      }
    };
    this.doc.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => {
      this.doc.removeEventListener('visibilitychange', onVisible);
      this.stopProactiveRefresh();
    });
  }

  private stopProactiveRefresh() {
    if (this.refreshTimer !== undefined) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = undefined;
    }
  }

  private scheduleProactiveRefresh(expiresAt: number) {
    this.stopProactiveRefresh();
    this.expiresAt = expiresAt;
    if (!this.credential || !Number.isFinite(expiresAt) || expiresAt <= 0) return;
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) return;
    // Schedule silent rotation strictly in memory (~90s before expiry, or halfway for very short tokens).
    const lead = Math.min(SessionCoordinator.REFRESH_LEAD_MS, Math.floor(remaining * 0.4));
    const delay = Math.min(Math.max(1_000, remaining - lead), SessionCoordinator.MAX_TIMER_MS);
    const stamp = this.identity;
    const gen = this.generation();
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = undefined;
      if (stamp !== this.identity || !this.lease || !this.credential) return;
      if (this.expiresAt - Date.now() > SessionCoordinator.REFRESH_LEAD_MS + 5_000) {
        // Re-arm for long-lived tokens that exceeded the 32-bit timer cap.
        this.scheduleProactiveRefresh(this.expiresAt);
        return;
      }
      void this.refresh(gen);
    }, delay);
  }

  accessToken() {
    return this.lease?.accessToken ?? null;
  }

  cooperationId() {
    return this.bus?.epoch ?? null;
  }

  setBanner(value: SessionBanner | null) {
    this.bannerState.set(value);
  }

  consumeBanner(): SessionBanner | null {
    const current = this.bannerState();
    this.bannerState.set(null);
    return current;
  }

  setLoginHandoff(value: PendingLoginHandoff) {
    this.loginHandoffState.set({ ...value });
  }

  clearLoginHandoff() {
    this.loginHandoffState.set(null);
  }

  setPendingInvite(token: string) {
    const trimmed = token.trim();
    this.pendingInviteState.set(trimmed && trimmed.length <= 128 ? trimmed : null);
  }

  clearPendingInvite() {
    this.pendingInviteState.set(null);
  }

  setPendingEmail(email: string) {
    this.pendingEmailState.set(email.trim());
  }

  clearPendingEmail() {
    this.pendingEmailState.set('');
  }

  private clearSnapshots() {
    this.accountSnapshot.set(null);
    this.securitySnapshot.set(null);
    this.spaceSnapshot.set(null);
    this.localeSnapshot.set(null);
  }

  private install(lease: Lease, credential?: string, expiresAt = 0) {
    this.lease = lease;
    this.credential = credential;
    this.activeSessionId.set(lease.sessionId);
    this.serial.update((n) => n + 1);
    this.phase.set('authenticated');
    if (credential && expiresAt > 0) this.scheduleProactiveRefresh(expiresAt);
    else {
      this.stopProactiveRefresh();
      this.expiresAt = 0;
    }
  }

  private clear(state: AuthState, notify = true) {
    this.identity++;
    this.revision++;
    this.stopProactiveRefresh();
    this.expiresAt = 0;
    this.bus?.close(notify);
    this.bus = undefined;
    this.lease = undefined;
    this.credential = undefined;
    this.flight = undefined;
    this.checks = undefined;
    this.activeSessionId.set(null);
    this.loginHandoffState.set(null);
    this.clearSnapshots();
    this.serial.update((n) => n + 1);
    this.phase.set(state);
    this.context.set({ kind: 'unknown' });
    this.i18n.reset();
    this.lifecycle.clear();
  }

  expire(notify = true) {
    this.clear('reauth-required', notify);
  }

  clearForReauth(banner: SessionBanner, notify = true) {
    this.clear('reauth-required', notify);
    this.bannerState.set(banner);
  }

  deny() {
    this.revision++;
    this.checks = undefined;
    this.clearSnapshots();
    this.context.set({ kind: 'unavailable' });
    this.lifecycle.clear();
  }

  async login(body: Credentials): Promise<boolean> {
    this.clear('authenticating');
    const stamp = this.identity;
    try {
      const value = pair(await this.api.login(body));
      if (stamp !== this.identity) return false;
      this.install(
        { accessToken: value.accessToken, sessionId: value.sessionId, version: 0 },
        value.refreshToken,
        value.expiresAt,
      );
      if (available()) {
        const bus = new Cooperation(
          generateUuid(),
          () => this.expire(false),
          async (version) => {
            if (stamp !== this.identity || !this.lease || version > this.lease.version) return null;
            if (version === this.lease.version && !(await this.refresh(this.generation())))
              return null;
            if (this.flight && !(await this.flight)) return null;
            return stamp === this.identity ? (this.lease ?? null) : null;
          },
        );
        this.bus = bus;
        if (!(await bus.lead())) {
          bus.close(false);
          if (this.bus === bus) this.bus = undefined;
        }
      }
      return stamp === this.identity && (await this.revalidate());
    } catch (error) {
      if (stamp === this.identity) this.clear('anonymous');
      throw error;
    }
  }

  async cooperate(epoch: string): Promise<boolean> {
    if (!available() || !id(epoch)) return false;
    this.clear('authenticating');
    const stamp = this.identity;
    const bus = new Cooperation(epoch, () => this.expire(false));
    this.bus = bus;
    const answer = await bus.request(-1);
    if (stamp !== this.identity) return false;
    if (!answer || !id(answer.sessionId)) {
      this.expire(false);
      return false;
    }
    this.install(answer);
    // The server must validate the bearer, membership and matching session before display.
    return this.revalidate();
  }

  refresh(generation: number): Promise<boolean> {
    if (!this.lease) return Promise.resolve(false);
    if (generation !== this.generation()) return Promise.resolve(true);
    if (this.flight) return this.flight;
    const stamp = this.identity;
    const old = this.lease;
    this.phase.set('refreshing');
    const rotate = async () => {
      try {
        let next: Lease | null;
        let secret: string | undefined;
        let nextExpires = 0;
        if (this.credential) {
          const result = pair(await this.api.refresh(this.credential));
          next = {
            accessToken: result.accessToken,
            sessionId: result.sessionId,
            version: old.version + 1,
          };
          secret = result.refreshToken;
          nextExpires = result.expiresAt;
        } else next = (await this.bus?.request(old.version)) ?? null;
        if (stamp !== this.identity) return false;
        if (!next || next.sessionId !== old.sessionId || next.version <= old.version)
          throw new Error('auth.uncertain');
        this.install(next, secret, nextExpires);
        return true;
      } catch {
        if (stamp === this.identity) this.expire();
        return false;
      }
    };
    this.flight = rotate().finally(() => {
      if (stamp === this.identity) this.flight = undefined;
    });
    return this.flight;
  }

  revalidate(): Promise<boolean> {
    if (!this.lease) return Promise.resolve(false);
    if (this.checks) return this.checks;
    const stamp = ++this.revision;
    const session = this.lease.sessionId;
    const previous = this.membership();
    this.context.set({ kind: 'unknown' });
    const read = async () => {
      try {
        const [profile, summary, locale] = await Promise.all([
          this.api.profile(),
          this.api.security(),
          this.api.locale(),
        ]);
        if (stamp !== this.revision) return false;
        if (
          !id(profile.id) ||
          summary.currentSession !== session ||
          typeof summary.restricted !== 'boolean' ||
          !locale ||
          typeof locale !== 'object' ||
          !('language' in locale) ||
          !('zone' in locale) ||
          (locale.language !== 'ar' && locale.language !== 'en') ||
          typeof locale.zone !== 'string' ||
          !locale.zone ||
          locale.language !== profile.language ||
          locale.zone !== profile.zone
        )
          throw new Error('auth.context');
        // Rechecking an unchanged account must preserve the language chosen in the header.
        const priorProfile = this.accountSnapshot();
        if (
          priorProfile?.id !== profile.id ||
          priorProfile.language !== locale.language ||
          priorProfile.zone !== locale.zone
        )
          this.i18n.account(locale.language, locale.zone);
        let next: Membership;
        let spaceDetails: SpaceDetails | null = null;
        if (summary.verified !== true) next = { kind: 'unverified' };
        else if (summary.restricted) next = { kind: 'restricted' };
        else if (profile.spaceId === null) next = { kind: 'unpaired', user: profile.id };
        else {
          if (!id(profile.spaceId)) throw new Error('space.missing');
          const space = await this.api.space();
          if (stamp !== this.revision) return false;
          if (
            space.id !== profile.spaceId ||
            typeof space.active !== 'boolean' ||
            !Array.isArray(space.partners) ||
            !space.partners.includes(profile.id) ||
            space.partners.length !== (space.active ? 2 : 1)
          )
            throw new Error('space.context');
          spaceDetails = space;
          next = {
            kind: space.active ? 'active' : 'pending',
            user: profile.id,
            space: profile.spaceId,
          };
        }
        if (
          ('user' in previous && (!('user' in next) || next.user !== previous.user)) ||
          ('space' in previous && (!('space' in next) || previous.space !== next.space)) ||
          !('user' in next)
        )
          this.lifecycle.clear();
        if ('user' in next) {
          this.accountSnapshot.set(profile);
          this.securitySnapshot.set(summary);
          this.localeSnapshot.set(locale);
          this.spaceSnapshot.set(spaceDetails);
        } else {
          this.clearSnapshots();
        }
        this.context.set(next);
        return 'user' in next;
      } catch (error) {
        if (stamp === this.revision) {
          const code = Number(status(error));
          const recoverable = code === 0 || code === 429 || code >= 500;
          if (!recoverable) {
            this.clearSnapshots();
            this.lifecycle.clear();
          } else if (!('user' in previous)) {
            this.clearSnapshots();
          }
          this.context.set({ kind: recoverable ? 'offline' : 'unavailable' });
        }
        return false;
      }
    };
    this.checks = read().finally(() => {
      if (stamp === this.revision) this.checks = undefined;
    });
    return this.checks;
  }

  async logout() {
    const userId = this.accountSnapshot()?.id;
    const result = this.lease
      ? this.api.logout().then(
          () => true,
          () => false,
        )
      : Promise.resolve(false);
    this.pendingInviteState.set(null);
    this.pendingEmailState.set('');
    if (userId) void this.checkpoints.clearForUser(userId);
    this.clear('anonymous');
    return result;
  }
}
