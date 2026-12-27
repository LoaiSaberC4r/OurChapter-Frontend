import { request, type Page } from '@playwright/test';
import './session';
type Actor = 'founder' | 'partner' | 'outsider';
function inputs(who: Actor) {
  const env = process.env;
  const password = env['OC_FIXTURE_PASSWORD'];
  const fixture = env['OC_FIXTURE_ID'];
  if (!password || !fixture || !/^[a-f0-9]{32}$/.test(fixture))
    throw new Error('Run the disposable live fixture first.');
  return { email: who + '-' + fixture + '@example.test', password };
}
export async function liveFormLogin(page: Page, who: Actor) {
  const credentials = inputs(who);
  await page.getByTestId('login-email').fill(credentials.email);
  await page.getByTestId('login-password').fill(credentials.password);
  await page.getByTestId('login-submit').click();
}
export async function liveLogin(page: Page, who: Actor) {
  if (!page.url().startsWith('http://localhost:4200/')) await page.goto('/');
  await page.waitForFunction(() => !!window.ocProof);
  if (!(await page.evaluate((body) => window.ocProof.login(body), inputs(who))))
    throw new Error('Disposable sign-in denied');
  const { OC_BOOK: book, OC_MEDIA: media, OC_MEMORY: memory } = process.env;
  if (!book || !media || !memory) throw new Error('Missing fixture resource IDs');
  return { book, media, memory };
}
export async function liveLogout(page: Page) {
  if (!(await page.evaluate(() => window.ocProof.logout())))
    throw new Error('Server sign-out failed');
}
export async function liveRequest(who: Actor) {
  const baseURL = 'http://localhost:4200';
  const auth = await request.newContext({ baseURL });
  try {
    const result = await auth.post('/api/v1/auth/login', { data: inputs(who), maxRedirects: 0 });
    if (!result.ok()) throw new Error('Disposable sign-in unavailable');
    const body: unknown = await result.json();
    if (
      !body ||
      typeof body !== 'object' ||
      !('accessToken' in body) ||
      typeof body.accessToken !== 'string'
    )
      throw new Error('No token');
    return request.newContext({
      baseURL,
      extraHTTPHeaders: { Authorization: 'Bearer ' + body.accessToken },
      maxRedirects: 0,
    });
  } finally {
    await auth.dispose();
  }
}
