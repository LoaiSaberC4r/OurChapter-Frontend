import { describe, it, expect } from 'vitest';
import { DialogService } from './dialog';

describe('DialogService', () => {
  it('resolves confirm and prompt modals in FIFO queue order', async () => {
    const dialogs = new DialogService();
    const first = dialogs.confirm({ title: 'Delete page', danger: true });
    const second = dialogs.prompt({ title: 'Hidden message', label: 'Letter', multiline: true });

    expect(dialogs.active()?.kind).toBe('confirm');
    dialogs.resolveConfirm(true);
    expect(await first).toBe(true);

    expect(dialogs.active()?.kind).toBe('prompt');
    dialogs.resolvePrompt('Meet me under the stars');
    expect(await second).toBe('Meet me under the stars');
    expect(dialogs.active()).toBeNull();
  });

  it('dismisses active and queued dialogs cleanly on session teardown (ADR 003)', async () => {
    const dialogs = new DialogService();
    const p1 = dialogs.prompt({ title: 'Hidden note', label: 'Message' });
    const p2 = dialogs.confirm({ title: 'Leave studio' });

    dialogs.dismissAll();
    expect(dialogs.active()).toBeNull();
    expect(await p1).toBeNull();
    expect(await p2).toBe(false);
  });
});
