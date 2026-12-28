import { generateUuid } from '@shared/utils/uuid';

// One owner holds the rotating credential for its entire lifetime. A cooperating
// tab receives only access, never a replayable refresh secret. Epochs are random,
// explicitly shared in memory. They are never advertised or saved on reload.
export interface Lease {
  accessToken: string;
  sessionId: string;
  version: number;
}
type RequestLease = (version: number) => Promise<Lease | null>;
export function available() {
  return globalThis.isSecureContext && !!navigator.locks && typeof BroadcastChannel !== 'undefined';
}
export class Cooperation {
  private channel: BroadcastChannel;
  private release?: () => void;
  private pending = new Map<string, (value: Lease | null) => void>();
  private closed = false;
  constructor(
    readonly epoch: string,
    private lost: () => void,
    private owner?: RequestLease,
  ) {
    this.channel = new BroadcastChannel('oc.epoch.' + epoch);
    this.channel.onmessage = ({ data }: { data: unknown }) => void this.receive(data);
    this.channel.onmessageerror = () => this.lost();
  }
  async lead(): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      void navigator.locks
        .request('oc.rotate.' + this.epoch, { ifAvailable: true }, async (lock) => {
          if (!lock || this.closed) {
            resolve(false);
            return;
          }
          await new Promise<void>((release) => {
            this.release = release;
            resolve(true);
          });
        })
        .catch(() => resolve(false));
    });
  }
  private async receive(data: unknown) {
    if (!data || typeof data !== 'object' || !('kind' in data) || this.closed) return;
    if (data.kind === 'end') {
      this.lost();
      return;
    }
    if (!('id' in data) || typeof data.id !== 'string') return;
    if (
      data.kind === 'request' &&
      this.owner &&
      this.release &&
      'version' in data &&
      typeof data.version === 'number' &&
      Number.isSafeInteger(data.version)
    ) {
      const lease = await this.owner(data.version).catch(() => null);
      if (!this.closed) this.channel.postMessage({ kind: 'response', id: data.id, lease });
    } else if (data.kind === 'response' && !this.owner && 'lease' in data) {
      const v = data.lease;
      if (
        v &&
        typeof v === 'object' &&
        'accessToken' in v &&
        typeof v.accessToken === 'string' &&
        v.accessToken.length > 0 &&
        'sessionId' in v &&
        typeof v.sessionId === 'string' &&
        'version' in v &&
        typeof v.version === 'number' &&
        Number.isSafeInteger(v.version)
      ) {
        this.pending.get(data.id)?.({
          sessionId: v.sessionId,
          accessToken: v.accessToken,
          version: v.version,
        });
      } else this.pending.get(data.id)?.(null);
    }
  }
  request(version: number, ms = 12000): Promise<Lease | null> {
    if (this.closed || this.owner) return Promise.resolve(null);
    const id = generateUuid();
    return new Promise((resolve) => {
      const finish = (answer: Lease | null) => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(answer);
      };
      const timer = setTimeout(() => finish(null), ms);
      this.pending.set(id, finish);
      this.channel.postMessage({ kind: 'request', id, version });
    });
  }
  close(notify: boolean) {
    if (this.closed) return;
    this.closed = true;
    if (notify) this.channel.postMessage({ kind: 'end' });
    this.channel.close();
    this.release?.();
    for (const finish of this.pending.values()) finish(null);
  }
}
