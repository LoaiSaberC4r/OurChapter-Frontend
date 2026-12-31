import type { Page } from '@playwright/test';
declare global {
  interface Window {
    ocProof: {
      login(body: { email: string; password: string }): Promise<boolean>;
      logout(): Promise<boolean>;
      refresh(): Promise<boolean>;
      revalidate(): Promise<boolean>;
      cooperate(epoch: string): Promise<boolean>;
      epoch(): string | null;
      state(): string;
      context(): string;
      navigate(path: string): Promise<boolean>;
      read(): Promise<boolean>;
    };
  }
}
export const sessionId = '10000000-0000-4000-9000-000000000001';
export const userId = '10000000-0000-4000-9000-000000000002';
export const spaceId = '10000000-0000-4000-9000-000000000003';
export const pair = (generation = 1) => ({
  accessToken: 'access-test-' + generation,
  refreshToken: 'refresh-test-' + generation,
  sessionId,
  expires: new Date(Date.now() + 600000).toISOString(),
});
export async function mockAccount(page: Page) {
  const locale = { language: 'en', zone: 'UTC' };
  const fixtures: Record<string, unknown> = {
    'auth/login': pair(),
    account: { id: userId, spaceId, ...locale },
    'account/security': { verified: true, currentSession: sessionId, restricted: false },
    'me/permissions': { isAdmin: false, permissions: [] },
    'me/features': { generation: true, import: true, bulk: true },
    locale,
    space: {
      id: spaceId,
      partners: [userId, '10000000-0000-4000-9000-000000000004'],
      active: true,
    },
  };
  for (const [path, json] of Object.entries(fixtures))
    await page.route('**/api/v1/' + path, (route) => route.fulfill({ json }));
  await page.route('**/api/v1/auth/logout', (route) => route.fulfill({ status: 200, body: '' }));
}
export async function mockLogin(page: Page) {
  await mockAccount(page);
  await page.waitForFunction(() => !!window.ocProof);
  const authorized = await page.evaluate(() =>
    window.ocProof.login({ email: 'synthetic@example.test', password: crypto.randomUUID() }),
  );
  if (!authorized) throw new Error('Fixture failed authorization');
}
