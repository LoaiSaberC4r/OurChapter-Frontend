import { DestroyRef, Injectable, computed, inject } from '@angular/core';
import { I18n } from '@core/i18n/i18n';
import type { NavigationItem, ShellAccess } from '@layouts/access';

const scenes = [
  `<rect width="640" height="420" fill="#e6cab0"/><circle fill="#fff1c2" cx="430" cy="160" r="62"/><path d="M0 168 122 125 292 234 395 230 640 145V420H0" fill="#9b9378"/><path fill="#498780" d="M0 219H640V420H0z"/><path fill="#ebc6a5" d="M0 226 234 229 285 235H0zm363 8h211l-36 5H377zm40 16h86l-45 6h-77z"/><path fill="#bd583f" d="M285 98 181 288H285Z"/><path fill="#fff2d6" d="M296 162 355 288H296Z"/><path fill="#50382e" d="M166 296H376L333 324H202Z"/><path fill="#314f43" d="M0 287Q121 354 176 420H0ZM640 294Q495 363 455 420H640"/>`,
  `<rect width="640" height="420" fill="#f4d7ba"/><circle fill="#dc7550" cx="292" cy="155" r="69"/><path fill="#b8b37e" d="M0 162Q116 119 305 209T640 180V420H0Z"/><path fill="#52745a" d="M0 258Q124 230 301 282Q495 121 640 179V420H0Z"/><path fill="#af924f" d="M0 315Q131 243 351 330T640 315V420H0Z"/><path fill="#304f40" d="M385 302Q364 152 395 73Q428 139 410 302ZM440 291Q425 147 455 133Q485 235 464 291Z"/><path fill="#ecd6a8" d="M235 420Q427 338 323 301L369 315Q425 363 335 420Z"/>`,
  `<rect width="640" height="420" fill="#ddafa0"/><circle fill="#fee8ba" cx="432" cy="132" r="73"/><path fill="#bc7c69" d="M0 183 130 118 321 245 550 141 640 158V420H0Z"/><path fill="#945851" d="M0 192 143 224 229 202 320 272 493 174 640 219V420H0Z"/><path fill="#5d4b50" d="M0 239 257 322 512 241 640 278V420H0Z"/><path fill="#3e4043" d="M0 305 148 364 294 317 381 342 640 300V420H0Z"/>`,
];

@Injectable()
export class Fixtures {
  readonly language = inject(I18n);
  private readonly urls = scenes.map((scene) =>
    URL.createObjectURL(
      new Blob(
        ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">', scene, '</svg>'],
        { type: 'image/svg+xml' },
      ),
    ),
  );
  constructor() {
    inject(DestroyRef).onDestroy(() => this.urls.forEach((url) => URL.revokeObjectURL(url)));
  }
  readonly cards = computed(() =>
    this.urls.map((url, index) => {
      const key = ['first', 'second', 'third'][index] ?? 'first';
      return {
        url,
        caption: this.language.t(`ui-catalog.${key}`),
        alt: this.language.t(`ui-catalog.${key}Alt`),
        date: '2024-05-0' + (index + 1),
        index,
      };
    }),
  );
  readonly membership = computed<ShellAccess>(() => ({
    kind: 'member',
    membership: 'active',
    spaceName: this.language.t('ui-catalog.shared'),
  }));
  readonly admin: ShellAccess = { kind: 'admin', grants: ['jobs.manage'] };
  readonly menu: readonly NavigationItem[] = [
    { scope: 'member', path: '/dev/catalog/workspace', label: 'navigation.home', primary: true },
    { scope: 'member', path: '/dev/catalog/memories', label: 'navigation.memories', primary: true },
    { scope: 'member', path: '/dev/catalog/create', label: 'navigation.create', primary: true },
    { scope: 'member', path: '/dev/catalog/books', label: 'navigation.books', primary: true },
    { scope: 'member', path: '/dev/catalog', label: 'ui-catalog.title' },
    {
      scope: 'admin',
      path: '/dev/catalog/admin',
      label: 'admin-shell.operations',
      grant: 'jobs.manage',
    },
    { scope: 'admin', path: '/dev/catalog', label: 'ui-catalog.title', grant: 'jobs.manage' },
  ];
  readonly orientations = computed(() =>
    ['portrait', 'landscape'].map((value) => ({
      value,
      label: this.language.t(`ui-catalog.${value}`),
    })),
  );
  readonly views = computed(() =>
    ['grid', 'timeline'].map((value) => ({ value, label: this.language.t(`ui-catalog.${value}`) })),
  );
}
