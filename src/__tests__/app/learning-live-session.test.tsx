import { StrictMode, type ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLearningLiveSession } from '../../app/useLearningLiveSession';
import type { AuthState } from '../../app/app-types';
import type {LearningLiveSessionReference} from '../../shared/learning-live-session';
const mocks = vi.hoisted(() => ({ getPending: vi.fn(), open: vi.fn(), dismissPending: vi.fn(async () => {}), subscribe: vi.fn<(callback:(value:LearningLiveSessionReference)=>void)=>()=>void>(() => () => {}), login: vi.fn(async () => {}) }));
vi.mock('../../services/learning-live-service', () => ({ learningLiveService: mocks }));
const reference = { organization_slug: 'acme', session_id: '00000000-0000-4000-8000-000000000031' };
function auth(userId: string | null, sso = false): AuthState {
  return { loading: false, user: userId ? { id: userId } : null, learningSsoAvailable: sso, ssoPending: false, signInWithLearningSso: mocks.login } as unknown as AuthState;
}
beforeEach(() => { vi.clearAllMocks(); mocks.getPending.mockResolvedValue(reference); });
describe('antesala de Learning después del inicio de sesión', () => {
  it('conserva el arranque frío bajo StrictMode sin abrir Zoom automáticamente', async () => {
    const hook = renderHook(() => useLearningLiveSession({ auth: auth('student'), enabled: true, onNotice: vi.fn() }), {
      wrapper: ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>,
    });
    await waitFor(() => expect(hook.result.current.reference).toEqual(reference));
    expect(mocks.open).not.toHaveBeenCalled();
    await act(async () => hook.result.current.dismiss()); expect(hook.result.current.reference).toBeNull();
  });
  it('mantiene la referencia mientras se autentica y continúa a la misma antesala', async () => {
    const hook = renderHook(({ userId }: { userId: string | null }) => useLearningLiveSession({ auth: auth(userId,true), enabled: true, onNotice: vi.fn() }), { initialProps: { userId: null as string | null } });
    await waitFor(() => expect(mocks.login).toHaveBeenCalledTimes(1));
    expect(hook.result.current.reference).toBeNull();
    hook.rerender({ userId: 'student' });
    await waitFor(() => expect(hook.result.current.reference).toEqual(reference));
    expect(mocks.open).not.toHaveBeenCalled();
  });
  it('oculta la antesala al cerrar la cuenta', async () => {
    const hook = renderHook(({ userId }: { userId: string | null }) => useLearningLiveSession({ auth: auth(userId), enabled: true, onNotice: vi.fn() }), { initialProps: { userId: 'student' as string | null } });
    await waitFor(() => expect(hook.result.current.reference).toEqual(reference));
    hook.rerender({ userId: null }); expect(hook.result.current.reference).toBeNull();
  });
});

it('no reinicia SSO por entregas duplicadas de la misma solicitud',async()=>{
  let receive!:(value:LearningLiveSessionReference)=>void;
  mocks.subscribe.mockImplementationOnce(callback=>{receive=callback;return()=>{};});
  const onRequested = vi.fn();
  const hook=renderHook(()=>useLearningLiveSession({auth:auth(null,true),enabled:true,onNotice:vi.fn(),onRequested}));
  await waitFor(()=>expect(mocks.login).toHaveBeenCalledOnce());
  act(()=>{receive({...reference});receive({...reference});});
  expect(mocks.login).toHaveBeenCalledOnce();
  expect(onRequested).toHaveBeenCalledTimes(3);
  expect(hook.result.current.pendingReference).toEqual(reference);
});
it('una lectura de arranque tardía no sustituye una solicitud nueva',async()=>{
  let finish!:(value:LearningLiveSessionReference)=>void,receive!:(value:LearningLiveSessionReference)=>void;
  mocks.getPending.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
  mocks.subscribe.mockImplementationOnce(callback=>{receive=callback;return()=>{};});
  const hook=renderHook(()=>useLearningLiveSession({auth:auth(null),enabled:true,onNotice:vi.fn()}));
  const next={...reference,session_id:'00000000-0000-4000-8000-000000000032'};
  act(()=>receive(next));await act(async()=>finish(reference));
  expect(hook.result.current.pendingReference).toEqual(next);
});
it('descarta la copia pendiente y no la recupera tras remontar',async()=>{
  mocks.dismissPending.mockImplementationOnce(async()=>{mocks.getPending.mockResolvedValue(null);});
  const hook=renderHook(()=>useLearningLiveSession({auth:auth(null),enabled:true,onNotice:vi.fn()}));
  await waitFor(()=>expect(hook.result.current.pendingReference).toEqual(reference));
  await act(async()=>hook.result.current.dismiss());
  expect(mocks.dismissPending).toHaveBeenCalledExactlyOnceWith(reference);
  expect(hook.result.current.pendingReference).toBeNull();hook.unmount();
  const next=renderHook(()=>useLearningLiveSession({auth:auth('student'),enabled:true,onNotice:vi.fn()}));
  await act(async()=>{});expect(next.result.current.reference).toBeNull();
});

it('conserva la solicitud y muestra el fallo cuando main no confirma el descarte', async () => {
  mocks.dismissPending.mockRejectedValueOnce(new Error('IPC sintético'));
  const hook = renderHook(() => useLearningLiveSession({ auth: auth(null), enabled: true, onNotice: vi.fn() }));
  await waitFor(() => expect(hook.result.current.pendingReference).toEqual(reference));
  await act(async () => hook.result.current.dismiss());
  expect(hook.result.current.pendingReference).toEqual(reference);
  expect(hook.result.current.pendingError).toContain('No se pudo descartar');
});

it('una confirmación tardía de descarte no retira una solicitud posterior', async () => {
  let finish!: () => void;
  let receive!: (value: LearningLiveSessionReference) => void;
  mocks.dismissPending.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
  mocks.subscribe.mockImplementationOnce(callback => { receive = callback; return () => {}; });
  const hook = renderHook(() => useLearningLiveSession({ auth: auth(null), enabled: true, onNotice: vi.fn() }));
  await waitFor(() => expect(hook.result.current.pendingReference).toEqual(reference));
  act(() => { void hook.result.current.dismiss(); });
  const newer = { ...reference, session_id: '00000000-0000-4000-8000-000000000032' };
  act(() => receive(newer));
  await act(async () => finish());
  expect(hook.result.current.pendingReference).toEqual(newer);
});
