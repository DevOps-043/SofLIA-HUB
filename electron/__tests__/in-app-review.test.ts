import { BrowserWindow, WebContentsView, dialog } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { cancelInAppReview, presentReview } from '../ipc/review-surface';
import { cancelComputerApproval } from '../computer-use/approval-view';

const request = {
  title: 'Cambiar protección de documentos', message: 'Revisar el cambio',
  detail: '<script>contenido sin confianza</script> & texto', buttons: ['Cancelar', 'Confirmar'], cancelId: 0,
};

function setup() {
  const parent = new BrowserWindow();
  const instances = (WebContentsView as unknown as { instances: WebContentsView[] }).instances;
  const view = () => instances[instances.length - 1];
  return { parent, view };
}

function actions(view: WebContentsView) {
  const html = decodeURIComponent(view.webContents.getURL().split(',')[1]);
  return { html, links: [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]) };
}

function navigate(view: WebContentsView, url: string) {
  const preventDefault = vi.fn();
  view.webContents.emit('will-navigate', { url, preventDefault });
  expect(preventDefault).toHaveBeenCalledOnce();
}

describe('revisión aislada dentro de la ventana', () => {
  it('presenta una franja acotada, escapa contenido y decide con una opción de esa vista', async () => {
    const { parent, view } = setup();
    const outcome = presentReview(parent, request);
    await vi.waitFor(() => expect(parent.contentView.addChildView).toHaveBeenCalledWith(view()));
    const { html, links } = actions(view());
    expect(html).toContain('&lt;script&gt;contenido sin confianza&lt;/script&gt; &amp; texto');
    expect(html).toContain('autofocus');
    expect(view().getBounds()).toEqual({ x: 0, y: 507, width: 1024, height: 261 });
    navigate(view(), 'https://ajeno.invalid/aprobar');
    expect(parent.contentView.removeChildView).not.toHaveBeenCalled();
    navigate(view(), links[1]);
    expect(await outcome).toBe(1);
    expect(parent.contentView.removeChildView).toHaveBeenCalledOnce();
    expect(dialog.showMessageBox).not.toHaveBeenCalled();
  });

  it('una revisión paralela no se superpone ni puede confirmar otra solicitud', async () => {
    const { parent, view } = setup();
    const firstOwner = Symbol();
    const first = presentReview(parent, request, firstOwner);
    await vi.waitFor(() => expect(parent.contentView.addChildView).toHaveBeenCalledOnce());
    const oldLink = actions(view()).links[1];
    expect(await presentReview(parent, request, Symbol())).toBe(0);
    cancelInAppReview(parent, Symbol());
    expect(parent.contentView.removeChildView).not.toHaveBeenCalled();
    cancelInAppReview(parent, firstOwner);
    expect(await first).toBe(0);

    const second = presentReview(parent, request);
    await vi.waitFor(() => expect(parent.contentView.addChildView).toHaveBeenCalledTimes(2));
    navigate(view(), oldLink);
    expect(parent.contentView.removeChildView).toHaveBeenCalledOnce();
    navigate(view(), actions(view()).links[0]);
    expect(await second).toBe(0);
  });

  it('retira sólo solicitudes del agente al cambiar el modo de permisos', async () => {
    const { reviewInApp } = await vi.importActual<typeof import('../ipc/in-app-review')>('../ipc/in-app-review');
    const { parent, view } = setup();
    const agent = reviewInApp(parent, { ...request, agentAction: true });
    await vi.waitFor(() => expect(parent.contentView.addChildView).toHaveBeenCalledOnce());
    cancelComputerApproval(parent);
    expect(await agent).toMatchObject({ response: 0 });

    const selection = reviewInApp(parent, request);
    await vi.waitFor(() => expect(parent.contentView.addChildView).toHaveBeenCalledTimes(2));
    cancelComputerApproval(parent);
    expect(parent.contentView.removeChildView).toHaveBeenCalledOnce();
    navigate(view(), actions(view()).links[1]);
    expect(await selection).toMatchObject({ response: 1 });
  });

  it.each(['ocultar', 'navegar', 'cancelar la operación'])('devuelve la alternativa segura al %s', async action => {
    const { parent, view } = setup();
    const controller = new AbortController();
    const outcome = presentReview(parent, { ...request, buttons: ['Aplicar', 'Cancelar'], cancelId: 1, signal: controller.signal });
    await vi.waitFor(() => expect(parent.contentView.addChildView).toHaveBeenCalledOnce());
    if (action === 'ocultar') parent.emit('hide');
    else if (action === 'navegar') parent.webContents.emit('did-start-navigation', { isMainFrame: true });
    else controller.abort();
    expect(await outcome).toBe(1);
    expect(view().webContents.isDestroyed()).toBe(true);
  });

  it('cancela sin abrir otra ventana cuando el anfitrión ya no está disponible', async () => {
    expect(await presentReview(null, request)).toBe(0);
    const { parent } = setup();
    vi.mocked(parent.isVisible).mockReturnValue(false);
    expect(await presentReview(parent, request)).toBe(0);
    expect(parent.contentView.addChildView).not.toHaveBeenCalled();
  });
});
