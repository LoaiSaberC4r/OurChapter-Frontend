import { describe, expect, it } from 'vitest';
import { accountProjection, memberProjection, visibleItems, type NavigationItem } from './access';

describe('Shell navigation scope', () => {
  it('drops the space label after a context switch or restriction', () => {
    const previous = { id: 'one', name: 'Earlier context' };
    expect(memberProjection({ kind: 'restricted' }, previous)).toEqual({ kind: 'hidden' });
    expect(memberProjection({ kind: 'active', space: 'two', user: 'b' }, previous)).toEqual({
      kind: 'hidden',
    });
    expect(memberProjection({ kind: 'active', space: 'one', user: 'a' }, previous).kind).toBe(
      'member',
    );
  });
  it('projects verified account identity for unpaired account settings without leaking space info', () => {
    const acc = { id: 'u1', displayName: '', email: 'u1@example.test' };
    expect(accountProjection({ kind: 'unpaired', user: 'u1' }, acc)).toEqual({
      kind: 'account',
      accountName: 'u1@example.test',
    });
    expect(accountProjection({ kind: 'unpaired', user: 'u2' }, acc)).toEqual({ kind: 'hidden' });
    expect(accountProjection({ kind: 'restricted' }, acc)).toEqual({ kind: 'hidden' });
  });
  const options: readonly NavigationItem[] = [
    { scope: 'member', label: 'navigation.home', path: '/library' },
    { scope: 'account', label: 'navigation.profile', path: '/app/settings/profile' },
    { scope: 'admin', label: 'admin-shell.title', path: '/operator', grant: 'jobs.manage' },
    { scope: 'admin', label: 'admin-shell.title', path: '/unguarded' },
    { scope: 'member', label: 'navigation.home', path: '//elsewhere.test' },
    { scope: 'member', label: 'navigation.home', path: '/\\elsewhere.test' },
  ];
  it('hides context links before access and when a grant is absent', () => {
    expect(visibleItems({ kind: 'hidden' }, options)).toEqual([]);
    expect(visibleItems({ kind: 'admin', grants: ['audit.read'] }, options)).toEqual([]);
  });
  it('isolates operator metadata, account scope, and member projection while filtering unsafe targets', () => {
    expect(
      visibleItems({ kind: 'admin', grants: ['jobs.manage'] }, options).map((item) => item.path),
    ).toEqual(['/operator']);
    expect(
      visibleItems({ kind: 'account', accountName: 'Alex' }, options).map((item) => item.path),
    ).toEqual(['/app/settings/profile']);
    expect(
      visibleItems({ kind: 'member', spaceName: '', membership: 'pending' }, options).map(
        (item) => item.path,
      ),
    ).toEqual(['/library', '/app/settings/profile']);
  });
});
