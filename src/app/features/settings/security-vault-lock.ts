import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { LucideShieldCheck, LucideShieldOff } from '@lucide/angular';
import { I18n, TranslatePipe, type MessageKey } from '@core/i18n/i18n';
import type { DeviceSessionModel, SecuritySummaryModel } from '@domains/account/index';
import { LivingText } from '@shared/typography/living-text';

export type VaultSectionId = 'password' | 'totp' | 'sessions' | 'history';

interface SessionOrb {
  readonly id: string;
  readonly cx: string;
  readonly cy: string;
  readonly current: boolean;
  readonly highlighted: boolean;
}

@Component({
  selector: 'oc-security-vault-lock',
  imports: [TranslatePipe, LucideShieldCheck, LucideShieldOff, LivingText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="vault-hero"
      [class.alert-state]="hasSignals()"
      [attr.aria-label]="'settings.securityTitle' | t"
    >
      <div class="vault-top">
        <div class="dial-wrap" aria-hidden="true">
          <svg class="vault-svg" viewBox="0 0 220 220">
            <!-- Outer Orbit Ring: Active Connected Devices -->
            <g class="ring-outer">
              <circle
                cx="110"
                cy="110"
                r="92"
                fill="none"
                stroke="rgba(224,231,255,0.22)"
                stroke-width="1.5"
                stroke-dasharray="5 6"
              />
              @for (orb of sessionOrbs(); track orb.id) {
                @if (orb.highlighted || orb.current) {
                  <circle
                    [attr.cx]="orb.cx"
                    [attr.cy]="orb.cy"
                    [attr.r]="orb.highlighted ? 13 : 9.5"
                    [attr.fill]="orb.current ? 'rgba(110,231,183,0.28)' : 'rgba(196,181,253,0.34)'"
                  />
                }
                <circle
                  class="device-orb"
                  [attr.cx]="orb.cx"
                  [attr.cy]="orb.cy"
                  [attr.r]="orb.highlighted ? 7 : orb.current ? 5.5 : 4.2"
                  [attr.fill]="orb.current ? '#6ee7b7' : orb.highlighted ? '#fde68a' : '#e0e7ff'"
                />
              }
            </g>

            <!-- Middle Ring: Two-Factor Authentication Lock -->
            <g class="ring-middle" [class.engaged]="summary().twoFactor">
              <circle
                cx="110"
                cy="110"
                r="66"
                fill="none"
                [attr.stroke]="summary().twoFactor ? '#6ee7b7' : 'rgba(165,180,252,0.5)'"
                [attr.stroke-width]="summary().twoFactor ? 3 : 2"
                [attr.stroke-dasharray]="summary().twoFactor ? '48 8 18 8' : '26 20'"
                stroke-linecap="round"
              />
            </g>

            <!-- Inner Core: Verified Identity & Signals Shield -->
            <circle
              cx="110"
              cy="110"
              r="40"
              [attr.fill]="hasSignals() ? 'rgba(245,158,11,0.18)' : 'rgba(67,56,202,0.32)'"
              [attr.stroke]="hasSignals() ? '#fbbf24' : '#a5b4fc'"
              stroke-width="1.8"
              class="core-pulse"
            />
            <path
              d="M110 88 L127 95 V111 C127 123 119 131 110 135 C101 131 93 123 93 111 V95 Z"
              fill="none"
              [attr.stroke]="hasSignals() ? '#fde68a' : summary().twoFactor ? '#6ee7b7' : '#e0e7ff'"
              stroke-width="2.2"
              stroke-linejoin="round"
            />
            @if (summary().twoFactor) {
              <path
                d="M103 111 L108 116 L118 105"
                fill="none"
                stroke="#6ee7b7"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            } @else {
              <circle cx="110" cy="111" r="3.5" fill="#e0e7ff" />
            }
          </svg>
        </div>

        <div class="vault-info">
          <span class="vault-kicker">{{ 'settings.vaultKicker' | t }}</span>
          <oc-living-text
            class="vault-posture"
            variant="handwritten"
            reveal="ink"
            [replayKey]="summary().twoFactor ? 2 : 1"
            [text]="postureKey() | t"
          />

          <div class="status-pills">
            @if (summary().verified) {
              <span class="pill ok">
                <svg lucideShieldCheck [size]="15" aria-hidden="true"></svg>
                {{ 'settings.securityStatusVerified' | t }}
              </span>
            }
            <span class="pill" [class.ok]="summary().twoFactor" data-testid="totp-status-badge">
              @if (summary().twoFactor) {
                <svg lucideShieldCheck [size]="15" aria-hidden="true"></svg>
                {{ 'settings.securityStatus2faOn' | t }}
              } @else {
                <svg lucideShieldOff [size]="15" aria-hidden="true"></svg>
                {{ 'settings.securityStatus2faOff' | t }}
              }
            </span>
          </div>

          @if (summary().twoFactor) {
            <span class="recovery-meta" data-testid="recovery-codes-remaining">
              {{ 'settings.securityRecoveryCount' | t: { count: recoveryCount() } }}
            </span>
          }

          <div class="ring-legend">
            <span>{{ 'settings.vaultDeviceOrbitCount' | t: { count: deviceCount() } }}</span>
          </div>
        </div>
      </div>

      <nav class="vault-rail" [attr.aria-label]="'settings.vaultRailAria' | t">
        <button type="button" class="rail-btn" (click)="jumpTo.emit('password')">
          {{ 'settings.passwordSectionTitle' | t }}
        </button>
        <button type="button" class="rail-btn" (click)="jumpTo.emit('totp')">
          {{ 'settings.totpSectionTitle' | t }}
        </button>
        <button type="button" class="rail-btn" (click)="jumpTo.emit('sessions')">
          {{ 'settings.sessionsTitle' | t }}
        </button>
        <button type="button" class="rail-btn" (click)="jumpTo.emit('history')">
          {{ 'settings.historyTitle' | t }}
        </button>
      </nav>
    </section>
  `,
  styleUrl: './security-vault-lock.scss',
})
export class SecurityVaultLock {
  private readonly i18n = inject(I18n);

  readonly summary = input.required<SecuritySummaryModel>();
  readonly sessions = input<readonly DeviceSessionModel[]>([]);
  readonly highlightedSessionId = input('');

  readonly jumpTo = output<VaultSectionId>();

  protected readonly hasSignals = computed(() => this.summary().signals.length > 0);
  protected readonly recoveryCount = computed(() => {
    const n = Number(this.summary().recoveryCodes);
    return Number.isFinite(n) ? n : 0;
  });
  protected readonly deviceCount = computed(() => this.i18n.number(this.sessions().length));

  protected readonly postureKey = computed<MessageKey>(() => {
    if (this.hasSignals()) return 'settings.vaultPostureAlert';
    if (this.summary().twoFactor) return 'settings.vaultPostureLocked';
    return 'settings.vaultPostureInvite2fa';
  });

  protected readonly sessionOrbs = computed<readonly SessionOrb[]>(() => {
    const list = this.sessions().slice(0, 12);
    const total = Math.max(list.length, 1);
    const activeId = this.highlightedSessionId();
    return list.map((item, idx) => {
      const angle = (idx / total) * Math.PI * 2 - Math.PI / 2;
      const cx = (110 + 92 * Math.cos(angle)).toFixed(1);
      const cy = (110 + 92 * Math.sin(angle)).toFixed(1);
      return {
        id: item.id,
        cx,
        cy,
        current: item.current,
        highlighted: activeId === item.id,
      };
    });
  });
}
