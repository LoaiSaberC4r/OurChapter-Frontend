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

export type ShellAccess =
  | { readonly kind: 'hidden' }
  | {
      readonly kind: 'member';
      readonly membership: 'active' | 'pending';
      readonly spaceName: string;
    }
  | { readonly kind: 'admin'; readonly grants: readonly string[] };
export interface NavigationItem {
  readonly path: string;
  readonly label: MessageKey;
  readonly scope: 'member' | 'admin';
  readonly grant?: string;
  readonly primary?: boolean;
}
export function visibleItems(access: ShellAccess, items: readonly NavigationItem[]) {
  return items.filter((item) => {
    if (!/^\/(?!\/)/.test(item.path) || item.path.includes('\\')) return false;
    switch (access.kind) {
      case 'hidden':
        return false;
      case 'member':
        return item.scope === 'member' && !item.grant;
      case 'admin':
        return item.scope === 'admin' && !!item.grant && access.grants.includes(item.grant);
    }
  });
}
