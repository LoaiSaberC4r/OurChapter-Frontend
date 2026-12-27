import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import {
  HubConnectionBuilder,
  HttpTransportType,
  LogLevel,
  type HubConnection,
  type ISubscription,
} from '@microsoft/signalr';
import { API_BASE } from '@core/config/config';
import { Lifecycle } from '@core/auth/lifecycle';
import { SessionCoordinator } from '@core/auth/session';
import { HeaderTransport } from './header-transport';

export type LiveState =
  'stopped' | 'connecting' | 'connected' | 'reconnecting' | 'denied' | 'offline';
type Resource = { id: string; kind: 'book' | 'memory' | 'space'; version: number };
type Refresh = (lastSeen: number, kind: string) => Promise<number>;
const forbidden = (reason: unknown) =>
  (reason instanceof Error && reason.message.includes('denied')) ||
  (!!reason &&
    typeof reason === 'object' &&
    (('statusCode' in reason && [401, 403, 404].includes(Number(reason.statusCode))) ||
      ('status' in reason && [401, 403, 404].includes(Number(reason.status)))));

export function hint(resource: Resource, id: unknown, version: unknown, kind: unknown) {
  if (
    id !== resource.id ||
    typeof version !== 'number' ||
    !Number.isSafeInteger(version) ||
    version < 0 ||
    typeof kind !== 'string'
  )
    return 'ignore';
  if (version === 0 && (kind === 'joined' || kind === 'left')) return 'presence';
  if (['comment', 'reaction', 'shared-favorite'].includes(kind)) return 'refresh';
  return version > resource.version ? 'refresh' : 'ignore';
}

@Injectable()
export class LiveResource {
  private readonly auth = inject(SessionCoordinator);
  private readonly lifecycle = inject(Lifecycle);
  private readonly base = inject(API_BASE);
  readonly state = signal<LiveState>('stopped');
  readonly revision = signal(0);
  readonly people = signal<number | null>(null);
  readonly unread = signal<number | null>(null);
  private connection?: HubConnection;
  private stream?: ISubscription<number>;
  private serial = 0;
  private retry?: ReturnType<typeof setTimeout>;
  private dispose?: () => void;
  private rotation?: { generation: number; resume: () => void };
  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
    effect(() => {
      const generation = this.auth.generation(),
        rotation = this.rotation;
      if (rotation && rotation.generation !== generation)
        untracked(() => {
          if (this.auth.accessToken()) rotation.resume();
          else this.stop('denied');
        });
    });
  }
  stop(state: LiveState = 'stopped') {
    this.rotation = undefined;
    this.serial++;
    clearTimeout(this.retry);
    this.dispose?.();
    this.dispose = undefined;
    this.stream?.dispose();
    this.stream = undefined;
    const connection = this.connection;
    this.connection = undefined;
    if (connection) void connection.stop().catch(() => undefined);
    this.state.set(state);
    this.people.set(null);
    this.unread.set(null);
  }
  async bookEvent<T>(method: 'ReadTogether' | 'Point', ...args: unknown[]): Promise<T> {
    const connection = this.connection;
    const epoch = this.lifecycle.epoch();
    if (!connection || this.state() !== 'connected') throw new Error('live.offline');
    const result = await connection.invoke<T>(method, ...args);
    if (connection !== this.connection || epoch !== this.lifecycle.epoch())
      throw new Error('live.expired');
    return result;
  }
  async follow(target: Resource, refresh: Refresh, onDenied: () => void) {
    this.stop();
    const serial = this.serial,
      epoch = this.lifecycle.epoch(),
      generation = this.auth.generation();
    const current = () =>
      serial === this.serial &&
      epoch === this.lifecycle.epoch() &&
      generation === this.auth.generation();
    const resource = { ...target };
    this.rotation = { generation, resume: () => void this.follow(resource, refresh, onDenied) };
    const deny = () => {
      if (current()) {
        this.stop('denied');
        onDenied();
      }
    };
    this.dispose = this.lifecycle.register(() => this.stop('denied'));
    const connect = async (attempt: number): Promise<void> => {
      if (!current()) return;
      this.state.set(attempt ? 'reconnecting' : 'connecting');
      let joined = false,
        retired = false;
      const conn = new HubConnectionBuilder()
        .withUrl(this.base + '/live', {
          transport: HttpTransportType.LongPolling,
          withCredentials: false,
          httpClient: new HeaderTransport(this.base, (closing) =>
            epoch === this.lifecycle.epoch() &&
            generation === this.auth.generation() &&
            (closing || (current() && !retired))
              ? this.auth.accessToken()
              : null,
          ),
        })
        .configureLogging(LogLevel.None)
        .build();
      this.connection = conn;
      const active = () => current() && this.connection === conn && !retired;
      const fail = (error: unknown) => {
        if (!active()) return;
        if (forbidden(error)) {
          deny();
          return;
        }
        retired = true;
        this.stream?.dispose();
        this.stream = undefined;
        this.connection = undefined;
        void conn.stop().catch(() => undefined);
        this.people.set(null);
        this.unread.set(null);
        this.state.set('offline');
        const wait = [500, 1500, 4000, 10000][attempt];
        if (wait !== undefined) this.retry = setTimeout(() => void connect(attempt + 1), wait);
      };
      conn.onclose(fail);
      let syncing: Promise<void> | undefined;
      let queued: string | undefined;
      const sync = (kind: string) => {
        queued = kind;
        syncing ??= Promise.resolve()
          .then(async () => {
            while (active() && queued) {
              const reason = queued;
              queued = undefined;
              const latest = await refresh(resource.version, reason);
              if (active() && Number.isSafeInteger(latest) && latest >= resource.version)
                resource.version = latest;
            }
          })
          .catch(fail)
          .finally(() => {
            syncing = undefined;
            if (active() && queued) void sync(queued);
          });
        return syncing;
      };
      conn.on('changed', (id: unknown, version: unknown, kind: unknown) => {
        if (!active() || typeof kind !== 'string') return;
        switch (hint(resource, id, version, kind)) {
          case 'presence':
            // A presence event is not a count. Invalidate the snapshot until resubscription.
            if (joined) this.people.set(null);
            break;
          case 'refresh':
            void sync(kind);
            break;
        }
      });
      try {
        if ((target.kind !== 'space' || attempt > 0) && !(await this.auth.revalidate())) {
          deny();
          return;
        }
        if (!active()) return;
        await conn.start();
        if (!active()) {
          await conn.stop();
          return;
        }
        if (target.kind === 'space') {
          this.stream = conn.stream<number>('WatchSpace').subscribe({
            next: (value) => {
              if (!active() || !Number.isSafeInteger(value) || value < 0) return;
              this.unread.set(value);
              if (joined || attempt || resource.version > 0) this.revision.update((n) => n + 1);
              joined = true;
              resource.version = 1;
            },
            error: fail,
            complete: deny,
          });
          this.state.set('connected');
          return;
        }
        const count = await conn.invoke<unknown>(
          target.kind === 'book' ? 'Subscribe' : 'SubscribeMemory',
          target.id,
        );
        if (!active()) return;
        if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1)
          throw new Error('live.presence');
        this.people.set(count);
        joined = true;
        await sync('subscribed');
        if (!active()) return;
        this.stream = conn.stream<number>('WatchNotifications').subscribe({
          next: (value) => {
            if (active() && Number.isSafeInteger(value) && value >= 0) this.unread.set(value);
          },
          error: fail,
          complete: () => {
            if (active()) deny();
          },
        });
        this.state.set('connected');
      } catch (error) {
        fail(error);
      }
    };
    await connect(0);
  }
}
