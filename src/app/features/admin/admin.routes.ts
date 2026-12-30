import type { Routes } from '@angular/router';
import { authorize, type RouteInfo } from '@core/auth/guards';
import type { AdminPermission } from '@core/auth/permissions';
import type { MessageKey } from '@core/i18n/i18n';

function adminRoute(
  path: string,
  title: MessageKey,
  grant: AdminPermission | undefined,
  loadComponent: Routes[number]['loadComponent'],
  extraData: Record<string, unknown> = {},
): Routes[number] {
  const info: RouteInfo = {
    access: grant ? { kind: 'admin', grant } : { kind: 'admin' },
    label: title,
    breadcrumb: title,
    title,
  };
  return {
    path,
    canActivate: [authorize],
    loadComponent,
    title,
    data: { ...info, ...extraData },
  };
}

export const ADMIN_ROUTES: Routes = [
  adminRoute('', 'admin.portalTitle', undefined, () =>
    import('./admin-entry.page').then((m) => m.AdminEntryPage),
  ),
  adminRoute('access-denied', 'admin.accessDeniedTitle', undefined, () =>
    import('./access-denied.page').then((m) => m.AdminAccessDeniedPage),
  ),
  adminRoute('dashboard', 'admin.dashboardTitle', 'platform.read', () =>
    import('./dashboard/admin-dashboard.page').then((m) => m.AdminDashboardPage),
  ),
  adminRoute('health', 'admin-operations.healthTitle', 'platform.read', () =>
    import('./health/admin-health.page').then((m) => m.AdminHealthPage),
  ),
  adminRoute('accounts', 'admin.accountsTitle', 'accounts.manage', () =>
    import('./accounts/admin-accounts.page').then((m) => m.AdminAccountsPage),
  ),
  adminRoute('permissions', 'admin.permissionsTitle', 'permissions.manage', () =>
    import('./permissions/admin-permissions.page').then((m) => m.AdminPermissionsPage),
  ),
  adminRoute('couples', 'admin.couplesTitle', 'couples.read', () =>
    import('./couples/admin-couples.page').then((m) => m.AdminCouplesPage),
  ),
  adminRoute('catalog', 'admin-catalog.overviewTitle', 'catalog.manage', () =>
    import('./catalog/catalog-overview.page').then((m) => m.AdminCatalogOverviewPage),
  ),
  adminRoute('catalog/categories', 'admin-catalog.categoriesTitle', 'catalog.manage', () =>
    import('./catalog/admin-categories.page').then((m) => m.AdminCategoriesPage),
  ),
  adminRoute('catalog/templates', 'admin-catalog.templatesTitle', 'catalog.manage', () =>
    import('./catalog/admin-templates.page').then((m) => m.AdminTemplatesPage),
  ),
  adminRoute(
    'catalog/themes',
    'admin-catalog.bookThemesTitle',
    'catalog.manage',
    () => import('./catalog/admin-themes.page').then((m) => m.AdminThemesPage),
    { catalogKind: 'theme' },
  ),
  adminRoute(
    'catalog/space-themes',
    'admin-catalog.spaceThemesTitle',
    'catalog.manage',
    () => import('./catalog/admin-themes.page').then((m) => m.AdminThemesPage),
    { catalogKind: 'space-theme' },
  ),
  adminRoute('catalog/fonts', 'admin-catalog.fontsTitle', 'catalog.manage', () =>
    import('./catalog/admin-fonts.page').then((m) => m.AdminFontsPage),
  ),
  adminRoute(
    'catalog/frames',
    'admin-catalog.assetsFramesTitle',
    'catalog.manage',
    () => import('./catalog/admin-studio-assets.page').then((m) => m.AdminStudioAssetsPage),
    { catalogKind: 'frame' },
  ),
  adminRoute(
    'catalog/stickers',
    'admin-catalog.assetsStickersTitle',
    'catalog.manage',
    () => import('./catalog/admin-studio-assets.page').then((m) => m.AdminStudioAssetsPage),
    { catalogKind: 'sticker' },
  ),
  adminRoute(
    'catalog/decorations',
    'admin-catalog.assetsDecorationsTitle',
    'catalog.manage',
    () => import('./catalog/admin-studio-assets.page').then((m) => m.AdminStudioAssetsPage),
    { catalogKind: 'decoration' },
  ),
  adminRoute(
    'catalog/backgrounds',
    'admin-catalog.assetsBackgroundsTitle',
    'catalog.manage',
    () => import('./catalog/admin-studio-assets.page').then((m) => m.AdminStudioAssetsPage),
    { catalogKind: 'background' },
  ),
  adminRoute('settings', 'admin-operations.settingsTitle', 'settings.manage', () =>
    import('./settings/admin-settings.page').then((m) => m.AdminSettingsPage),
  ),
  adminRoute('jobs', 'admin-operations.jobsTitle', 'jobs.manage', () =>
    import('./jobs/admin-jobs.page').then((m) => m.AdminJobsPage),
  ),
  adminRoute('storage', 'admin-operations.storageTitle', 'storage.manage', () =>
    import('./storage/admin-storage.page').then((m) => m.AdminStoragePage),
  ),
  adminRoute('backups', 'admin-operations.backupsTitle', 'backup.manage', () =>
    import('./backups/admin-backups.page').then((m) => m.AdminBackupsPage),
  ),
  adminRoute('security', 'admin-operations.securityTitle', 'security.read', () =>
    import('./security/admin-security.page').then((m) => m.AdminSecurityPage),
  ),
  adminRoute('support', 'admin-operations.supportTitle', 'support.manage', () =>
    import('./support/admin-support.page').then((m) => m.AdminSupportPage),
  ),
  adminRoute('audit', 'admin-operations.auditTitle', 'audit.read', () =>
    import('./audit/admin-audit.page').then((m) => m.AdminAuditPage),
  ),
  adminRoute('search', 'admin-operations.searchTitle', 'search.manage', () =>
    import('./search/admin-search.page').then((m) => m.AdminSearchPage),
  ),
];
