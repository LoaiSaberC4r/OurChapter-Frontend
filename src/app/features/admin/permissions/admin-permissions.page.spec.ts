import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPermissionsService, ALL_ADMIN_PERMISSIONS } from '@core/auth/permissions';
import { SessionCoordinator } from '@core/auth/session';
import { I18n } from '@core/i18n/i18n';
import { AdminDomain, type PermissionSetModel } from '@domains/admin/index';
import { AdminPermissionsPage } from './admin-permissions.page';

const selfAdminId = '50000000-0000-4000-9000-000000000001';
const accountA = '50000000-0000-4000-9000-00000000000a';
const accountB = '50000000-0000-4000-9000-00000000000b';

describe('AdminPermissionsPage race condition & save safeguards (FE-ET-02)', () => {
  let reqA: Subject<PermissionSetModel>;
  let reqB: Subject<PermissionSetModel>;
  let saveReply: Subject<PermissionSetModel>;
  let adminMock: {
    listSupportedPermissions: ReturnType<typeof vi.fn>;
    listAccounts: ReturnType<typeof vi.fn>;
    getAccountPermissions: ReturnType<typeof vi.fn>;
    assignAccountPermissions: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    if (typeof HTMLDialogElement !== 'undefined') {
      HTMLDialogElement.prototype.showModal ??= vi.fn();
      HTMLDialogElement.prototype.close ??= vi.fn();
    }
    reqA = new Subject<PermissionSetModel>();
    reqB = new Subject<PermissionSetModel>();
    saveReply = new Subject<PermissionSetModel>();

    adminMock = {
      listSupportedPermissions: vi.fn(() => of([...ALL_ADMIN_PERMISSIONS])),
      listAccounts: vi.fn(() =>
        of([
          { id: selfAdminId, email: 'super@example.test', confirmed: true, suspended: false },
          { id: accountA, email: 'alpha@example.test', confirmed: true, suspended: false },
          { id: accountB, email: 'beta@example.test', confirmed: true, suspended: false },
        ]),
      ),
      getAccountPermissions: vi.fn((id: string) => {
        if (id === accountA) return reqA.asObservable();
        if (id === accountB) return reqB.asObservable();
        return of({ permissions: [], version: 'v0' });
      }),
      assignAccountPermissions: vi.fn(() => saveReply.asObservable()),
    };

    TestBed.configureTestingModule({
      imports: [AdminPermissionsPage],
      providers: [
        { provide: AdminDomain, useValue: adminMock },
        {
          provide: SessionCoordinator,
          useValue: {
            account: () => ({ id: selfAdminId, email: 'super@example.test' }),
          },
        },
        {
          provide: AdminPermissionsService,
          useValue: {
            hasPermission: (perm: string) =>
              (ALL_ADMIN_PERMISSIONS as readonly string[]).includes(perm),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: { get: () => null } } },
        },
        {
          provide: I18n,
          useValue: {
            locale: () => 'en',
            t: (key: string) => key,
          },
        },
      ],
    });
  });

  it('ignores stale Account A responses after rapid switch to Account B and saves only against Account B version', () => {
    const fixture = TestBed.createComponent(AdminPermissionsPage);
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as {
      targetInput: { set(v: string): void; (): string };
      loadedTargetId: () => string;
      loadedDataOwnerId: () => string;
      serverSet: () => PermissionSetModel | null;
      draftPermissions: () => readonly string[];
      loadingTarget: () => boolean;
      saving: () => boolean;
      canSubmitSave: () => boolean;
      loadTargetPermissions(id: string): void;
      togglePermission(p: string): void;
      openSaveConfirm(): void;
      confirmSave(): void;
    };

    // 1. Select Account A (stays in flight)
    page.targetInput.set(accountA);
    page.loadTargetPermissions(accountA);
    expect(page.loadingTarget()).toBe(true);
    expect(page.canSubmitSave()).toBe(false);

    // 2. Immediately select Account B before A resolves
    page.targetInput.set(accountB);
    page.loadTargetPermissions(accountB);
    expect(page.loadedTargetId()).toBe(accountB);
    expect(page.serverSet()).toBeNull();
    expect(page.loadingTarget()).toBe(true);

    // 3. Account B resolves first
    reqB.next({ permissions: ['permissions.manage', 'audit.read'], version: 'ver-B' });
    reqB.complete();
    fixture.detectChanges();

    expect(page.loadingTarget()).toBe(false);
    expect(page.loadedDataOwnerId()).toBe(accountB);
    expect(page.serverSet()?.version).toBe('ver-B');
    expect(page.draftPermissions()).toEqual(['permissions.manage', 'audit.read']);

    // 4. Stale Account A resolves afterwards -> must be completely ignored
    reqA.next({ permissions: ['accounts.manage', 'platform.read'], version: 'ver-A' });
    reqA.complete();
    fixture.detectChanges();

    expect(page.loadedTargetId()).toBe(accountB);
    expect(page.loadedDataOwnerId()).toBe(accountB);
    expect(page.serverSet()?.version).toBe('ver-B');
    expect(page.draftPermissions()).toEqual(['permissions.manage', 'audit.read']);

    // 5. Modify Account B and submit -> must target Account B with ver-B and preserve permissions.manage
    page.togglePermission('catalog.manage');
    expect(page.canSubmitSave()).toBe(true);

    // Manually typing Account A into input without loading blocks save
    page.targetInput.set(accountA);
    expect(page.canSubmitSave()).toBe(false);
    page.targetInput.set(accountB);
    expect(page.canSubmitSave()).toBe(true);

    page.openSaveConfirm();
    page.confirmSave();

    expect(page.saving()).toBe(true);
    expect(adminMock.assignAccountPermissions).toHaveBeenCalledTimes(1);
    expect(adminMock.assignAccountPermissions).toHaveBeenCalledWith(accountB, {
      permissions: ['audit.read', 'catalog.manage', 'permissions.manage'],
      version: 'ver-B',
    });

    // Switching account while saving is blocked
    page.loadTargetPermissions(accountA);
    expect(page.loadedTargetId()).toBe(accountB);

    saveReply.next({
      permissions: ['audit.read', 'catalog.manage', 'permissions.manage'],
      version: 'ver-B2',
    });
    saveReply.complete();
    expect(page.saving()).toBe(false);
    expect(page.serverSet()?.version).toBe('ver-B2');
  });

  it('reloads latest server permissions on HTTP 409 conflict without overwriting newer changes', () => {
    const reloadSubject = new Subject<PermissionSetModel>();
    let bCalls = 0;
    adminMock.getAccountPermissions.mockImplementation((id: string) => {
      if (id === accountB) {
        bCalls++;
        return bCalls === 1
          ? of({ permissions: ['audit.read'], version: 'ver-B1' })
          : reloadSubject.asObservable();
      }
      return of({ permissions: [], version: 'v0' });
    });
    adminMock.assignAccountPermissions.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { status: 409, code: 'conflict', title: 'Version conflict' },
          }),
      ),
    );

    const fixture = TestBed.createComponent(AdminPermissionsPage);
    fixture.detectChanges();
    const page = fixture.componentInstance as unknown as {
      targetInput: { set(v: string): void };
      serverSet: () => PermissionSetModel | null;
      feedbackMessage: () => string;
      loadTargetPermissions(id: string): void;
      togglePermission(p: string): void;
      openSaveConfirm(): void;
      confirmSave(): void;
    };

    page.targetInput.set(accountB);
    page.loadTargetPermissions(accountB);
    page.togglePermission('catalog.manage');
    page.openSaveConfirm();
    page.confirmSave();

    // Obsolete version discarded while reloading latest state
    expect(page.serverSet()).toBeNull();
    expect(page.feedbackMessage()).toBe('admin.permissionsConflictBanner');

    reloadSubject.next({ permissions: ['audit.read', 'support.manage'], version: 'ver-B9' });
    reloadSubject.complete();
    expect(page.serverSet()?.version).toBe('ver-B9');
    expect(page.serverSet()?.permissions).toEqual(['audit.read', 'support.manage']);
  });
});
