import type { MessageKey } from '@core/i18n/i18n';
import type { Membership } from '@core/auth/session';

export function memberProjection(
  membership: Membership,
  space: { readonly id: string; readonly name: string },
): ShellAccess {
  if (
    (membership.kind === 'active' || membership.kind === 'pending') &&
    membership.space === space.id
  ) {
    return { kind: 'member', membership: membership.kind, spaceName: space.name };
  }
  return { kind: 'hidden' };
}

export function accountProjection(
  membership: Membership,
  account: { readonly id: string; readonly displayName: string; readonly email: string },
): ShellAccess {
  if ('user' in membership && membership.user === account.id) {
    return {
      kind: 'account',
      accountName: account.displayName.trim() || account.email,
    };
  }
  return { kind: 'hidden' };
}

export type ShellAccess =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'account'; readonly accountName: string }
  | {
      readonly kind: 'member';
      readonly membership: 'active' | 'pending';
      readonly spaceName: string;
    }
  | { readonly kind: 'admin'; readonly grants: readonly string[] };

export type WorkspaceNavIcon =
  | 'home'
  | 'memories'
  | 'categories'
  | 'media'
  | 'books'
  | 'journey'
  | 'inbox'
  | 'capsules'
  | 'recovery'
  | 'space'
  | 'profile'
  | 'security'
  | 'onboarding';

export interface NavigationItem {
  readonly path: string;
  readonly label: MessageKey;
  readonly scope: 'member' | 'account' | 'admin';
  readonly grant?: string;
  readonly primary?: boolean;
  readonly icon?: WorkspaceNavIcon;
}

export function visibleItems(access: ShellAccess, items: readonly NavigationItem[]) {
  return items.filter((item) => {
    if (!/^\/(?!\/)/.test(item.path) || item.path.includes('\\')) return false;
    switch (access.kind) {
      case 'hidden':
        return false;
      case 'account':
        return item.scope === 'account' && !item.grant;
      case 'member':
        return (item.scope === 'member' || item.scope === 'account') && !item.grant;
      case 'admin':
        return item.scope === 'admin' && !!item.grant && access.grants.includes(item.grant);
    }
  });
}
