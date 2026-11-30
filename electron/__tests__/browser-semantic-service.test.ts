import { reviewInApp } from '../ipc/in-app-review';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BrowserWindow } from 'electron';
import { IntegratedBrowserService } from '../integrated-browser/service';
import { BrowserSemanticMemory } from '../integrated-browser/semantic-memory';
import { browserScopeIdFor, resetBrowserScopeForTests, setBrowserScopeId } from '../integrated-browser/profile-scope';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); resetBrowserScopeForTests(); });
describe('frontera humana de memoria', () => {
  it('deniega capacidad apagada, invitado y recibo de otro perfil antes de E/S', async () => {
    const run = vi.spyOn(BrowserSemanticMemory.prototype, 'run');
    const disabled = new IntegratedBrowserService(); disabled.attachWindow(new BrowserWindow());
    await expect(disabled.semanticMemoryCommand({ action: 'status', profileRevision: 0 })).rejects.toThrow();
    vi.stubEnv('BROWSER_AGENT_GOVERNANCE_ENABLED', 'true');
    const browser = new IntegratedBrowserService(); browser.attachWindow(new BrowserWindow());
    await expect(browser.semanticMemoryCommand({ action: 'status', profileRevision: 0 })).rejects.toThrow();
    setBrowserScopeId(browserScopeIdFor('ficticio'));
    await expect(browser.semanticMemoryCommand({ action: 'enable', profileRevision: 999 })).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
  it.each(['aceptar', 'perfil', 'ventana'] as const)('control manual limitado al perfil vigente: %s', async mode => {
    vi.stubEnv('BROWSER_AGENT_GOVERNANCE_ENABLED', 'true'); setBrowserScopeId(browserScopeIdFor('ficticio'));
    const window = new BrowserWindow(); const browser = new IntegratedBrowserService(); browser.attachWindow(window);
    const approved = vi.fn();
    vi.spyOn(BrowserSemanticMemory.prototype, 'run').mockImplementation(async (_request, context) => {
      if (mode === 'perfil') setBrowserScopeId(browserScopeIdFor('otra-cuenta'));
      if (mode === 'ventana') vi.mocked(window.isDestroyed).mockReturnValue(true);
      const accepted = await context.confirm('enable'); context.guard(); if (accepted) approved(); return { success: true, canceled: !accepted };
    });
    const result = browser.semanticMemoryCommand({ action: 'enable', profileRevision: browser.getState().profileRevision! });
    if (mode === 'perfil' || mode === 'ventana') await expect(result).rejects.toThrow();
    else expect(await result).toMatchObject({ success: true, canceled: false });
    expect(reviewInApp).not.toHaveBeenCalled();
    expect(approved).toHaveBeenCalledTimes(mode === 'aceptar' ? 1 : 0);
  });
});
