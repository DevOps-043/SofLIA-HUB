import type { BrowserCredentialVault } from './credential-vault';
import type { BrowserCredentialSaveInput } from './types';
import { BrowserCredentialError } from './credential-errors';

type SuggestCredential = (details: { origin: string; updating: boolean }) => Promise<boolean>;

/** Coordina el guardado sin exponer al renderer la credencial preparada. */
export class BrowserCredentialSaver {
  private pending = false;
  constructor(private readonly vault: BrowserCredentialVault) {}

  async save(input: BrowserCredentialSaveInput, context: {
    origin: string; assertCurrent: () => void;
  }, suggest?: SuggestCredential) {
    if (this.pending) throw new BrowserCredentialError('Ya hay un guardado de credencial pendiente.');
    this.pending = true;
    try {
      context.assertCurrent();
      const prepared = await this.vault.prepareSave(context.origin, input);
      context.assertCurrent();
      if (suggest && prepared.unchanged) return { canceled: true };
      if (suggest) {
        // Permite terminar el envío. El secreto ya está cifrado en la preparación.
        await new Promise<void>((resolve) => setTimeout(resolve, 350));
        context.assertCurrent();
        if (!await suggest({ origin: prepared.origin, updating: prepared.updating })) return { canceled: true };
        context.assertCurrent();
      }
      const credential = await prepared.commit(context.assertCurrent);
      context.assertCurrent();
      return { canceled: false, credential };
    } finally { this.pending = false; }
  }
}
