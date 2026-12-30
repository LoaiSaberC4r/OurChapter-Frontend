import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient } from '@core/http/api-client';
import { HANDLE_DENIAL } from '@core/http/api-context';
import { Commands, type CommandTicket } from '@core/operations/commands';
import type {
  AccountInfoModel,
  AdminReceiptModel,
  AuditViewModel,
  BackupStatusModel,
  CatalogInputModel,
  CatalogViewModel,
  CoupleInfoModel,
  JobViewModel,
  PermissionSetModel,
  PlatformStatsModel,
  SecurityCountModel,
  ServiceHealthModel,
  StorageHealthModel,
  TicketViewModel,
} from './admin-models';

export interface AdminJobsQuery {
  readonly kind?: string;
  readonly state?: string;
  readonly offset?: number;
}

@Injectable({ providedIn: 'root' })
export class AdminDomain {
  private readonly api = inject(ApiClient);
  private readonly commands = inject(Commands);

  private localDenial(): HttpContext {
    return new HttpContext().set(HANDLE_DENIAL, true);
  }

  getStatistics(): Observable<PlatformStatsModel> {
    return this.api.request('GET /api/v1/admin/statistics', {
      context: this.localDenial(),
    });
  }

  getHealth(offset = 0): Observable<ServiceHealthModel> {
    return this.api.request('GET /api/v1/admin/health', {
      query: { offset },
      context: this.localDenial(),
    });
  }

  listAccounts(offset = 0): Observable<readonly AccountInfoModel[]> {
    return this.api.request('GET /api/v1/admin/accounts', {
      query: { offset },
      context: this.localDenial(),
    });
  }

  setAccountSuspension(id: string, suspended: boolean): Observable<null> {
    return this.api.request('PUT /api/v1/admin/accounts/{id}/suspension', {
      path: { id },
      query: { suspended },
      context: this.localDenial(),
    });
  }

  listSupportedPermissions(): Observable<readonly string[]> {
    return this.api.request('GET /api/v1/admin/permissions', {
      context: this.localDenial(),
    });
  }

  getAccountPermissions(id: string): Observable<PermissionSetModel> {
    return this.api.request('GET /api/v1/admin/accounts/{id}/permissions', {
      path: { id },
      context: this.localDenial(),
    });
  }

  assignAccountPermissions(id: string, body: PermissionSetModel): Observable<PermissionSetModel> {
    return this.api.request('PUT /api/v1/admin/accounts/{id}/permissions', {
      path: { id },
      body,
      context: this.localDenial(),
    });
  }

  listCouples(offset = 0): Observable<readonly CoupleInfoModel[]> {
    return this.api.request('GET /api/v1/admin/couples', {
      query: { offset },
      context: this.localDenial(),
    });
  }

  listSettings(): Observable<readonly CatalogViewModel[]> {
    return this.api.request('GET /api/v1/admin/settings', {
      context: this.localDenial(),
    });
  }

  createSetting(body: CatalogInputModel): Observable<AdminReceiptModel> {
    return this.api.request('POST /api/v1/admin/settings', {
      body: { ...body, kind: 'setting' },
      context: this.localDenial(),
    });
  }

  updateSetting(id: string, body: CatalogInputModel): Observable<AdminReceiptModel> {
    return this.api.request('PUT /api/v1/admin/settings/{id}', {
      path: { id },
      body: { ...body, kind: 'setting' },
      context: this.localDenial(),
    });
  }

  listJobs(query: AdminJobsQuery = {}): Observable<readonly JobViewModel[]> {
    return this.api.request('GET /api/v1/admin/jobs', {
      query: {
        kind: query.kind || undefined,
        state: query.state || undefined,
        offset: query.offset ?? 0,
      },
      context: this.localDenial(),
    });
  }

  getJob(id: string): Observable<JobViewModel> {
    return this.api.request('GET /api/v1/admin/jobs/{id}', {
      path: { id },
      context: this.localDenial(),
    });
  }

  cancelJob(id: string): Observable<null> {
    return this.api.request('POST /api/v1/admin/jobs/{id}/cancel', {
      path: { id },
      context: this.localDenial(),
    });
  }

  retryJob(id: string): Observable<null> {
    return this.api.request('POST /api/v1/admin/jobs/{id}/retry', {
      path: { id },
      context: this.localDenial(),
    });
  }

  getStorageHealth(): Observable<StorageHealthModel> {
    return this.api.request('GET /api/v1/admin/storage/health', {
      context: this.localDenial(),
    });
  }

  listStorageReconciliations(): Observable<readonly JobViewModel[]> {
    return this.api.request('GET /api/v1/admin/storage/reconciliation', {
      context: this.localDenial(),
    });
  }

  prepareStorageReconciliation(): CommandTicket<AdminReceiptModel> {
    return this.commands.prepare(
      'POST /api/v1/admin/storage/reconciliation',
      { query: {} },
      this.localDenial(),
    );
  }

  listBackups(offset = 0): Observable<readonly BackupStatusModel[]> {
    return this.api.request('GET /api/v1/admin/backups', {
      query: { offset },
      context: this.localDenial(),
    });
  }

  getBackup(id: string): Observable<BackupStatusModel> {
    return this.api.request('GET /api/v1/admin/backups/{id}', {
      path: { id },
      context: this.localDenial(),
    });
  }

  prepareStartBackup(): CommandTicket<AdminReceiptModel> {
    return this.commands.prepare('POST /api/v1/admin/backups', { query: {} }, this.localDenial());
  }

  verifyBackup(id: string, until?: string): Observable<AdminReceiptModel> {
    return this.api.request('POST /api/v1/admin/backups/{id}/verify', {
      path: { id },
      query: until ? { until } : undefined,
      context: this.localDenial(),
    });
  }

  getSecurity(): Observable<readonly SecurityCountModel[]> {
    return this.api.request('GET /api/v1/admin/security', {
      context: this.localDenial(),
    });
  }

  listSupportTickets(offset = 0): Observable<readonly TicketViewModel[]> {
    return this.api.request('GET /api/v1/admin/support', {
      query: { offset },
      context: this.localDenial(),
    });
  }

  resolveSupportTicket(id: string, version: number): Observable<null> {
    return this.api.request('POST /api/v1/admin/support/{id}/resolve', {
      path: { id },
      query: { version },
      context: this.localDenial(),
    });
  }

  listAuditLogs(offset = 0): Observable<readonly AuditViewModel[]> {
    return this.api.request('GET /api/v1/admin/audit', {
      query: { offset },
      context: this.localDenial(),
    });
  }

  prepareSearchRebuild(space: string): CommandTicket<AdminReceiptModel> {
    return this.commands.prepare(
      'POST /api/v1/admin/search/rebuild',
      { query: { space } },
      this.localDenial(),
    );
  }
}
