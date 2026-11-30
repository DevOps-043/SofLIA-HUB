import type { BrowserWindow } from 'electron';
import { inAppConfirmation } from '../ipc/caller-authorization';
import { fullComputerAccessFor } from './permission-mode';

export async function captureAgentReview(
  caller: { parent: BrowserWindow; assert(): void; signal: AbortSignal },
  confirm: ReturnType<typeof inAppConfirmation>,
) {
  const full = await fullComputerAccessFor(caller.parent);
  const signal = full ? AbortSignal.any([caller.signal, full]) : caller.signal;
  const assertCurrent = () => {
    caller.assert();
    signal.throwIfAborted();
  };
  assertCurrent();
  return {
    assertCurrent,
    signal,
    approve: async (detail: string, assert: () => void) => {
      assertCurrent();
      assert();
      if (full) return true;
      const activeGrant = await fullComputerAccessFor(caller.parent);
      assertCurrent();
      assert();
      if (activeGrant) return false;
      return confirm(caller.parent, detail, assert, signal);
    },
  };
}
