import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVoicePassivePanel } from '../../components/voice-settings/useVoicePassivePanel';
import { ListeningCard } from '../../components/voice-settings/ListeningCard';
import type { MicProbeSnapshot, VoicePassiveSnapshot } from '../../shared/local-voice';
const { service } = vi.hoisted(() => ({ service: { isAvailable: () => true, getStatus: vi.fn(), listMicDevices: vi.fn(), start: vi.fn(), stop: vi.fn(), setConfig: vi.fn(), installModel: vi.fn(), testMic: vi.fn() } }));
vi.mock('../../services/voice-passive-service', () => ({ voicePassiveService: service }));
function snapshot(): VoicePassiveSnapshot {
  return { success: true, config: { enabled: true, wakeWords: ['soflia'], micDevice: null, ttsVoice: 'Aoede', ttsSpeed: 1 },
    status: { runtimeAvailable: true, sidecarRunning: false, listening: false, enabled: true, modelInstalled: true, approvalRequired: true,
      largeModelInstalled: false, modelDownloadProgress: null, ttsReady: true, ttsDownloadProgress: null, dictating: false, lastError: null } };
}
function Panel() { const panel = useVoicePassivePanel(); return <><ListeningCard panel={panel} /><output>{panel.feedback?.message}</output></>; }
beforeEach(() => {
  vi.clearAllMocks(); service.getStatus.mockResolvedValue(snapshot()); service.listMicDevices.mockResolvedValue({ success: true, devices: [] });
  service.start.mockResolvedValue({ success: true }); service.stop.mockResolvedValue({ success: true });
});
afterEach(() => vi.useRealTimers());
describe('Ajustes de autorización de voz', () => {
  it('muestra autorización por sesión y permite detener incluso durante una solicitud pendiente', async () => {
    let finish!: (value: { success: boolean; error?: string }) => void;
    service.start.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    render(<Panel />); fireEvent.click(await screen.findByRole('button', { name: 'Autorizar voz en esta sesión' }));
    expect(service.start).toHaveBeenCalledOnce();
    const stop = screen.getByRole('button', { name: 'Detener captura de voz' }); expect(stop).not.toBeDisabled(); fireEvent.click(stop);
    expect(service.stop).toHaveBeenCalledOnce();
    await act(async () => { finish({ success: false, error: 'Autorización cancelada.' }); });
    expect(screen.getByText('Autorización cancelada.')).toBeInTheDocument();
  });
  it('el sondeo no solapa peticiones mientras main espera', async () => {
    vi.useFakeTimers(); let finish!: (value: VoicePassiveSnapshot) => void;
    service.getStatus.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const hook = renderHook(() => useVoicePassivePanel());
    await act(async () => { await vi.advanceTimersByTimeAsync(12000); }); expect(service.getStatus).toHaveBeenCalledOnce();
    await act(async () => { finish(snapshot()); });
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); }); expect(service.getStatus).toHaveBeenCalledTimes(2); hook.unmount();
  });
  it('distingue la solicitud de prueba de la captura y permite reintentar tras cancelar', async () => {
    let finish!: (result: MicProbeSnapshot) => void;
    service.testMic.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    service.testMic.mockResolvedValueOnce({ success: true, hasSignal: true, peak: 0.4 });
    render(<Panel />);
    const button = screen.getByRole('button', { name: 'Probar micrófono' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(service.testMic).toHaveBeenCalledExactlyOnceWith(null);
    expect(screen.getByRole('button', { name: 'Prueba de micrófono…' })).toBeDisabled();
    expect(screen.getByText('Si autorizas la prueba, habla durante tres segundos.').closest('[role="status"]')).toBeInTheDocument();
    await act(async () => { finish({ success: false, code: 'approval_cancelled' }); });
    expect(screen.getByText('Se canceló la prueba de micrófono.')).toBeInTheDocument();
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(await screen.findByText('Se detecta tu voz correctamente (pico 0.4).')).toBeInTheDocument();
  });
  it('un estado denegado retira la configuración mostrada', async () => {
    const hook = renderHook(() => useVoicePassivePanel());
    await act(async () => { await Promise.resolve(); }); expect(hook.result.current.config?.enabled).toBe(true);
    service.getStatus.mockResolvedValueOnce({ success: false, code: 'context_invalid' });
    await act(async () => { await hook.result.current.activateSession(); await Promise.resolve(); });
    expect(hook.result.current.status).toBeNull(); expect(hook.result.current.config).toBeNull();
  });
});
