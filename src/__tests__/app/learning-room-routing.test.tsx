import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LearningLiveSessionReference } from '../../shared/learning-live-session';
import { AppContent } from '../../app/AppContent';

const reference = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };
const mocks = vi.hoisted(() => ({
  request: (() => {}) as (value: LearningLiveSessionReference) => void,
  browserOpen: () => {},
  scopedMessages: vi.fn(),
  signedIn: true,
  restoring: false,
  workspaceLoaded: vi.fn(),
  chatScopeId: 'borrador',
  currentConversationId: null as string | null,
}));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.signedIn ? { id: 'learner' } : null, dataUserId: mocks.signedIn ? 'learner' : null, loading: mocks.restoring, sofiaContext: { currentOrganization: { id: 'org', slug: 'acme' }, teams: [] } }) }));
vi.mock('../../hooks/useChatManager', () => ({ useChatManager: () => ({ conversations: [], chatScopeId: mocks.chatScopeId, currentConversationId: mocks.currentConversationId, getScopedMessagesHandler: () => mocks.scopedMessages }) }));
vi.mock('../../hooks/useFolderManager', () => ({ useFolderManager: () => ({}) }));
vi.mock('../../hooks/useIrisData', () => ({ useIrisData: () => ({}) }));
vi.mock('../../hooks/useTheme', () => ({ useTheme: () => ({ theme: 'dark', setTheme: vi.fn() }) }));
vi.mock('../../app/useAppBootstrap', () => ({ useAppBootstrap: vi.fn() }));
vi.mock('../../app/useAppDerivedData', () => ({ useAppDerivedData: () => ({}) }));
vi.mock('../../app/useAppIpcTriggers', () => ({ useAppIpcTriggers: () => ({}) }));
vi.mock('../../app/useAppViewHandlers', () => ({ useAppViewHandlers: () => ({}) }));
vi.mock('../../app/useAutoDismissNotice', () => ({ useAutoDismissNotice: vi.fn() }));
vi.mock('../../app/useCloseActiveChatMenu', () => ({ useCloseActiveChatMenu: vi.fn() }));
vi.mock('../../app/useLegacyUserMigration', () => ({ useLegacyUserMigration: vi.fn() }));
vi.mock('../../app/useMeetingTriggerNotice', () => ({ useMeetingTriggerNotice: vi.fn() }));
vi.mock('../../app/useShareLinkRouting', () => ({ useShareLinkRouting: vi.fn() }));
vi.mock('../../app/useLearningLiveSession', async () => {
  const { useState } = await import('react');
  return { useLearningLiveSession: ({ onRequested }: { onRequested: () => void }) => {
    const [selected, setSelected] = useState<LearningLiveSessionReference | null>(null);
    mocks.request = (value) => { setSelected(value); onRequested(); };
    return { reference: selected, select: mocks.request, dismiss: () => setSelected(null) };
  } };
});
vi.mock('../../services/integrated-browser-service', () => ({ integratedBrowserService: {
  isAvailable: () => true,
  subscribe: ({ onOpenRequested }: { onOpenRequested: () => void }) => { mocks.browserOpen = onOpenRequested; return () => {}; },
} }));
vi.mock('../../services/browser-writing', () => ({ improveBrowserSelection: vi.fn() }));
vi.mock('../../services/learning-live-service', () => ({ learningLiveService: { workspace: vi.fn().mockResolvedValue({ success: true, snapshot: { can_manage: false, session: { title: 'Clase del participante' } } }) } }));
vi.mock('../../components/Auth', () => ({ Auth: () => <button>Entrar a SofLIA</button> }));
vi.mock('../../app/AppLoadingScreen', () => ({ AppLoadingScreen: ({ isExiting }: { isExiting: boolean }) => <span data-testid="intro" data-exiting={isExiting} /> }));
vi.mock('../../app/AppModals', () => ({ AppModals: () => null }));
vi.mock('../../app/OrbWindowRoot', () => ({ OrbWindowRoot: () => null }));
vi.mock('../../components/ui/AppTitleBar', () => ({ AppTitleBar: () => <div>Controles de ventana</div> }));
vi.mock('../../app/AppSidebar', () => ({ AppSidebar: ({ onOpenBrowser }: { onOpenBrowser: () => void }) => <aside aria-label="Conversaciones"><button onClick={onOpenBrowser}>Abrir navegador</button></aside> }));
vi.mock('../../app/AppWorkspace', () => {
  mocks.workspaceLoaded();
  return { AppWorkspace: ({ browserWorkspaceOpen, onOpenLiveSessions }: { browserWorkspaceOpen: boolean; onOpenLiveSessions: () => void }) => <div>{browserWorkspaceOpen && <div data-testid="browser-workspace">Navegador</div>}<div data-testid="old-chat">Conversación anterior</div><button onClick={onOpenLiveSessions}>Ver sesiones</button></div> };
});
vi.mock('../../components/learning-live/LearningSessions', () => ({ LearningSessions: ({ onSelect }: { onSelect: (value: LearningLiveSessionReference) => void }) => <section aria-label="Agenda de sesiones"><button onClick={() => onSelect(reference)}>Seleccionar sesión</button></section> }));
vi.mock('../../components/agents/AgentActivityPanel', () => ({ AgentActivityPanel: () => <div data-testid="agents">Actividad de agentes</div> }));
vi.mock('../../components/agents/AgentActivityProvider', () => ({ AgentActivityProvider: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('../../components/artifacts/ArtifactViewerProvider', () => ({ ArtifactViewerProvider: ({ children }: { children: React.ReactNode }) => children }));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  mocks.signedIn = true;
  mocks.restoring = false;
  mocks.workspaceLoaded.mockClear();
  mocks.chatScopeId = 'borrador';
  mocks.currentConversationId = null;
});
afterEach(() => vi.useRealTimers());
async function openApp() {
  const app = render(<AppContent />);
  act(() => { vi.advanceTimersByTime(6000); });
  vi.useRealTimers();
  await act(async () => { await vi.dynamicImportSettled(); });
  return app;
}

it('revela el acceso al confirmar que no hay sesión y reserva el espacio de trabajo para después', async () => {
  mocks.signedIn = false;
  mocks.restoring = true;
  const view = render(<AppContent />);
  expect(screen.queryByRole('button', { name: 'Entrar a SofLIA' })).not.toBeInTheDocument();

  mocks.restoring = false;
  view.rerender(<AppContent />);
  expect(screen.getByRole('button', { name: 'Entrar a SofLIA' })).toBeInTheDocument();
  expect(screen.getByTestId('intro')).toHaveAttribute('data-exiting', 'true');
  expect(mocks.workspaceLoaded).not.toHaveBeenCalled();

  mocks.restoring = true;
  view.rerender(<AppContent />);
  act(() => { vi.advanceTimersByTime(1250); });
  expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Entrar a SofLIA' })).toBeInTheDocument();

  mocks.signedIn = true;
  view.rerender(<AppContent />);
  vi.useRealTimers();
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(await screen.findByTestId('old-chat')).toBeInTheDocument();
  expect(mocks.workspaceLoaded).toHaveBeenCalledOnce();
  expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
});

describe('ciclo de vida del chat en la aplicación', () => {
  it('conserva la vista durante el primer guardado y la reinicia al navegar', async () => {
    const app = await openApp();
    const draftView = screen.getByTestId('old-chat');

    mocks.currentConversationId = mocks.chatScopeId;
    app.rerender(<AppContent />);

    expect(screen.getByTestId('old-chat')).toBe(draftView);

    mocks.chatScopeId = 'otro-borrador';
    mocks.currentConversationId = null;
    app.rerender(<AppContent />);

    expect(screen.getByTestId('old-chat')).not.toBe(draftView);
  });
});

describe('el aula tiene una vista exclusiva', () => {
  it.each(['Volver a mis sesiones', 'Cerrar aula'])('sustituye el navegador y el chat al recibir una sesión, y %s regresa a la agenda', async (exit) => {
    await openApp();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir navegador' }));
    expect(screen.getByTestId('browser-workspace')).toBeInTheDocument();
    await act(async () => { mocks.request(reference); await vi.dynamicImportSettled(); });
    expect(await screen.findByRole('region', { name: 'Espacio de la sesión' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByTestId('browser-workspace')).not.toBeInTheDocument();
    expect(screen.queryByTestId('old-chat')).not.toBeInTheDocument();
    expect(screen.queryByTestId('agents')).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Conversaciones' })).not.toBeInTheDocument();
    act(() => mocks.browserOpen());
    expect(screen.queryByTestId('browser-workspace')).not.toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: exit })); await vi.dynamicImportSettled(); });
    expect(await screen.findByRole('region', { name: 'Agenda de sesiones' })).toBeInTheDocument();
    expect(screen.queryByTestId('browser-workspace')).not.toBeInTheDocument();
  });
  it('abre el lienzo desde la agenda sin montar el chat anterior', async () => {
    await openApp();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Ver sesiones' })); await vi.dynamicImportSettled(); });
    await act(async () => { fireEvent.click(await screen.findByRole('button', { name: 'Seleccionar sesión' })); await vi.dynamicImportSettled(); });
    expect(await screen.findByRole('region', { name: 'Espacio de la sesión' }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByTestId('old-chat')).not.toBeInTheDocument();
  });
});
