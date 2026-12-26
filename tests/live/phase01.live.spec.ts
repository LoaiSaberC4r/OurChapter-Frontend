import { createHmac, randomBytes } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { liveLogin, liveLogout, liveRequest } from '../fixtures/live';

// Valid 80x80 uncompressed PNG generated in memory for real ClamAV + FFmpeg pipeline.
function solidPng(width = 80, height = 80): Buffer {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const byte of buf) c = (crcTable[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2; // RGB
  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      raw[rowStart + 1 + x * 3] = 114;
      raw[rowStart + 2 + x * 3] = 84;
      raw[rowStart + 3 + x * 3] = 72;
    }
  }
  // Minimal zlib stored-block wrapper
  const blocks: Buffer[] = [Buffer.from([0x78, 0x01])];
  for (let off = 0; off < raw.length; off += 65535) {
    const slice = raw.subarray(off, Math.min(raw.length, off + 65535));
    const last = off + slice.length >= raw.length ? 1 : 0;
    const hdr = Buffer.alloc(5);
    hdr[0] = last;
    hdr.writeUInt16LE(slice.length, 1);
    hdr.writeUInt16LE(~slice.length & 0xffff, 3);
    blocks.push(hdr, slice);
  }
  let s1 = 1;
  let s2 = 0;
  for (const b of raw) {
    s1 = (s1 + b) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = Buffer.alloc(4);
  adler.writeUInt32BE(((s2 << 16) | s1) >>> 0, 0);
  blocks.push(adler);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', Buffer.concat(blocks)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function base32ToBytes(input: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = input.replace(/[^A-Z2-7]/gi, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function computeTotp(base32Secret: string, timeStepOffset = 0): string {
  const counter = Math.floor(Date.now() / 1000 / 30) + timeStepOffset;
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter), 0);
  const digest = createHmac('sha1', base32ToBytes(base32Secret)).update(msg).digest();
  const offset = (digest[digest.length - 1] ?? 0) & 0x0f;
  const code =
    (((digest[offset] ?? 0) & 0x7f) << 24) |
    (((digest[offset + 1] ?? 0) & 0xff) << 16) |
    (((digest[offset + 2] ?? 0) & 0xff) << 8) |
    ((digest[offset + 3] ?? 0) & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

function fixtureEnv() {
  const id = process.env['OC_FIXTURE_ID'];
  const helperUrl = process.env['OC_FIXTURE_HELPER_URL'];
  const helperKey = process.env['OC_FIXTURE_HELPER_KEY'];
  if (!id || !helperUrl || !helperKey) {
    throw new Error('Run tests through scripts/live.ps1 so disposable helper env vars exist.');
  }
  return { id, helperUrl, helperKey };
}

async function waitProofInfo(
  api: APIRequestContext,
  email: string,
  kind: 'code' | 'invite',
  previous?: string,
): Promise<{ proof: string; url: string | null }> {
  const { helperUrl, helperKey } = fixtureEnv();
  const prevParam = previous ? `&prev=${encodeURIComponent(previous)}` : '';
  for (let attempt = 0; attempt < 40; attempt++) {
    const res = await api.get(
      `${helperUrl}proof?email=${encodeURIComponent(email)}&kind=${kind}${prevParam}`,
      {
        headers: { 'X-Fixture-Key': helperKey },
      },
    );
    if (res.ok()) {
      const data = (await res.json()) as { proof: string; url?: string | null };
      if (data.proof && data.proof !== previous)
        return { proof: data.proof, url: data.url ?? null };
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for offline outbox ${kind} proof`);
}

async function waitProof(
  api: APIRequestContext,
  email: string,
  kind: 'code' | 'invite',
  previous?: string,
): Promise<string> {
  return (await waitProofInfo(api, email, kind, previous)).proof;
}

async function expireInvitation(api: APIRequestContext, email: string) {
  const { helperUrl, helperKey } = fixtureEnv();
  const res = await api.post(`${helperUrl}expire-invitation?email=${encodeURIComponent(email)}`, {
    headers: { 'X-Fixture-Key': helperKey },
  });
  expect(res.ok()).toBe(true);
}

function syntheticEmail(prefix: string): string {
  const { id } = fixtureEnv();
  return `${prefix}-${randomBytes(4).toString('hex')}-${id}@example.test`;
}

async function uiLogin(page: Page, email: string, password: string) {
  await page.goto('/auth/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
}

async function spaNavigate(page: Page, path: string) {
  const current = new URL(page.url()).pathname;
  if (current !== path) {
    await page.waitForFunction(() => !!window.ocProof);
    const ok = await page.evaluate((target) => window.ocProof.navigate(target), path);
    expect(ok, `SPA navigate to ${path}`).toBe(true);
  }
  await expect(page).toHaveURL(new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'));
}

async function registerAndVerify(
  page: Page,
  api: APIRequestContext,
  email: string,
  password: string,
): Promise<string> {
  await page.goto('/auth/register');
  await page.getByTestId('register-email').fill(email);
  await page.getByTestId('register-password').fill(password);
  await page.getByTestId('register-confirm').fill(password);
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/auth\/verify/);
  const code = await waitProof(api, email, 'code');
  await page.getByTestId('verify-code').fill(code);
  await page.getByTestId('verify-submit').click();
  await expect(page).toHaveURL(/\/auth\/login/);
  return code;
}

const suiteStart = Date.now();

test.describe('Phase 01 Real Backend E2E Acceptance', () => {
  test('E2E-01..07 & E2E-14 & E2E-15: register, verify, onboarding with real validated photo, invite lifecycle using backend /invite#token=... link (cancel, reject, resend, expire, accept), shared workspace, tenant isolation, and Arabic RTL', async ({
    browser,
    request,
  }) => {
    const passwordA = 'AlphaChapterPass!2026';
    const passwordB = 'BetaChapterPass!2026';
    const passwordC = 'GammaChapterPass!2026';
    const emailA = syntheticEmail('phase01-a');
    const emailB = syntheticEmail('phase01-b');
    const emailC = syntheticEmail('phase01-c');

    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const ctxC = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();
    const pageC = await ctxC.newPage();

    try {
      // E2E-01: Register & verify User A and User B through UI
      await registerAndVerify(pageA, request, emailA, passwordA);
      await registerAndVerify(pageB, request, emailB, passwordB);
      await registerAndVerify(pageC, request, emailC, passwordC);

      // E2E-02: Login User A -> lands on /onboarding (unpaired), verify token refresh & revalidation
      await uiLogin(pageA, emailA, passwordA);
      await expect(pageA).toHaveURL(/\/onboarding$/);
      await pageA.waitForFunction(() => !!window.ocProof);
      expect(await pageA.evaluate(() => window.ocProof.refresh())).toBe(true);
      expect(await pageA.evaluate(() => window.ocProof.revalidate())).toBe(true);

      // E2E-03: Couple Space Onboarding with real scanned PNG upload
      await pageA.getByTestId('onboarding-name').fill('Nadia & Tariq');
      await pageA.getByTestId('onboarding-story').fill('Our first chapter together.');
      await pageA.getByTestId('onboarding-next').click();

      await pageA.locator('oc-picker input[type="file"]').setInputFiles({
        name: 'couple.png',
        mimeType: 'image/png',
        buffer: solidPng(),
      });
      // Wait for real embedded FFmpeg worker processing to mark photo ready
      await expect(pageA.getByTestId('onboarding-next')).toBeEnabled({ timeout: 45_000 });
      await pageA.getByTestId('onboarding-next').click();

      await pageA.getByTestId('onboarding-since').fill('2021-03-15');
      await pageA.getByTestId('onboarding-color').fill('#725448');
      await pageA.getByTestId('onboarding-next').click();

      await pageA.getByTestId('onboarding-create').click();
      await expect(pageA.getByTestId('onboarding-success')).toBeVisible({ timeout: 15_000 });

      // Prevent duplicate onboarding -> go to workspace
      await pageA.getByTestId('onboarding-enter-workspace').click();
      await expect(pageA).toHaveURL(/\/app\/home$/);
      await expect(pageA.getByTestId('membership-badge')).toContainText(/Pending/i);

      // E2E-14: Empty dashboard states verified on newly created space
      await expect(pageA.getByTestId('memories-section')).toContainText(/No memories yet/i);
      await expect(pageA.getByTestId('books-section')).toContainText(/No custom memory books/i);

      // E2E-07: Send invitation -> cancel -> cancelled token rejected on B
      await pageA.getByTestId('invite-email').fill(emailB);
      await pageA.getByTestId('invite-send').click();
      await expect(pageA.locator('oc-partner-invitation-panel')).toContainText(/Invitation sent/i);
      const cancelledToken = await waitProof(request, emailB, 'invite');
      await pageA.getByTestId('invite-cancel').click();
      await pageA.locator('dialog[open] button.danger').click();
      await expect(pageA.locator('oc-partner-invitation-panel')).toContainText(/cancelled/i);

      // User B signs in and tries cancelled token (via compatible /invite/:token route) -> denied
      await uiLogin(pageB, emailB, passwordB);
      await expect(pageB).toHaveURL(/\/onboarding$/);
      await pageB.evaluate(
        (target) => window.ocProof.navigate(target),
        `/invite/${cancelledToken}`,
      );
      await expect(pageB).toHaveURL(/\/invite$/);
      await pageB.getByTestId('invite-accept').click();
      await expect(pageB.getByRole('alert').first()).toBeVisible();

      // E2E-07: Send new invitation -> B rejects -> refresh founder state -> cannot reuse rejected token
      await pageA.getByTestId('invite-email').fill(emailB);
      await pageA.getByTestId('invite-send').click();
      await expect(pageA.locator('oc-partner-invitation-panel')).toContainText(/Invitation sent/i);
      const rejectedToken = await waitProof(request, emailB, 'invite', cancelledToken);
      await pageB.evaluate((target) => window.ocProof.navigate(target), `/invite/${rejectedToken}`);
      await expect(pageB).toHaveURL(/\/invite$/);
      await pageB.getByTestId('invite-reject').click();
      await pageB.locator('dialog[open] button.danger').click();
      await expect(pageB.locator('oc-invite-landing-page')).toContainText(/declined/i);

      // Revalidate founder's invitation state after partner rejection before sending another invitation
      await pageA.getByTestId('dashboard-refresh').click();
      await expect(pageA.getByTestId('invite-email')).toBeVisible({ timeout: 15_000 });

      // E2E-07: Send -> expire -> expired token fails -> resend invalidates old -> B accepts fresh backend /invite#token=... link
      await pageA.getByTestId('invite-email').fill(emailB);
      await pageA.getByTestId('invite-send').click();
      await expect(pageA.locator('oc-partner-invitation-panel')).toContainText(/Invitation sent/i);
      const expiredToken = await waitProof(request, emailB, 'invite', rejectedToken);
      await expireInvitation(request, emailB);
      await pageB.evaluate((target) => window.ocProof.navigate(target), `/invite/${expiredToken}`);
      await expect(pageB).toHaveURL(/\/invite$/);
      await pageB.getByTestId('invite-accept').click();
      await expect(pageB.getByRole('alert').first()).toBeVisible();

      // Resend replaces old link with fresh valid token and backend fragment URL
      await pageA.getByTestId('invite-resend').click();
      await pageA.locator('dialog[open] button.oc-btn:not(.secondary):not(.ghost)').last().click();
      await expect(pageA.locator('oc-partner-invitation-panel')).toContainText(
        /new invitation link was sent/i,
      );
      const activeInvite = await waitProofInfo(request, emailB, 'invite', expiredToken);
      const activeToken = activeInvite.proof;
      const inviteUrlStr = activeInvite.url ?? '';
      expect(inviteUrlStr).toContain('/invite#token=');
      const parsedInviteUrl = new URL(inviteUrlStr);
      const backendPathWithFragment = parsedInviteUrl.pathname + parsedInviteUrl.hash;
      expect(backendPathWithFragment).toBe(`/invite#token=${activeToken}`);

      // E2E-06: Third unrelated account C cannot accept B's invitation token
      await uiLogin(pageC, emailC, passwordC);
      await expect(pageC).toHaveURL(/\/onboarding$/);
      await pageC.evaluate((target) => window.ocProof.navigate(target), `/invite/${activeToken}`);
      await expect(pageC).toHaveURL(/\/invite$/);
      await pageC.getByTestId('invite-accept').click();
      await expect(pageC.getByRole('alert').first()).toBeVisible();

      // E2E-04 & E2E-05: User B logs out, opens ACTUAL backend-generated /invite#token=... link,
      // verifies fragment is scrubbed from browser history, signs in via invite handoff, accepts -> active couple space!
      await liveLogout(pageB);
      await pageB.goto(backendPathWithFragment);
      await expect(pageB.getByTestId('invite-go-login')).toBeVisible();
      expect(await pageB.evaluate(() => window.location.hash)).toBe('');
      expect(await pageB.evaluate(() => window.location.pathname)).toBe('/invite');
      await pageB.getByTestId('invite-go-login').click();
      await expect(pageB).toHaveURL(/\/auth\/login$/);
      await pageB.getByTestId('login-email').fill(emailB);
      await pageB.getByTestId('login-password').fill(passwordB);
      await pageB.getByTestId('login-submit').click();
      await expect(pageB).toHaveURL(/\/invite$/);
      expect(await pageB.evaluate(() => window.location.hash)).toBe('');
      await pageB.getByTestId('invite-accept').click();
      await expect(pageB).toHaveURL(/\/app\/home$/, { timeout: 15_000 });
      await expect(pageB.getByTestId('membership-badge')).toContainText(/Active/i);
      await expect(pageB.getByTestId('couple-overview')).toContainText('Nadia & Tariq');

      await pageA.getByTestId('dashboard-refresh').click();
      await expect(pageA.getByTestId('membership-badge')).toContainText(/Active/i);

      // E2E-15: Switch to Arabic RTL live on workspace
      await pageB.getByTestId('language').click();
      await expect(pageB.locator('html')).toHaveAttribute('dir', 'rtl');
      await expect(pageB.locator('html')).toHaveAttribute('lang', 'ar');
      await expect(pageB.getByTestId('couple-overview')).toContainText('Nadia & Tariq');

      await liveLogout(pageA);
      await liveLogout(pageB);
      await liveLogout(pageC);
    } finally {
      await ctxA.close();
      await ctxB.close();
      await ctxC.close();
    }
  });

  test('E2E-08, E2E-09, E2E-10, E2E-14 (populated), and E2E-06 (cross-tenant API denial): profile settings, couple settings, concurrent 409 conflict, populated dashboard', async ({
    browser,
  }) => {
    const ctxFounder = await browser.newContext();
    const ctxPartner = await browser.newContext();
    const pageFounder = await ctxFounder.newPage();
    const pagePartner = await ctxPartner.newPage();

    try {
      // Seeded couple (founder + partner) already has a real memory & book
      await liveLogin(pageFounder, 'founder');
      await liveLogin(pagePartner, 'partner');

      // E2E-14: Populated dashboard renders real seeded memory & book
      await spaNavigate(pageFounder, '/app/home');
      await expect(pageFounder.getByTestId('couple-overview')).toContainText('Fixture');
      await expect(pageFounder.getByTestId('memories-section')).toContainText('Fixture');
      await expect(pageFounder.getByTestId('books-section')).toContainText('Fixture');

      // E2E-06: Outsider account cannot access founder's space/memory via backend API
      const outsiderApi = await liveRequest('outsider');
      try {
        const res = await outsiderApi.get(`/api/v1/memories/${process.env['OC_MEMORY']}`);
        expect([403, 404]).toContain(res.status());
      } finally {
        await outsiderApi.dispose();
      }

      // E2E-08: Profile settings update & persistence across SPA navigation
      await spaNavigate(pageFounder, '/app/settings/profile');
      await pageFounder.getByTestId('profile-display-name').fill('Founder Display');
      await pageFounder.getByTestId('profile-zone').selectOption('Africa/Cairo');
      await pageFounder.getByTestId('profile-notify-email').click();
      await pageFounder.getByTestId('profile-save').click();
      await expect(pageFounder.locator('oc-profile-settings-page')).toContainText(/updated/i);

      // Re-open profile settings to verify persisted backend state
      await spaNavigate(pageFounder, '/app/home');
      await spaNavigate(pageFounder, '/app/settings/profile');
      await expect(pageFounder.getByTestId('profile-display-name')).toHaveValue('Founder Display');
      await expect(pageFounder.getByTestId('profile-zone')).toHaveValue('Africa/Cairo');

      // E2E-09 & E2E-10: Both founder and partner open Couple Space Settings at the same version
      await spaNavigate(pageFounder, '/app/settings/space');
      await spaNavigate(pagePartner, '/app/settings/space');
      await expect(pageFounder.getByTestId('space-name')).toBeVisible();
      await expect(pagePartner.getByTestId('space-name')).toBeVisible();

      // Founder saves first -> succeeds and bumps version
      await pageFounder.getByTestId('space-name').fill('Founder Shared Title');
      await pageFounder.getByTestId('space-story').fill('Updated by founder.');
      await pageFounder.getByTestId('space-save').click();
      await expect(pageFounder.locator('oc-space-settings-page')).toContainText(/saved/i);

      // Partner attempts to save stale version -> triggers 409 conflict diff UI
      await pagePartner.getByTestId('space-name').fill('Partner Winning Title');
      await pagePartner.getByTestId('space-save').click();
      await expect(pagePartner.getByTestId('space-conflict')).toBeVisible();
      await expect(pagePartner.getByTestId('space-conflict')).toContainText('Founder Shared Title');
      await expect(pagePartner.getByTestId('space-conflict')).toContainText(
        'Partner Winning Title',
      );

      // Partner explicitly retries draft against latest version -> succeeds and visible to Founder
      await pagePartner.getByTestId('conflict-retry').click();
      await expect(pagePartner.getByTestId('space-conflict')).toHaveCount(0);

      await spaNavigate(pageFounder, '/app/home');
      await expect(pageFounder.getByTestId('couple-overview')).toContainText(
        'Partner Winning Title',
      );

      await liveLogout(pageFounder);
      await liveLogout(pagePartner);
    } finally {
      await ctxFounder.close();
      await ctxPartner.close();
    }
  });

  test('E2E-11, E2E-12, E2E-13: TOTP setup, 2FA + recovery code login, TOTP disable, session revocation, cross-tab logout, and password recovery', async ({
    browser,
    request,
  }) => {
    // Respect the backend's 30 req/min anonymous /api/v1/auth fixed-window rate limiter across the full live suite.
    const elapsed = Date.now() - suiteStart;
    if (elapsed < 62_000) {
      await new Promise((r) => setTimeout(r, 62_000 - elapsed));
    }
    const email = syntheticEmail('phase01-sec');
    const initialPassword = 'InitialSecPassword!2026';
    const resetPassword = 'ResetSecPassword!2026';

    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    try {
      const verifyCode = await registerAndVerify(page, request, email, initialPassword);
      await uiLogin(page, email, initialPassword);
      await expect(page).toHaveURL(/\/onboarding$/);

      // E2E-11: Open Security Settings -> Setup & Enable TOTP
      await spaNavigate(page, '/app/settings/security');
      await expect(page.getByTestId('totp-status-badge')).toBeVisible();
      await page.getByTestId('totp-setup-password').fill(initialPassword);
      await page.getByTestId('totp-setup-start').click();
      await expect(page.getByTestId('totp-enrollment')).toBeVisible();

      const rawSecret = (await page.getByTestId('totp-manual-key').innerText()).replace(/\s+/g, '');
      expect(rawSecret.length).toBeGreaterThanOrEqual(16);

      await page.getByTestId('totp-enable-code').fill(computeTotp(rawSecret));
      await page.getByTestId('totp-enable-submit').click();

      await expect(page.getByTestId('recovery-codes-panel')).toBeVisible();
      const codes = await page.getByTestId('recovery-codes-list').locator('li').allInnerTexts();
      expect(codes).toHaveLength(10);

      // Acknowledge recovery codes -> redirected to /auth/login
      await page.getByTestId('finish-recovery-codes').click();
      await expect(page).toHaveURL(/\/auth\/login$/);

      // Wrong password still fails neutrally without disclosing 2FA status
      await uiLogin(page, email, 'WrongSecPassword!2026');
      await expect(page).toHaveURL(/\/auth\/login$/);
      await expect(page.getByRole('alert').first()).toBeVisible();

      // Valid primary credentials on a 2FA-enabled account navigate automatically to /auth/2fa
      await uiLogin(page, email, initialPassword);
      await expect(page).toHaveURL(/\/auth\/2fa$/);
      await page.getByTestId('twofa-code').fill(computeTotp(rawSecret));
      await page.getByTestId('twofa-submit').click();
      await expect(page).toHaveURL(/\/onboarding$/);

      // E2E-12: Multi-tab session cooperation & cross-tab logout
      const secondTab = await ctx.newPage();
      await secondTab.goto('/');
      await secondTab.waitForFunction(() => !!window.ocProof);
      const epoch = await page.evaluate(() => window.ocProof.epoch());
      if (epoch) {
        expect(await secondTab.evaluate((e) => window.ocProof.cooperate(e), epoch)).toBe(true);
      }

      // Sign out from Security Settings -> revoke all sessions
      await spaNavigate(page, '/app/settings/security');
      await expect(page.getByTestId('sessions-section')).toBeVisible();
      await expect(page.getByTestId('security-history')).toBeVisible();
      await page.getByTestId('revoke-all-sessions').click();
      await page.locator('dialog[open] button.danger').click();
      await expect(page).toHaveURL(/\/auth\/login$/);
      if (epoch) {
        await expect
          .poll(() => secondTab.evaluate(() => window.ocProof.state()))
          .toBe('reauth-required');
      }
      await secondTab.close();

      // Sign in using a single-use recovery code via /auth/2fa
      const firstCode = codes[0]?.trim() ?? '';
      const secondCode = codes[1]?.trim() ?? '';
      expect(firstCode.length).toBeGreaterThan(0);
      expect(secondCode.length).toBeGreaterThan(0);
      await page.goto('/auth/login');
      await page.getByTestId('login-email').fill(email);
      await page.getByTestId('login-password').fill(initialPassword);
      await page.getByTestId('login-to-2fa').click();
      await page.getByRole('tab').nth(1).click();
      await page.getByTestId('twofa-code').fill(firstCode);
      await page.getByTestId('twofa-submit').click();
      await expect(page).toHaveURL(/\/onboarding$/);

      // Disable TOTP using password + recovery code via Recover Second Factor
      await spaNavigate(page, '/app/settings/security');
      await page.getByTestId('recover-password').fill(initialPassword);
      await page.getByTestId('recover-code').fill(secondCode);
      await page.getByTestId('recover-factor-submit').click();
      await page.locator('dialog[open] button.danger').click();
      await expect(page).toHaveURL(/\/auth\/login$/);

      // E2E-13: Password recovery flow -> authenticate with new password
      await page.goto('/auth/reset');
      await page.getByTestId('reset-request-email').fill(email);
      await page.getByTestId('reset-request-submit').click();
      const resetCode = await waitProof(request, email, 'code', verifyCode);
      await page.getByTestId('reset-code').fill(resetCode);
      await page.getByTestId('reset-new-password').fill(resetPassword);
      await page.getByTestId('reset-confirm-password').fill(resetPassword);
      await page.getByTestId('reset-confirm-submit').click();
      await expect(page).toHaveURL(/\/auth\/login$/);

      // Authenticate with new password (2FA now disabled) & test password change
      await uiLogin(page, email, resetPassword);
      await expect(page).toHaveURL(/\/onboarding$/);
      const finalPassword = 'FinalSecPassword!2026';
      await spaNavigate(page, '/app/settings/security');
      await page.getByTestId('sec-current-password').fill(resetPassword);
      await page.getByTestId('sec-new-password').fill(finalPassword);
      await page.getByTestId('sec-confirm-password').fill(finalPassword);
      await page.getByTestId('password-change-submit').click();
      await expect(page).toHaveURL(/\/auth\/login$/);

      await uiLogin(page, email, finalPassword);
      await expect(page).toHaveURL(/\/onboarding$/);
      await liveLogout(page);
    } finally {
      await ctx.close();
    }
  });
});
